"""Misc income/expense entries."""
from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query
from ..auth import get_current_user, CurrentUser
from ..db import get_sb
from ..models import MiscCreate
from ..utils import assert_business

router = APIRouter(prefix="/misc", tags=["misc"])


@router.get("")
async def list_misc(business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    res = sb.table("misc_entries").select("*").eq("business_id", business_id).order("entry_date", desc=True).execute()
    return res.data or []


@router.post("")
async def create_misc(payload: MiscCreate, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    data = payload.model_dump()
    data["business_id"] = business_id
    if isinstance(data.get("entry_date"), date):
        data["entry_date"] = data["entry_date"].isoformat()
    elif not data.get("entry_date"):
        data["entry_date"] = date.today().isoformat()
    res = sb.table("misc_entries").insert(data).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Could not create entry")
    return res.data[0]


@router.delete("/{misc_id}")
async def delete_misc(misc_id: str, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    sb.table("misc_entries").delete().eq("id", misc_id).eq("business_id", business_id).execute()
    return {"deleted": True}
