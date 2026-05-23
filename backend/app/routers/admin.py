"""Backup restore + danger zone (clear orders / reset everything)."""
from fastapi import APIRouter, Depends, HTTPException, Query, Body
from ..auth import get_current_user, CurrentUser
from ..db import get_sb
from ..utils import assert_business

router = APIRouter(prefix="/admin", tags=["admin"])


@router.post("/clear-orders")
async def clear_orders(business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    """Delete all orders + misc + remittances. Inventory is preserved."""
    assert_business(business_id, user)
    sb = get_sb()
    sb.table("orders").delete().eq("business_id", business_id).execute()
    sb.table("remittances").delete().eq("business_id", business_id).execute()
    sb.table("misc_entries").delete().eq("business_id", business_id).execute()
    return {"cleared": True}


@router.post("/reset-all")
async def reset_all(business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    """Wipe everything for this business (keeps the business itself)."""
    assert_business(business_id, user)
    sb = get_sb()
    for t in ["orders", "remittances", "misc_entries", "purchases", "inventory", "templates", "drafts"]:
        sb.table(t).delete().eq("business_id", business_id).execute()
    return {"reset": True}


@router.post("/import-backup")
async def import_backup(payload: dict = Body(...), business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    """Restore a JSON backup into this business. Drops existing data first."""
    assert_business(business_id, user)
    sb = get_sb()

    # Wipe current then re-insert
    for t in ["orders", "remittances", "misc_entries", "purchases", "inventory", "templates", "drafts"]:
        sb.table(t).delete().eq("business_id", business_id).execute()

    counts = {}
    for table_name in ["inventory", "orders", "purchases", "remittances", "misc_entries", "templates"]:
        rows = payload.get(table_name) or []
        if not rows:
            continue
        # Strip id and re-scope to business
        clean = []
        for r in rows:
            row = {k: v for k, v in r.items() if k not in ("id", "created_at", "updated_at")}
            row["business_id"] = business_id
            clean.append(row)
        if clean:
            sb.table(table_name).insert(clean).execute()
            counts[table_name] = len(clean)
    return {"imported": counts}
