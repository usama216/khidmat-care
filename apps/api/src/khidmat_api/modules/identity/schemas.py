"""Request and response shapes for authentication and staff management."""

from datetime import datetime
from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator

from khidmat_api.core.phone import normalize_phone
from khidmat_api.modules.identity.models import Role, User
from khidmat_api.modules.identity.permissions import permissions_for

PersonName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
# The upper bound stops very long inputs from wasting password-hashing work.
NewPassword = Annotated[str, Field(min_length=8, max_length=128)]

StaffRole = Literal["ADMIN", "OPERATIONS", "VERIFICATION", "FINANCE", "SUPPORT"]


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Phone number for patients and physiotherapists; staff can also use their email.
    identifier: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=3, max_length=254)
    ]
    password: str = Field(min_length=1, max_length=128)


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: PersonName
    phone: Annotated[str, Field(max_length=32)]
    password: NewPassword
    # Only these two can sign themselves up. Staff accounts are created by an admin.
    role: Literal["PATIENT", "PROVIDER"]

    @field_validator("phone")
    @classmethod
    def _normalize_phone(cls, value: str) -> str:
        return normalize_phone(value)


class PhoneChangeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    phone: Annotated[str, Field(min_length=7, max_length=32)]
    # How staff confirmed it's really them, e.g. "Called from the old number".
    reason: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=300)]


class PhoneChangeResponse(BaseModel):
    phone: str


class ChangePasswordRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    current_password: str = Field(min_length=1, max_length=128)
    new_password: NewPassword


class Impersonator(BaseModel):
    id: UUID
    name: str | None


class CurrentUserResponse(BaseModel):
    id: UUID
    phone: str
    email: str | None
    name: str | None
    role: Role
    permissions: list[str]
    must_change_password: bool
    # Set when a staff member has opened this account to help its owner.
    impersonator: Impersonator | None = None

    @classmethod
    def from_user(cls, user: User, impersonator: User | None = None) -> Self:
        return cls(
            id=user.id,
            phone=user.phone,
            email=user.email,
            name=user.name,
            role=user.role,
            permissions=sorted(permissions_for(user.role)),
            must_change_password=user.must_change_password,
            impersonator=Impersonator(id=impersonator.id, name=impersonator.name)
            if impersonator
            else None,
        )


class StaffResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str | None
    phone: str
    email: str | None
    role: Role
    is_active: bool
    must_change_password: bool
    created_at: datetime


class StaffCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: PersonName
    phone: Annotated[str, Field(max_length=32)]
    email: EmailStr
    role: StaffRole

    @field_validator("phone")
    @classmethod
    def _normalize_phone(cls, value: str) -> str:
        return normalize_phone(value)


class StaffUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: PersonName | None = None
    role: StaffRole | None = None
    is_active: bool | None = None


class TemporaryPasswordResponse(BaseModel):
    """The only time a temporary password is ever shown. It isn't stored anywhere readable."""

    staff: StaffResponse
    temporary_password: str


# Forgotten passwords -------------------------------------------------------------------------


class PasswordResetOptions(BaseModel):
    # True once the WhatsApp template is approved: the site then offers to send a code.
    self_service: bool


class ResetCodeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    phone: Annotated[str, StringConstraints(strip_whitespace=True, min_length=7, max_length=32)]


class ResetCodeSent(BaseModel):
    # The same answer whether or not the number has an account.
    status: Literal["sent"] = "sent"


class ResetWithCodeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    phone: Annotated[str, StringConstraints(strip_whitespace=True, min_length=7, max_length=32)]
    code: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\d{6}$")]
    new_password: NewPassword


class SupportResetCodeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # How staff confirmed it's really them, e.g. "They messaged from their registered number".
    reason: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=300)]


class SupportResetCode(BaseModel):
    """Shown once to the staff member, who sends it to the account's own WhatsApp number."""

    code: str
    phone: str
    expires_at: datetime
