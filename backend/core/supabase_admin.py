"""
Server-only Supabase client for Module 1 (User Account & Admin Management).

This client uses the SERVICE-ROLE key, which bypasses Row Level Security.
It must only ever be used inside the FastAPI backend, never in the mobile app.
The key is read from the .env file (SUPABASE_SERVICE_ROLE_KEY), which Git ignores.
"""

import os
from functools import lru_cache

import httpx
from fastapi import HTTPException
from supabase import Client, ClientOptions, create_client


@lru_cache
def get_supabase_admin() -> Client:
    """Create the service-role client once and reuse it for every request."""
    url = os.getenv("SUPABASE_URL")
    service_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not service_key:
        # Never put the key itself in an error message.
        raise HTTPException(
            status_code=500,
            detail="Server is missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY",
        )
    # FastAPI answers requests on several threads that share this client. The
    # library's default HTTP/2 connection is not safe for that and fails at random
    # when a screen loads several things at once; HTTP/1.1 gives each its own.
    http = httpx.Client(http2=False, timeout=120, follow_redirects=True)
    return create_client(url, service_key, options=ClientOptions(httpx_client=http))
