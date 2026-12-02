"""Who is really acting in the current request, when it isn't the signed-in account's owner."""

from contextvars import ContextVar
from uuid import UUID

# The staff member using someone's account to help them. Set when the request is authenticated
# and cleared at the start of every request, so the audit trail can name them.
impersonator_var: ContextVar[UUID | None] = ContextVar("impersonator", default=None)
