"""Password hashing and token creation. Nothing here touches the database."""

import hashlib
import secrets
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from khidmat_api.core.config import Settings

_JWT_ALGORITHM = "HS256"
_ACCESS_TOKEN_TYPE = "access"  # noqa: S105

_password_hasher = PasswordHasher()
# Verified when the email is unknown, so a login takes the same time either way and
# response timing can't reveal which emails have accounts.
_DUMMY_HASH = _password_hasher.hash(secrets.token_urlsafe(32))


def hash_password(password: str) -> str:
    return _password_hasher.hash(password)


def verify_password(password: str, password_hash: str | None) -> bool:
    try:
        _password_hasher.verify(password_hash or _DUMMY_HASH, password)
    except VerificationError, InvalidHashError:
        return False
    return password_hash is not None


def create_access_token(
    user_id: UUID,
    settings: Settings,
    *,
    impersonator_id: UUID | None = None,
    minutes: int | None = None,
) -> str:
    """`impersonator_id` marks a staff member using this account to help its owner ("act")."""
    now = datetime.now(UTC)
    claims: dict[str, object] = {
        "sub": str(user_id),
        "type": _ACCESS_TOKEN_TYPE,
        "iat": now,
        "exp": now + timedelta(minutes=minutes or settings.access_token_minutes),
        "jti": uuid4().hex,
    }
    if impersonator_id is not None:
        claims["act"] = str(impersonator_id)
    return jwt.encode(claims, settings.jwt_secret.get_secret_value(), algorithm=_JWT_ALGORITHM)


@dataclass(frozen=True)
class AccessClaims:
    user_id: UUID
    issued_at: int
    impersonator_id: UUID | None = None


def read_access_token(token: str, settings: Settings) -> AccessClaims | None:
    """Return the claims of a valid access token, or None."""
    try:
        claims = jwt.decode(
            token,
            settings.jwt_secret.get_secret_value(),
            algorithms=[_JWT_ALGORITHM],
            options={"require": ["sub", "exp", "iat", "type"]},
        )
        if claims["type"] != _ACCESS_TOKEN_TYPE:
            return None
        actor = claims.get("act")
        return AccessClaims(UUID(claims["sub"]), int(claims["iat"]), UUID(actor) if actor else None)
    except jwt.InvalidTokenError, ValueError:
        return None


def new_refresh_token() -> str:
    return secrets.token_urlsafe(48)


def hash_refresh_token(token: str) -> str:
    # The token is already high-entropy, so a fast hash is safe. A leaked table is unusable.
    return hashlib.sha256(token.encode()).hexdigest()
