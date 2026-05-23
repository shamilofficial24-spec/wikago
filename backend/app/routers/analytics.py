"""Dashboard & analytics aggregations."""
from datetime import date, datetime, timedelta
from collections import defaultdict
from fastapi import APIRouter, Depends, Query
from ..auth import get_current_user, CurrentUser
from ..db import get_sb
from ..utils import assert_business

router = APIRouter(prefix="/analytics", tags=["analytics"])


def _date_range(period: str) -> tuple[date, date]:
    today = date.today()
    if period == "7d":
        return today - timedelta(days=6), today
    if period == "30d":
        return today - timedelta(days=29), today
    if period == "90d":
        return today - timedelta(days=89), today
    return date(2000, 1, 1), today


def _fetch_period_orders(sb, business_id: str, start: date, end: date):
    return sb.table("orders").select("*").eq("business_id", business_id).gte("order_date", start.isoformat()).lte("order_date", end.isoformat()).execute().data or []


@router.get("/dashboard")
async def dashboard(business_id: str = Query(...), period: str = Query("30d"), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    start, end = _date_range(period)

    orders = _fetch_period_orders(sb, business_id, start, end)
    purchases = sb.table("purchases").select("*").eq("business_id", business_id).gte("purchase_date", start.isoformat()).lte("purchase_date", end.isoformat()).execute().data or []
    remits = sb.table("remittances").select("*").eq("business_id", business_id).execute().data or []
    misc = sb.table("misc_entries").select("*").eq("business_id", business_id).gte("entry_date", start.isoformat()).lte("entry_date", end.isoformat()).execute().data or []
    inv = sb.table("inventory").select("*").eq("business_id", business_id).execute().data or []

    revenue = sum(float(o["revenue"]) for o in orders)
    total_cost = sum(float(o["total_cost"]) for o in orders)
    net_profit = sum(float(o["net_profit"]) for o in orders)
    units_sold = sum(float(o["qty"]) for o in orders)

    cod_orders = [o for o in orders if o.get("payment_type") == "COD"]
    prepaid_orders = [o for o in orders if o.get("payment_type") != "COD"]
    cod_revenue = sum(float(o["revenue"]) for o in cod_orders)
    prepaid_revenue = sum(float(o["revenue"]) for o in prepaid_orders)
    cod_shipping = sum(float(o["shipping"]) for o in cod_orders)
    prepaid_shipping = sum(float(o["shipping"]) for o in prepaid_orders)
    product_cost = sum(float(o["cost_per_unit"]) * float(o["qty"]) for o in orders)
    ad_spend = sum(float(o["ad_spend"]) for o in orders)
    returns_total = sum(float(o["returns"]) for o in orders)
    platform_fees = sum(float(o["platform_fee"]) for o in orders)
    cod_fees = sum(float(o["cod_fee"]) for o in orders)

    # Misc income/expense
    misc_income = sum(float(m["amount"]) for m in misc if m.get("type") == "income")
    misc_expense = sum(float(m["amount"]) for m in misc if m.get("type") == "expense")

    # Channels
    by_channel = defaultdict(lambda: {"orders": 0, "revenue": 0.0, "profit": 0.0, "units": 0.0})
    for o in orders:
        ch = o.get("channel") or "Other"
        by_channel[ch]["orders"] += 1
        by_channel[ch]["revenue"] += float(o["revenue"])
        by_channel[ch]["profit"] += float(o["net_profit"])
        by_channel[ch]["units"] += float(o["qty"])
    channels = [
        {"channel": k, **v, "margin_pct": (v["profit"] / v["revenue"] * 100) if v["revenue"] > 0 else 0}
        for k, v in by_channel.items()
    ]
    channels.sort(key=lambda x: x["revenue"], reverse=True)

    # Remittances summary (all-time-ish)
    rem_total = sum(float(r["amount"]) for r in remits)
    rem_received = sum(float(r["amount"]) for r in remits if r.get("status") == "Received")
    rem_pending = sum(float(r["amount"]) for r in remits if r.get("status") == "Pending")

    # Purchases
    purchase_total = sum(float(p["total"]) for p in purchases)
    purchase_credit = sum(float(p["credit_due"]) for p in purchases)
    purchase_count = len(purchases)

    # Inventory
    inv_count = len(inv)
    inv_low = len([i for i in inv if float(i["stock"]) <= float(i["low_alert"]) and float(i["stock"]) > 0])
    inv_oos = len([i for i in inv if float(i["stock"]) <= 0])
    inv_value = sum(float(i["stock"]) * float(i["cost_price"]) for i in inv)

    return {
        "period": period,
        "start": start.isoformat(),
        "end": end.isoformat(),
        "kpi": {
            "revenue": round(revenue, 2),
            "total_cost": round(total_cost, 2),
            "net_profit": round(net_profit + misc_income - misc_expense, 2),
            "orders_count": len(orders),
            "units_sold": units_sold,
            "avg_profit_per_order": round(net_profit / len(orders), 2) if orders else 0,
            "margin_pct": round((net_profit / revenue * 100), 2) if revenue > 0 else 0,
        },
        "breakdown": {
            "cod_revenue": round(cod_revenue, 2),
            "prepaid_revenue": round(prepaid_revenue, 2),
            "cod_shipping": round(cod_shipping, 2),
            "prepaid_shipping": round(prepaid_shipping, 2),
            "product_cost": round(product_cost, 2),
            "ad_spend": round(ad_spend, 2),
            "returns": round(returns_total, 2),
            "platform_fees": round(platform_fees, 2),
            "cod_fees": round(cod_fees, 2),
            "misc_income": round(misc_income, 2),
            "misc_expense": round(misc_expense, 2),
        },
        "payment_split": {
            "cod": {"orders": len(cod_orders), "revenue": round(cod_revenue, 2), "profit": round(sum(float(o["net_profit"]) for o in cod_orders), 2)},
            "prepaid": {"orders": len(prepaid_orders), "revenue": round(prepaid_revenue, 2), "profit": round(sum(float(o["net_profit"]) for o in prepaid_orders), 2)},
        },
        "channels": channels,
        "remittances": {
            "total": round(rem_total, 2),
            "received": round(rem_received, 2),
            "pending": round(rem_pending, 2),
        },
        "purchases": {
            "count": purchase_count,
            "total": round(purchase_total, 2),
            "credit_due": round(purchase_credit, 2),
        },
        "inventory": {
            "count": inv_count,
            "low_stock": inv_low,
            "out_of_stock": inv_oos,
            "value": round(inv_value, 2),
        },
    }


@router.get("/trend")
async def profit_trend(business_id: str = Query(...), period: str = Query("30d"), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    start, end = _date_range(period)
    orders = _fetch_period_orders(sb, business_id, start, end)
    by_day = defaultdict(lambda: {"revenue": 0.0, "profit": 0.0, "orders": 0})
    for o in orders:
        d = str(o.get("order_date"))[:10]
        by_day[d]["revenue"] += float(o["revenue"])
        by_day[d]["profit"] += float(o["net_profit"])
        by_day[d]["orders"] += 1
    # Fill missing days
    cur = start
    series = []
    while cur <= end:
        k = cur.isoformat()
        v = by_day.get(k, {"revenue": 0, "profit": 0, "orders": 0})
        series.append({"date": k, **v})
        cur += timedelta(days=1)
    return series


@router.get("/leaderboard")
async def product_leaderboard(business_id: str = Query(...), period: str = Query("30d"), user: CurrentUser = Depends(get_current_user)):
    assert_business(business_id, user)
    sb = get_sb()
    start, end = _date_range(period)
    orders = _fetch_period_orders(sb, business_id, start, end)
    by_prod = defaultdict(lambda: {"orders": 0, "units": 0.0, "revenue": 0.0, "profit": 0.0})
    for o in orders:
        name = o.get("product_name") or "Unknown"
        by_prod[name]["orders"] += 1
        by_prod[name]["units"] += float(o["qty"])
        by_prod[name]["revenue"] += float(o["revenue"])
        by_prod[name]["profit"] += float(o["net_profit"])
    result = [{"product": k, **v} for k, v in by_prod.items()]
    result.sort(key=lambda x: x["profit"], reverse=True)
    return result[:7]


@router.get("/break-even")
async def break_even(business_id: str = Query(...), user: CurrentUser = Depends(get_current_user)):
    biz = assert_business(business_id, user)
    sb = get_sb()
    fixed = float(biz.get("fixed_monthly_costs") or 0)
    # Use last 30 days
    start, end = _date_range("30d")
    orders = _fetch_period_orders(sb, business_id, start, end)
    if not orders:
        return {"fixed_monthly_costs": fixed, "avg_profit_per_order": 0, "orders_needed": 0, "orders_done": 0, "covered": False}
    profit_per_order = sum(float(o["net_profit"]) for o in orders) / len(orders)
    if profit_per_order <= 0:
        return {"fixed_monthly_costs": fixed, "avg_profit_per_order": round(profit_per_order, 2), "orders_needed": -1, "orders_done": len(orders), "covered": False}
    needed = fixed / profit_per_order
    covered_amount = profit_per_order * len(orders)
    return {
        "fixed_monthly_costs": fixed,
        "avg_profit_per_order": round(profit_per_order, 2),
        "orders_needed": round(needed, 1),
        "orders_done": len(orders),
        "covered": covered_amount >= fixed,
        "remaining_orders": max(0, round(needed - len(orders), 1)),
    }


@router.get("/finance")
async def finance(business_id: str = Query(...), start: str = Query(None), end: str = Query(None), user: CurrentUser = Depends(get_current_user)):
    """Custom date-range P&L for finance page."""
    assert_business(business_id, user)
    sb = get_sb()
    today = date.today()
    s = date.fromisoformat(start) if start else date(2000, 1, 1)
    e = date.fromisoformat(end) if end else today
    orders = sb.table("orders").select("*").eq("business_id", business_id).gte("order_date", s.isoformat()).lte("order_date", e.isoformat()).execute().data or []
    misc = sb.table("misc_entries").select("*").eq("business_id", business_id).gte("entry_date", s.isoformat()).lte("entry_date", e.isoformat()).execute().data or []

    revenue = sum(float(o["revenue"]) for o in orders)
    net = sum(float(o["net_profit"]) for o in orders)
    misc_income = sum(float(m["amount"]) for m in misc if m.get("type") == "income")
    misc_expense = sum(float(m["amount"]) for m in misc if m.get("type") == "expense")

    expense_breakdown = defaultdict(float)
    for o in orders:
        expense_breakdown["Product Cost"] += float(o["cost_per_unit"]) * float(o["qty"])
        expense_breakdown["Shipping"] += float(o["shipping"])
        expense_breakdown["COD Fee"] += float(o["cod_fee"])
        expense_breakdown["Platform Fee"] += float(o["platform_fee"])
        expense_breakdown["Ad Spend"] += float(o["ad_spend"])
        expense_breakdown["Returns"] += float(o["returns"])
        expense_breakdown["Other"] += float(o["other_deductions"])
    for m in misc:
        if m.get("type") == "expense":
            expense_breakdown[m.get("category") or "Other"] += float(m["amount"])

    cod = [o for o in orders if o.get("payment_type") == "COD"]
    pre = [o for o in orders if o.get("payment_type") != "COD"]
    cmp_data = {
        "cod": {
            "orders": len(cod),
            "revenue": round(sum(float(o["revenue"]) for o in cod), 2),
            "profit": round(sum(float(o["net_profit"]) for o in cod), 2),
            "shipping": round(sum(float(o["shipping"]) for o in cod), 2),
            "margin_pct": round((sum(float(o["net_profit"]) for o in cod) / sum(float(o["revenue"]) for o in cod) * 100), 2) if cod and sum(float(o["revenue"]) for o in cod) > 0 else 0,
        },
        "prepaid": {
            "orders": len(pre),
            "revenue": round(sum(float(o["revenue"]) for o in pre), 2),
            "profit": round(sum(float(o["net_profit"]) for o in pre), 2),
            "shipping": round(sum(float(o["shipping"]) for o in pre), 2),
            "margin_pct": round((sum(float(o["net_profit"]) for o in pre) / sum(float(o["revenue"]) for o in pre) * 100), 2) if pre and sum(float(o["revenue"]) for o in pre) > 0 else 0,
        },
    }

    gst_collected = sum(
        (float(o["revenue"]) * float(o.get("gst_pct") or 0) / 100.0) for o in orders if (o.get("gst_pct") or 0) > 0
    )

    return {
        "start": s.isoformat(),
        "end": e.isoformat(),
        "revenue": round(revenue, 2),
        "net_profit": round(net + misc_income - misc_expense, 2),
        "misc_income": round(misc_income, 2),
        "misc_expense": round(misc_expense, 2),
        "expense_breakdown": [{"name": k, "value": round(v, 2)} for k, v in expense_breakdown.items() if v > 0],
        "comparison": cmp_data,
        "gst_collected": round(gst_collected, 2),
    }
