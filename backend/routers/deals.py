import os
from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from supabase import Client, create_client

router = APIRouter()


def get_supabase() -> Client:
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_KEY")
    if not url or not key:
        raise HTTPException(status_code=500, detail="Missing SUPABASE_URL or SUPABASE_KEY")
    return create_client(url, key)


class DealCreate(BaseModel):
    vendor_id: str
    title: str
    category: str
    original_price: float = Field(gt=0)
    discount_pct: float = Field(default=0, ge=0, le=90)
    current_price: float = Field(ge=0)
    stock_quantity: int = Field(default=0, ge=0)
    expiry_date: Optional[str] = None
    student_only: bool = True
    status: str = "active"


class DealUpdate(BaseModel):
    current_price: Optional[float] = Field(default=None, ge=0)
    discount_pct: Optional[float] = Field(default=None, ge=0, le=90)
    stock_quantity: Optional[int] = Field(default=None, ge=0)
    status: Optional[str] = None


@router.get("/")
def list_deals(
    student_only: Optional[bool] = Query(default=None),
    status: Optional[str] = Query(default=None),
):
    supabase = get_supabase()
    query = supabase.table("deals").select("*")
    if student_only is not None:
        query = query.eq("student_only", student_only)
    if status:
        query = query.eq("status", status)
    response = query.order("created_at", desc=True).execute()
    return {"deals": response.data}


@router.get("/{deal_id}")
def get_deal(deal_id: str):
    supabase = get_supabase()
    response = supabase.table("deals").select("*").eq("id", deal_id).execute()
    if not response.data:
        raise HTTPException(status_code=404, detail="Deal not found")
    return {"deal": response.data[0]}


@router.post("/", status_code=201)
def create_deal(payload: DealCreate):
    supabase = get_supabase()
    response = supabase.table("deals").insert(payload.model_dump(exclude_none=True)).execute()
    if not response.data:
        raise HTTPException(status_code=400, detail="Failed to create deal")
    return {"deal": response.data[0]}


@router.patch("/{deal_id}")
def update_deal(deal_id: str, payload: DealUpdate):
    updates = payload.model_dump(exclude_none=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided to update")
    if "stock_quantity" in updates and updates["stock_quantity"] == 0 and "status" not in updates:
        updates["status"] = "sold_out"

    supabase = get_supabase()
    response = supabase.table("deals").update(updates).eq("id", deal_id).execute()
    if not response.data:
        raise HTTPException(status_code=404, detail="Deal not found")
    return {"deal": response.data[0]}


@router.delete("/{deal_id}")
def delete_deal(deal_id: str):
    supabase = get_supabase()
    response = supabase.table("deals").delete().eq("id", deal_id).execute()
    if not response.data:
        raise HTTPException(status_code=404, detail="Deal not found")
    return {"deleted": True, "id": deal_id}
    