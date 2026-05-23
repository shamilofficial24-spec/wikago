"""Inventory CRUD + stock adjustment."""
from fastapi import APIRouter, Depends, HTTPException, Query
from ..auth import get_current_user, CurrentUser
from ..db import get_sb
from ..models import InventoryCreate, InventoryUpdate, StockAdjustRequest
from ..utils import now_iso, assert_business, adjust_inventory_stock

router = APIRouter(prefix="/inventory", tags=["inventory"])


@router.get("")
async def list_inventory(business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    res = sb.table("inventory").select("*").eq("business_id", business_id).order("name").execute()
    return res.data or []


@router.post("")
async def create_inventory(payload: InventoryCreate, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    data = payload.model_dump()
    data["business_id"] = business_id
    # Seed initial stock history
    if data.get("stock", 0) > 0:
        data["stock_history"] = [{
            "ts": now_iso(),
            "delta": data["stock"],
            "new_stock": data["stock"],
            "reason": "Initial",
            "note": "Initial stock",
        }]
    res = sb.table("inventory").insert(data).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Could not create inventory item")
    return res.data[0]


@router.patch("/{item_id}")
async def update_inventory(item_id: str, payload: InventoryUpdate, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    data = payload.model_dump(exclude_none=True)
    data["updated_at"] = now_iso()
    res = sb.table("inventory").update(data).eq("id", item_id).eq("business_id", business_id).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Item not found")
    return res.data[0]


@router.post("/{item_id}/adjust")
async def adjust_stock(item_id: str, payload: StockAdjustRequest, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    new_stock = adjust_inventory_stock(business_id, item_id, payload.delta, payload.reason or "Adjustment", payload.note)
    if new_stock is None:
        raise HTTPException(status_code=404, detail="Item not found")
    return {"stock": new_stock}


@router.delete("/{item_id}")
async def delete_inventory(item_id: str, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    sb.table("inventory").delete().eq("id", item_id).eq("business_id", business_id).execute()
    return {"deleted": True}
