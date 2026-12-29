"""
What each role may do, in plain words (Module 1, Phase 5).

This list is for SHOWING permissions on the profile. It does not grant
anything: each endpoint enforces its own rule (require_role / get_current_user
in dependencies/auth.py, plus Row Level Security in the database). Keep the
two in step when a new feature is added.
"""

ROLE_PERMISSIONS = {
    "student": [
        {"key": "claim_deals", "label": "Claim surplus food deals", "icon": "cart-outline"},
        {"key": "view_orders", "label": "View your own orders and savings", "icon": "receipt-text-outline"},
        {"key": "earn_rewards", "label": "Earn reward points and badges", "icon": "trophy-outline"},
        {"key": "request_verification", "label": "Request USM student verification", "icon": "school-outline"},
    ],
    "vendor": [
        {"key": "manage_deals", "label": "Create, edit and pause your shop's deals", "icon": "tag-edit-outline"},
        {"key": "verify_claims", "label": "Verify claims at your counter", "icon": "qrcode-scan"},
        {"key": "view_shop_sales", "label": "See your shop's orders and earnings", "icon": "chart-line"},
        {"key": "cancel_orders", "label": "Cancel an order that is still waiting", "icon": "close-circle-outline"},
        {"key": "shop_settings", "label": "Set your shop's halal status", "icon": "storefront-outline"},
    ],
    "admin": [
        {"key": "view_dashboard", "label": "View the dashboard, reports and analytics", "icon": "view-dashboard-outline"},
        {"key": "manage_users", "label": "View accounts, correct name and phone, suspend or reactivate", "icon": "account-group-outline"},
        {"key": "review_verifications", "label": "Approve or reject student verification", "icon": "account-check-outline"},
        {"key": "manage_vendors", "label": "Approve shops, link owners, set halal and visibility", "icon": "storefront-outline"},
        {"key": "view_activity_log", "label": "See the admin activity log", "icon": "history"},
        {"key": "manage_any_deal", "label": "Edit any shop's deals and verify any claim", "icon": "shield-key-outline"},
    ],
}

# Things no role can do through the app (needs the team / database owner).
NOT_ALLOWED = {
    "admin": [
        "Suspend another administrator",
        "Change anyone's role",
        "Delete accounts (users delete their own)",
        "Change anyone's email or password",
        "Edit or delete activity log entries",
    ],
}


def permissions_for(role: str) -> dict:
    return {"role": role, "allowed": ROLE_PERMISSIONS.get(role, []), "not_allowed": NOT_ALLOWED.get(role, [])}
