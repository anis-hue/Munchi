"""Small helpers shared by the admin routers (routers/admin.py, routers/admin_tools.py)."""

import re


def clean_search(text: str) -> str:
    """Keep only characters that are safe inside a search filter.

    Characters such as , ( ) " have special meaning in Supabase filter
    strings, so they are removed to stop users from injecting extra filters.
    """
    return re.sub(r"[^\w@.\- ]", "", text).strip()


def page_range(page: int, page_size: int) -> tuple[int, int]:
    """Convert page 1, 2, 3... into the row range Supabase expects."""
    start = (page - 1) * page_size
    return start, start + page_size - 1
