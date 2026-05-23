"""Remittances CRUD + status toggle."""
from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query
from ..auth import get_current_user, CurrentUser
from ..db import get_sb
from ..models import RemittanceCreate, RemittanceUpdate
from ..utils import now_iso, assert_business

router = APIRouter(prefix="/remittances", tags=["remittances"])


@router.get("")
async def list_remittances(business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    res = sb.table("remittances").select("*").eq("business_id", business_id).order("remit_date", desc=True).execute()
    return res.data or []


@router.post("")
async def create_remittance(payload: RemittanceCreate, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    data = payload.model_dump()
    data["business_id"] = business_id
    if isinstance(data.get("remit_date"), date):
        data["remit_date"] = data["remit_date"].isoformat()
    elif not data.get("remit_date"):
        data["remit_date"] = date.today().isoformat()
    res = sb.table("remittances").insert(data).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Could not create remittance")
    return res.data[0]


@router.patch("/{remit_id}")
async def update_remittance(remit_id: str, payload: RemittanceUpdate, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    data = payload.model_dump(exclude_none=True)
    if isinstance(data.get("remit_date"), date):
        data["remit_date"] = data["remit_date"].isoformat()
    data["updated_at"] = now_iso()
    res = sb.table("remittances").update(data).eq("id", remit_id).eq("business_id", business_id).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Remittance not found")
    return res.data[0]


@router.post("/{remit_id}/toggle")
async def toggle_status(remit_id: str, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    cur = sb.table("remittances").select("status").eq("id", remit_id).eq("business_id", business_id).limit(1).execute()
    if not cur.data:
        raise HTTPException(status_code=404, detail="Not found")
    new_status = "Received" if cur.data[0]["status"] == "Pending" else "Pending"
    sb.table("remittances").update({"status": new_status, "updated_at": now_iso()}).eq("id", remit_id).execute()
    return {"status": new_status}


@router.delete("/{remit_id}")
async def delete_remittance(remit_id: str, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    sb.table("remittances").delete().eq("id", remit_id).eq("business_id", business_id).execute()
    return {"deleted": True}
