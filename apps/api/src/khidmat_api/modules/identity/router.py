"""Authentication endpoints. Tokens travel only in HttpOnly cookies, never in response bodies."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response, status

from khidmat_api.core.config import Settings
from khidmat_api.core.database import SessionDep
from khidmat_api.core.errors import ConflictError, ForbiddenError, NotFoundError, UnauthorizedError
from khidmat_api.core.requests import client_ip
from khidmat_api.modules.audit.service import record_audit
from khidmat_api.modules.identity.dependencies import (
    ACCESS_COOKIE,
    IMPERSONATABLE_ROLES,
    REFRESH_COOKIE,
    CurrentUserDep,
    SettingsDep,
    require_permission,
    require_trusted_origin,
)
from khidmat_api.modules.identity.models import User
from khidmat_api.modules.identity.password_reset import (
    request_reset_code,
    reset_with_code,
    self_service_enabled,
)
from khidmat_api.modules.identity.permissions import Permission
from khidmat_api.modules.identity.schemas import (
    ChangePasswordRequest,
    CurrentUserResponse,
    LoginRequest,
    PasswordResetOptions,
    RegisterRequest,
    ResetCodeRequest,
    ResetCodeSent,
    ResetWithCodeRequest,
)
from khidmat_api.modules.identity.security import create_access_token
from khidmat_api.modules.identity.service import (
    ClientInfo,
    SessionTokens,
    change_password,
    login,
    logout,
    refresh_session,
    register,
)
from khidmat_api.modules.notifications.whatsapp import WhatsAppDep

router = APIRouter(prefix="/auth", tags=["auth"], dependencies=[Depends(require_trusted_origin)])

_REFRESH_COOKIE_PATH = "/api/v1/auth"


def _client_info(request: Request, settings: Settings) -> ClientInfo:
    return ClientInfo(
        ip_address=client_ip(request, settings), user_agent=request.headers.get("user-agent")
    )


def _set_access_cookie(response: Response, token: str, max_age: int, settings: Settings) -> None:
    response.set_cookie(
        ACCESS_COOKIE,
        token,
        max_age=max_age,
        path="/",
        httponly=True,
        secure=settings.secure_cookies,
        samesite="lax",
    )


def _set_session_cookies(response: Response, tokens: SessionTokens, settings: Settings) -> None:
    _set_access_cookie(response, tokens.access_token, settings.access_token_minutes * 60, settings)
    # Limited to the auth routes, so the long-lived token isn't sent on every request.
    response.set_cookie(
        REFRESH_COOKIE,
        tokens.refresh_token,
        max_age=settings.refresh_token_days * 86400,
        path=_REFRESH_COOKIE_PATH,
        httponly=True,
        secure=settings.secure_cookies,
        samesite="lax",
    )


def _clear_session_cookies(response: Response, settings: Settings) -> None:
    response.delete_cookie(
        ACCESS_COOKIE, path="/", httponly=True, secure=settings.secure_cookies, samesite="lax"
    )
    response.delete_cookie(
        REFRESH_COOKIE,
        path=_REFRESH_COOKIE_PATH,
        httponly=True,
        secure=settings.secure_cookies,
        samesite="lax",
    )


@router.post(
    "/register",
    status_code=status.HTTP_201_CREATED,
    summary="Create a patient or physiotherapist account",
)
async def register_endpoint(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    session: SessionDep,
    settings: SettingsDep,
) -> CurrentUserResponse:
    tokens = await register(session, payload, settings, _client_info(request, settings))
    _set_session_cookies(response, tokens, settings)
    return CurrentUserResponse.from_user(tokens.user)


@router.post("/change-password", summary="Change your own password")
async def change_password_endpoint(
    payload: ChangePasswordRequest,
    user: CurrentUserDep,
    request: Request,
    response: Response,
    session: SessionDep,
    settings: SettingsDep,
) -> CurrentUserResponse:
    if request.state.impersonator is not None:
        raise ForbiddenError("Only the account's owner can change its password.")
    tokens = await change_password(
        session,
        user,
        payload.current_password,
        payload.new_password,
        settings,
        _client_info(request, settings),
    )
    _set_session_cookies(response, tokens, settings)
    return CurrentUserResponse.from_user(tokens.user)


@router.post("/login", summary="Sign in with a phone number or email, and a password")
async def login_endpoint(
    payload: LoginRequest,
    request: Request,
    response: Response,
    session: SessionDep,
    settings: SettingsDep,
) -> CurrentUserResponse:
    tokens = await login(
        session, payload.identifier, payload.password, settings, _client_info(request, settings)
    )
    _set_session_cookies(response, tokens, settings)
    return CurrentUserResponse.from_user(tokens.user)


@router.post("/refresh", summary="Renew the session")
async def refresh_endpoint(
    request: Request, response: Response, session: SessionDep, settings: SettingsDep
) -> CurrentUserResponse:
    tokens = await refresh_session(
        session,
        request.cookies.get(REFRESH_COOKIE),
        settings,
        _client_info(request, settings),
    )
    _set_session_cookies(response, tokens, settings)
    return CurrentUserResponse.from_user(tokens.user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT, summary="Sign out")
async def logout_endpoint(
    request: Request, response: Response, session: SessionDep, settings: SettingsDep
) -> None:
    await logout(session, request.cookies.get(REFRESH_COOKIE))
    _clear_session_cookies(response, settings)


@router.get("/password-reset", summary="How a forgotten password can be reset")
async def password_reset_options(
    settings: SettingsDep, whatsapp: WhatsAppDep
) -> PasswordResetOptions:
    return PasswordResetOptions(self_service=self_service_enabled(settings, whatsapp))


@router.post(
    "/password-reset/code",
    status_code=status.HTTP_202_ACCEPTED,
    summary="Send a password reset code on WhatsApp",
)
async def send_reset_code(
    payload: ResetCodeRequest,
    request: Request,
    session: SessionDep,
    settings: SettingsDep,
    whatsapp: WhatsAppDep,
) -> ResetCodeSent:
    await request_reset_code(
        session, whatsapp, settings, payload.phone, client_ip(request, settings)
    )
    return ResetCodeSent()


@router.post("/password-reset", summary="Choose a new password with a reset code, and sign in")
async def reset_password_endpoint(
    payload: ResetWithCodeRequest,
    request: Request,
    response: Response,
    session: SessionDep,
    settings: SettingsDep,
) -> CurrentUserResponse:
    tokens = await reset_with_code(
        session,
        settings,
        payload.phone,
        payload.code,
        payload.new_password,
        _client_info(request, settings),
    )
    _set_session_cookies(response, tokens, settings)
    return CurrentUserResponse.from_user(tokens.user)


@router.get("/me", summary="The signed-in user")
async def me(user: CurrentUserDep, request: Request) -> CurrentUserResponse:
    return CurrentUserResponse.from_user(user, request.state.impersonator)


# Opening a patient's or physio's account to help them -----------------------------------------

IMPERSONATION_MINUTES = 60

admin_router = APIRouter(
    prefix="/admin/users", tags=["admin"], dependencies=[Depends(require_trusted_origin)]
)


class ImpersonationNotAllowedError(ConflictError):
    code = "impersonation_not_allowed"
    message = "Only an active patient's or physiotherapist's account can be opened."


@admin_router.post(
    "/{user_id}/impersonate",
    summary="Open a patient's or physio's account to help them, without their password",
)
async def start_impersonation(
    user_id: UUID,
    staff: Annotated[User, Depends(require_permission(Permission.USERS_IMPERSONATE))],
    request: Request,
    response: Response,
    session: SessionDep,
    settings: SettingsDep,
) -> CurrentUserResponse:
    """Replaces only the short-lived access cookie. The staff member's own refresh cookie stays,
    so ending it (or the hour running out) brings them back to their own account."""
    user = await session.get(User, user_id)
    if user is None:
        raise NotFoundError("This account was not found.")
    if not user.is_active or user.role not in IMPERSONATABLE_ROLES:
        raise ImpersonationNotAllowedError
    record_audit(
        session,
        actor_id=staff.id,
        action="user.impersonation_started",
        entity_type="user",
        entity_id=str(user.id),
        metadata={"role": user.role.value},
        ip_address=client_ip(request, settings),
    )
    await session.commit()
    token = create_access_token(
        user.id, settings, impersonator_id=staff.id, minutes=IMPERSONATION_MINUTES
    )
    _set_access_cookie(response, token, IMPERSONATION_MINUTES * 60, settings)
    return CurrentUserResponse.from_user(user, staff)


@router.post("/impersonation/stop", summary="Go back to your own staff account")
async def stop_impersonation(
    user: CurrentUserDep,
    request: Request,
    response: Response,
    session: SessionDep,
    settings: SettingsDep,
) -> CurrentUserResponse:
    staff: User | None = request.state.impersonator
    if staff is None:
        raise ConflictError("You are already using your own account.")
    record_audit(
        session,
        actor_id=staff.id,
        action="user.impersonation_ended",
        entity_type="user",
        entity_id=str(user.id),
        ip_address=client_ip(request, settings),
    )
    await session.commit()
    try:
        tokens = await refresh_session(
            session,
            request.cookies.get(REFRESH_COOKIE),
            settings,
            _client_info(request, settings),
        )
    except UnauthorizedError:
        # Their own login ran out meanwhile: sign out fully rather than stay in this account.
        _clear_session_cookies(response, settings)
        raise
    _set_session_cookies(response, tokens, settings)
    return CurrentUserResponse.from_user(tokens.user)
