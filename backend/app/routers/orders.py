"""Orders CRUD + bulk + quick add."""
from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query
from ..auth import get_current_user, CurrentUser
from ..db import get_sb
from ..models import OrderCreate, OrderUpdate, BulkOrderCreate
from ..utils import now_iso, assert_business, calc_order_totals, adjust_inventory_stock

router = APIRouter(prefix="/orders", tags=["orders"])


def _prepare(o: dict) -> dict:
    """Compute revenue/cost/profit. Stringify date."""
    totals = calc_order_totals(o)
    o.update(totals)
    if isinstance(o.get("order_date"), date):
        o["order_date"] = o["order_date"].isoformat()
    elif not o.get("order_date"):
        o["order_date"] = date.today().isoformat()
    return o


@router.get("")
async def list_orders(
    business_id: str = Query(...),
    limit: int = Query(500, le=2000),
    user: CurrentUser = Depends(get_current_user),
):
    assert_business(business_id, user)
    sb = get_sb()
    res = sb.table("orders").select("*").eq("business_id", business_id).order("order_date", desc=True).order("created_at", desc=True).limit(limit).execute()
    return res.data or []


@router.post("")
async def create_order(payload: OrderCreate, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    data = _prepare(payload.model_dump())
    data["business_id"] = business_id
    res = sb.table("orders").insert(data).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Could not create order")
    order = res.data[0]
    # Auto-decrement inventory
    if data.get("inventory_id"):
        adjust_inventory_stock(business_id, data["inventory_id"], -float(data.get("qty") or 0), "Order", note=f"Order {order['id'][:8]}")
    return order


@router.post("/bulk")
async def create_bulk_orders(payload: BulkOrderCreate, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    base = _prepare(payload.order.model_dump())
    base["business_id"] = business_id
    rows = [dict(base) for _ in range(payload.count)]
    res = sb.table("orders").insert(rows).execute()
    created = res.data or []
    if base.get("inventory_id"):
        total_qty = float(base.get("qty") or 0) * payload.count
        adjust_inventory_stock(business_id, base["inventory_id"], -total_qty, "Bulk Order", note=f"Bulk {payload.count}x")
    return {"count": len(created), "orders": created}


@router.patch("/{order_id}")
async def update_order(order_id: str, payload: OrderUpdate, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    data = payload.model_dump(exclude_none=True)
    # Recalc totals on any change
    cur = sb.table("orders").select("*").eq("id", order_id).eq("business_id", business_id).limit(1).execute()
    if not cur.data:
        raise HTTPException(status_code=404, detail="Order not found")
    merged = {**cur.data[0], **data}
    totals = calc_order_totals(merged)
    data.update(totals)
    if isinstance(data.get("order_date"), date):
        data["order_date"] = data["order_date"].isoformat()
    data["updated_at"] = now_iso()
    res = sb.table("orders").update(data).eq("id", order_id).eq("business_id", business_id).execute()
    return res.data[0] if res.data else {}


@router.delete("/{order_id}")
async def delete_order(order_id: str, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    # Optional: restore inventory
    cur = sb.table("orders").select("inventory_id,qty").eq("id", order_id).eq("business_id", business_id).limit(1).execute()
    if cur.data and cur.data[0].get("inventory_id"):
        adjust_inventory_stock(business_id, cur.data[0]["inventory_id"], float(cur.data[0].get("qty") or 0), "Order Deleted", note=f"Restored from {order_id[:8]}")
    sb.table("orders").delete().eq("id", order_id).eq("business_id", business_id).execute()
    return {"deleted": True}


@router.post("/preview")
async def preview_order(payload: OrderCreate, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    """Calculate profit/loss without saving — used for live preview."""
    assert_business(business_id, user)
    return calc_order_totals(payload.model_dump())
