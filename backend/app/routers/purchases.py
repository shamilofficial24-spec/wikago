"""Purchases CRUD with auto inventory sync."""
from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query
from ..auth import get_current_user, CurrentUser
from ..db import get_sb
from ..models import PurchaseCreate
from ..utils import now_iso, assert_business, adjust_inventory_stock

router = APIRouter(prefix="/purchases", tags=["purchases"])


@router.get("")
async def list_purchases(business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    res = sb.table("purchases").select("*").eq("business_id", business_id).order("purchase_date", desc=True).order("created_at", desc=True).execute()
    return res.data or []


@router.post("")
async def create_purchase(payload: PurchaseCreate, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()

    items = [it.model_dump() for it in payload.items]
    # Subtotal & proportional shipping allocation
    subtotal = sum((float(i["qty"]) * float(i["cost"])) for i in items)
    shipping_total = float(payload.shipping_total or 0)
    other = float(payload.other_charges or 0)
    for it in items:
        item_value = float(it["qty"]) * float(it["cost"])
        it["shipping_alloc"] = round((item_value / subtotal) * shipping_total, 2) if subtotal > 0 else 0

    gst_amount = round(subtotal * (float(payload.gst_pct or 0) / 100.0), 2)
    total = round(subtotal + shipping_total + other + gst_amount, 2)
    amount_paid = float(payload.amount_paid or 0)
    if payload.payment_mode == "Paid":
        amount_paid = total
    elif payload.payment_mode == "Credit":
        amount_paid = 0
    credit_due = round(total - amount_paid, 2)

    pd = payload.purchase_date.isoformat() if isinstance(payload.purchase_date, date) else (payload.purchase_date or date.today().isoformat())

    data = {
        "business_id": business_id,
        "supplier_name": payload.supplier_name,
        "supplier_phone": payload.supplier_phone,
        "supplier_gstin": payload.supplier_gstin,
        "invoice_number": payload.invoice_number,
        "purchase_date": pd,
        "address": payload.address,
        "items": items,
        "shipping_total": shipping_total,
        "other_charges": other,
        "gst_pct": float(payload.gst_pct or 0),
        "gst_amount": gst_amount,
        "subtotal": round(subtotal, 2),
        "total": total,
        "payment_mode": payload.payment_mode,
        "amount_paid": amount_paid,
        "credit_due": credit_due,
        "notes": payload.notes,
    }
    res = sb.table("purchases").insert(data).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Could not create purchase")
    purchase = res.data[0]

    # Sync inventory: existing items get stock+cost updated; new items get created
    for it in items:
        inv_id = it.get("inventory_id")
        if inv_id:
            cur = sb.table("inventory").select("*").eq("id", inv_id).eq("business_id", business_id).limit(1).execute()
            if cur.data:
                sb.table("inventory").update({"cost_price": float(it["cost"]), "updated_at": now_iso()}).eq("id", inv_id).execute()
                adjust_inventory_stock(business_id, inv_id, float(it["qty"]), "Purchase", note=f"PO #{payload.invoice_number or purchase['id'][:8]}")
        else:
            # Create new product
            new = sb.table("inventory").insert({
                "business_id": business_id,
                "name": it["name"],
                "cost_price": float(it["cost"]),
                "selling_price": float(it["cost"]) * 1.3,
                "stock": float(it["qty"]),
                "low_alert": 5,
                "supplier_name": payload.supplier_name,
                "supplier_phone": payload.supplier_phone,
                "stock_history": [{
                    "ts": now_iso(),
                    "delta": float(it["qty"]),
                    "new_stock": float(it["qty"]),
                    "reason": "Purchase",
                    "note": f"From PO {payload.invoice_number or purchase['id'][:8]}",
                }],
            }).execute()
            if new.data:
                it["inventory_id"] = new.data[0]["id"]

    # Save back the item linkages
    sb.table("purchases").update({"items": items}).eq("id", purchase["id"]).execute()
    purchase["items"] = items
    return purchase


@router.delete("/{purchase_id}")
async def delete_purchase(purchase_id: str, business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    sb.table("purchases").delete().eq("id", purchase_id).eq("business_id", business_id).execute()
    return {"deleted": True}
