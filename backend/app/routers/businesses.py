"""Businesses CRUD."""
from fastapi import APIRouter, Depends, HTTPException
from ..auth import get_current_user, CurrentUser
from ..db import get_sb
from ..models import BusinessCreate, BusinessUpdate
from ..utils import now_iso, assert_business

router = APIRouter(prefix="/businesses", tags=["businesses"])


@router.get("")
async def list_businesses(user: CurrentUser = Depends(get_current_user)):
    sb = get_sb()
    res = sb.table("businesses").select("*").eq("owner_id", user.id).order("created_at").execute()
    return res.data or []


@router.post("")
async def create_business(payload: BusinessCreate, user: CurrentUser = Depends(get_current_user)):
    sb = get_sb()
    data = payload.model_dump(exclude_none=True)
    data["owner_id"] = user.id
    res = sb.table("businesses").insert(data).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Could not create business")
    return res.data[0]


@router.get("/{business_id}")
async def get_business(business_id: str, user: CurrentUser = Depends(get_current_user)):
    return assert_business(business_id, user)


@router.patch("/{business_id}")
async def update_business(business_id: str, payload: BusinessUpdate, user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    data = payload.model_dump(exclude_none=True)
    data["updated_at"] = now_iso()
    res = sb.table("businesses").update(data).eq("id", business_id).execute()
    return res.data[0] if res.data else {}


@router.delete("/{business_id}")
async def delete_business(business_id: str, user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    sb.table("businesses").delete().eq("id", business_id).execute()
    return {"deleted": True}
