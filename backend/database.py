import os
from fastapi import HTTPException
from supabase import Client, create_client


def get_supabase() -> Client:
    """Create and return a configured Supabase client from environment variables."""
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_KEY")
    if not url or not key:
        raise HTTPException(status_code=500, detail="Missing SUPABASE_URL or SUPABASE_KEY")
    return create_client(url, key)
