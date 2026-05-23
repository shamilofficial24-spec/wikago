"""Templates & drafts."""
from fastapi import APIRouter, Depends, HTTPException, Query
from ..auth import get_current_user, CurrentUser
from ..db import get_sb
from ..models import TemplateCreate, DraftCreate
from ..utils import assert_business

router = APIRouter(tags=["templates"])


@router.get("/templates")
async def list_templates(business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    res = sb.table("templates").select("*").eq("business_id", business_id).order("created_at", desc=True).execute()
    return res.data or []


@router.post("/templates")
async def create_template(payload: TemplateCreate, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    res = sb.table("templates").insert({"business_id": business_id, "name": payload.name, "config": payload.config}).execute()
    return res.data[0]


@router.delete("/templates/{tid}")
async def delete_template(tid: str, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    sb.table("templates").delete().eq("id", tid).eq("business_id", business_id).execute()
    return {"deleted": True}


@router.get("/drafts")
async def list_drafts(business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    res = sb.table("drafts").select("*").eq("business_id", business_id).order("created_at", desc=True).execute()
    return res.data or []


@router.post("/drafts")
async def create_draft(payload: DraftCreate, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    res = sb.table("drafts").insert({"business_id": business_id, "config": payload.config}).execute()
    return res.data[0]


@router.delete("/drafts/{did}")
async def delete_draft(did: str, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    sb.table("drafts").delete().eq("id", did).eq("business_id", business_id).execute()
    return {"deleted": True}
