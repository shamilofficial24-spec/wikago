"""Export & backup helpers."""
import csv
import io
import json
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse, JSONResponse
from ..auth import get_current_user, CurrentUser
from ..db import get_sb
from ..utils import assert_business

router = APIRouter(prefix="/export", tags=["export"])


@router.get("/orders.csv")
async def export_orders(business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    rows = sb.table("orders").select("*").eq("business_id", business_id).order("order_date", desc=True).execute().data or []
    output = io.StringIO()
    if rows:
        keys = list(rows[0].keys())
        writer = csv.DictWriter(output, fieldnames=keys)
        writer.writeheader()
        for r in rows:
            writer.writerow({k: r.get(k) for k in keys})
    output.seek(0)
    return StreamingResponse(iter([output.getvalue()]), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=orders.csv"})


@router.get("/backup.json")
async def backup_json(business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    biz = assert_business(business_id, user)
    sb = get_sb()
    payload = {
        "business": biz,
        "orders": sb.table("orders").select("*").eq("business_id", business_id).execute().data or [],
        "inventory": sb.table("inventory").select("*").eq("business_id", business_id).execute().data or [],
        "purchases": sb.table("purchases").select("*").eq("business_id", business_id).execute().data or [],
        "remittances": sb.table("remittances").select("*").eq("business_id", business_id).execute().data or [],
        "misc_entries": sb.table("misc_entries").select("*").eq("business_id", business_id).execute().data or [],
        "templates": sb.table("templates").select("*").eq("business_id", business_id).execute().data or [],
    }
    return JSONResponse(content=payload, headers={"Content-Disposition": "attachment; filename=bizdesk-backup.json"})
