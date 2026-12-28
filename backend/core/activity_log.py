"""
Admin activity log (Module 1, Phase 6). Table: public.admin_activity_log,
created by sql/014_admin_tools.sql. Append-only: the database refuses edits
and deletes, and only the backend (service role) can add rows.

What goes in `details` is kept non-personal on purpose: which fields changed
(never their old or new values), and the note or reason the admin typed.
Names are looked up live when the log is shown, so when a user deletes their
account the log shows "Deleted user" instead of keeping their name.
"""

import logging

from core.supabase_admin import get_supabase_admin

logger = logging.getLogger(__name__)

ACTION_LABELS = {
    "user.suspended": "Suspended account",
    "user.reactivated": "Reactivated account",
    "user.edited": "Edited account details",
    "verification.approved": "Approved student verification",
    "verification.rejected": "Rejected student verification",
    "vendor.approved": "Approved shop",
    "vendor.rejected": "Rejected shop",
    "vendor.set_pending": "Put shop back to pending",
    "vendor.edited": "Edited shop details",
    "vendor.owner_changed": "Changed shop owner",
    "vendor.shown": "Made shop visible",
    "vendor.hidden": "Hid shop from students",
    "vendor.halal_changed": "Changed shop halal status",
}


def log_admin_action(admin_id: str, action: str, target_type: str, target_id: str, details: dict | None = None) -> bool:
    """Record one admin action. Returns False (and logs on the server) if it fails.

    Called after the change succeeded. A failure here must not undo or hide
    a change that already happened, so it is reported, not raised.
    """
    if action not in ACTION_LABELS:
        raise ValueError(f"Unknown admin action: {action}")
    try:
        get_supabase_admin().table("admin_activity_log").insert({
            "admin_id": admin_id,
            "action": action,
            "target_type": target_type,
            "target_id": str(target_id),
            "details": details or {},
        }).execute()
        return True
    except Exception:  # noqa: BLE001 - any failure is reported the same way
        logger.exception("Could not write admin activity log entry %s for %s", action, target_id)
        return False


def changed_fields(before: dict, after: dict) -> list[str]:
    """Names of the fields whose value differs (values themselves are not kept)."""
    return sorted(key for key, value in after.items() if before.get(key) != value)
