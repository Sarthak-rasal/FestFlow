"""Signed QR codes.

A QR code holds "<ticket_id>.<signature>". The signature is an HMAC of the
ticket id made with a secret only the server knows. Anyone can read a QR code,
but nobody can make a valid one without the secret, so fake codes are rejected.
"""

import hashlib
import hmac

from app.config import settings


def _signature(ticket_id: str) -> str:
    return hmac.new(settings.ticket_secret.encode(), ticket_id.encode(), hashlib.sha256).hexdigest()[:32]


def make_code(ticket_id: str) -> str:
    return f"{ticket_id}.{_signature(ticket_id)}"


def read_code(code: str) -> str | None:
    """Return the ticket id if the code is genuine, otherwise None."""
    ticket_id, _, signature = code.strip().partition(".")
    if not ticket_id or not hmac.compare_digest(signature, _signature(ticket_id)):
        return None
    return ticket_id
