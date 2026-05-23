"""BizDesk Backend API tests
Covers: auth, businesses, inventory, orders (+bulk/preview), purchases,
remittances, misc, analytics (dashboard/trend/leaderboard/break-even/finance),
export, and cross-tenant isolation.
"""
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://web-builder-1940.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

EXISTING_EMAIL = "demo1779526917@bizdesk.app"
EXISTING_PASSWORD = "test123"


# ---------- shared session/fixtures ----------
@pytest.fixture(scope="session")
def s_existing():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    r = s.post(f"{API}/auth/login", json={"email": EXISTING_EMAIL, "password": EXISTING_PASSWORD})
    assert r.status_code == 200, r.text
    tok = r.json()["token"]
    s.headers.update({"Authorization": f"Bearer {tok}"})
    return s


@pytest.fixture(scope="session")
def s_existing_business_id(s_existing):
    r = s_existing.get(f"{API}/businesses")
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list) and len(data) >= 1
    return data[0]["id"]


@pytest.fixture(scope="session")
def s_userA():
    """A fresh user with their own session + business."""
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    email = f"tester_a_{int(time.time())}_{uuid.uuid4().hex[:6]}@bizdesk.app"
    r = s.post(f"{API}/auth/signup", json={"email": email, "password": "secret123", "full_name": "Tester A"})
    assert r.status_code == 200, r.text
    s.headers.update({"Authorization": f"Bearer {r.json()['token']}"})
    # Create business
    rb = s.post(f"{API}/businesses", json={"name": "TEST_BizA", "fixed_monthly_costs": 5000})
    assert rb.status_code == 200, rb.text
    return {"session": s, "email": email, "business_id": rb.json()["id"]}


@pytest.fixture(scope="session")
def s_userB():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    email = f"tester_b_{int(time.time())}_{uuid.uuid4().hex[:6]}@bizdesk.app"
    r = s.post(f"{API}/auth/signup", json={"email": email, "password": "secret123", "full_name": "Tester B"})
    assert r.status_code == 200, r.text
    s.headers.update({"Authorization": f"Bearer {r.json()['token']}"})
    rb = s.post(f"{API}/businesses", json={"name": "TEST_BizB"})
    assert rb.status_code == 200
    return {"session": s, "email": email, "business_id": rb.json()["id"]}


# ---------- Auth ----------
class TestAuth:
    def test_health(self):
        r = requests.get(f"{API}/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"

    def test_login_existing_user(self):
        r = requests.post(f"{API}/auth/login", json={"email": EXISTING_EMAIL, "password": EXISTING_PASSWORD})
        assert r.status_code == 200
        body = r.json()
        assert "token" in body and isinstance(body["token"], str)
        assert body["user"]["email"] == EXISTING_EMAIL

    def test_login_wrong_password(self):
        r = requests.post(f"{API}/auth/login", json={"email": EXISTING_EMAIL, "password": "wrongpass"})
        assert r.status_code == 401

    def test_signup_and_me(self):
        email = f"tester_signup_{int(time.time())}@bizdesk.app"
        r = requests.post(f"{API}/auth/signup", json={"email": email, "password": "abc123", "full_name": "Signup Test"})
        assert r.status_code == 200, r.text
        tok = r.json()["token"]
        r2 = requests.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {tok}"})
        assert r2.status_code == 200
        assert r2.json()["email"] == email

    def test_signup_duplicate_rejected(self):
        r = requests.post(f"{API}/auth/signup", json={"email": EXISTING_EMAIL, "password": "abc123"})
        assert r.status_code == 400

    def test_no_token_rejected(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_invalid_token_rejected(self):
        r = requests.get(f"{API}/auth/me", headers={"Authorization": "Bearer not-a-token"})
        assert r.status_code == 401


# ---------- Businesses ----------
class TestBusinesses:
    def test_list_for_existing(self, s_existing):
        r = s_existing.get(f"{API}/businesses")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_create_patch_delete(self, s_existing):
        # Create
        r = s_existing.post(f"{API}/businesses", json={"name": "TEST_Temp", "city": "Mumbai"})
        assert r.status_code == 200
        biz = r.json()
        bid = biz["id"]
        assert biz["name"] == "TEST_Temp"
        # Patch
        r2 = s_existing.patch(f"{API}/businesses/{bid}", json={"city": "Pune", "accent_color": "violet"})
        assert r2.status_code == 200
        # GET verify
        r3 = s_existing.get(f"{API}/businesses/{bid}")
        assert r3.status_code == 200
        assert r3.json()["city"] == "Pune"
        # Delete
        r4 = s_existing.delete(f"{API}/businesses/{bid}")
        assert r4.status_code == 200
        # Confirm 404
        r5 = s_existing.get(f"{API}/businesses/{bid}")
        assert r5.status_code == 404


# ---------- Inventory ----------
class TestInventory:
    def test_inventory_crud_and_adjust(self, s_userA):
        s = s_userA["session"]
        bid = s_userA["business_id"]
        # Create
        r = s.post(f"{API}/inventory?business_id={bid}", json={
            "name": "TEST_Item", "selling_price": 500, "cost_price": 200, "stock": 10, "low_alert": 3
        })
        assert r.status_code == 200, r.text
        item = r.json()
        iid = item["id"]
        assert item["stock"] == 10
        # List
        r2 = s.get(f"{API}/inventory?business_id={bid}")
        assert r2.status_code == 200
        assert any(i["id"] == iid for i in r2.json())
        # Adjust +5
        r3 = s.post(f"{API}/inventory/{iid}/adjust?business_id={bid}", json={"delta": 5, "reason": "Restock"})
        assert r3.status_code == 200
        assert r3.json()["stock"] == 15
        # Verify stock_history grew
        r4 = s.get(f"{API}/inventory?business_id={bid}")
        upd = [i for i in r4.json() if i["id"] == iid][0]
        assert len(upd.get("stock_history") or []) >= 2


# ---------- Orders ----------
class TestOrders:
    def test_order_preview_formula(self, s_userA):
        s = s_userA["session"]; bid = s_userA["business_id"]
        payload = {
            "product_name": "TEST_Prod", "qty": 2, "selling_price": 500,
            "cost_per_unit": 200, "shipping": 50, "cod_fee": 20,
            "platform_fee": 30, "ad_spend": 10, "returns": 0, "other_deductions": 0,
            "gst_pct": 0, "gst_mode": "exclusive", "payment_type": "COD", "channel": "Amazon",
        }
        r = s.post(f"{API}/orders/preview?business_id={bid}", json=payload)
        assert r.status_code == 200
        d = r.json()
        # revenue = 2*500=1000; cost = 2*200 + 50+20+30+10 = 510; profit=490
        assert d["revenue"] == 1000
        assert d["total_cost"] == 510
        assert d["net_profit"] == 490

    def test_order_preview_gst_inclusive(self, s_userA):
        s = s_userA["session"]; bid = s_userA["business_id"]
        payload = {
            "product_name": "TEST_GST", "qty": 1, "selling_price": 118,
            "cost_per_unit": 50, "gst_pct": 18, "gst_mode": "inclusive",
        }
        r = s.post(f"{API}/orders/preview?business_id={bid}", json=payload)
        assert r.status_code == 200
        d = r.json()
        # inclusive: revenue = 118 / 1.18 = 100
        assert abs(d["revenue"] - 100.0) < 0.01

    def test_order_create_decrements_inventory(self, s_userA):
        s = s_userA["session"]; bid = s_userA["business_id"]
        # Make new item
        ri = s.post(f"{API}/inventory?business_id={bid}", json={"name": "TEST_DecItem", "stock": 20, "cost_price": 100, "selling_price": 250})
        iid = ri.json()["id"]
        # Create order linked to inventory, qty 3
        ro = s.post(f"{API}/orders?business_id={bid}", json={
            "inventory_id": iid, "product_name": "TEST_DecItem", "qty": 3,
            "selling_price": 250, "cost_per_unit": 100, "payment_type": "Prepaid", "channel": "Meesho",
        })
        assert ro.status_code == 200, ro.text
        order = ro.json()
        assert order["revenue"] == 750
        # Verify stock decremented
        rl = s.get(f"{API}/inventory?business_id={bid}")
        upd = [i for i in rl.json() if i["id"] == iid][0]
        assert float(upd["stock"]) == 17.0

    def test_order_bulk_decrements_by_n_times_qty(self, s_userA):
        s = s_userA["session"]; bid = s_userA["business_id"]
        ri = s.post(f"{API}/inventory?business_id={bid}", json={"name": "TEST_BulkItem", "stock": 100, "cost_price": 10, "selling_price": 30})
        iid = ri.json()["id"]
        payload = {
            "order": {"inventory_id": iid, "product_name": "TEST_BulkItem", "qty": 2, "selling_price": 30, "cost_per_unit": 10, "channel": "Flipkart"},
            "count": 5,
        }
        r = s.post(f"{API}/orders/bulk?business_id={bid}", json=payload)
        assert r.status_code == 200
        body = r.json()
        assert body["count"] == 5
        # Stock should drop by 5 * 2 = 10
        rl = s.get(f"{API}/inventory?business_id={bid}")
        upd = [i for i in rl.json() if i["id"] == iid][0]
        assert float(upd["stock"]) == 90.0

    def test_list_orders(self, s_userA):
        s = s_userA["session"]; bid = s_userA["business_id"]
        r = s.get(f"{API}/orders?business_id={bid}")
        assert r.status_code == 200
        assert isinstance(r.json(), list)


# ---------- Purchases ----------
class TestPurchases:
    def test_purchase_paid_mode_and_inventory_create(self, s_userA):
        s = s_userA["session"]; bid = s_userA["business_id"]
        payload = {
            "supplier_name": "TEST_Sup",
            "invoice_number": "INV-001",
            "items": [
                {"name": "TEST_PurchA", "qty": 10, "cost": 50},
                {"name": "TEST_PurchB", "qty": 5, "cost": 100},
            ],
            "shipping_total": 100,
            "gst_pct": 18,
            "payment_mode": "Paid",
        }
        r = s.post(f"{API}/purchases?business_id={bid}", json=payload)
        assert r.status_code == 200, r.text
        p = r.json()
        # subtotal = 500 + 500 = 1000; gst = 180; total = 1000+100+0+180=1280
        assert p["subtotal"] == 1000.0
        assert p["gst_amount"] == 180.0
        assert p["total"] == 1280.0
        assert p["amount_paid"] == 1280.0  # auto-set for Paid
        assert p["credit_due"] == 0.0
        # Proportional shipping: each item value=500 → shipping_alloc=50
        for it in p["items"]:
            assert it["shipping_alloc"] == 50.0
            assert it.get("inventory_id")  # should be created
        # Verify inventory items exist
        rl = s.get(f"{API}/inventory?business_id={bid}")
        names = [i["name"] for i in rl.json()]
        assert "TEST_PurchA" in names and "TEST_PurchB" in names

    def test_purchase_credit_mode_zero_paid(self, s_userA):
        s = s_userA["session"]; bid = s_userA["business_id"]
        r = s.post(f"{API}/purchases?business_id={bid}", json={
            "items": [{"name": "TEST_CredItem", "qty": 1, "cost": 200}],
            "payment_mode": "Credit",
        })
        assert r.status_code == 200
        p = r.json()
        assert p["amount_paid"] == 0
        assert p["credit_due"] == p["total"]


# ---------- Remittances ----------
class TestRemittances:
    def test_remit_create_toggle_delete(self, s_userA):
        s = s_userA["session"]; bid = s_userA["business_id"]
        r = s.post(f"{API}/remittances?business_id={bid}", json={"channel": "Meesho", "amount": 1500, "status": "Pending"})
        assert r.status_code == 200
        rid = r.json()["id"]
        # Toggle → Received
        rt = s.post(f"{API}/remittances/{rid}/toggle?business_id={bid}")
        assert rt.status_code == 200
        assert rt.json()["status"] == "Received"
        # Toggle → Pending
        rt2 = s.post(f"{API}/remittances/{rid}/toggle?business_id={bid}")
        assert rt2.json()["status"] == "Pending"
        # Delete
        rd = s.delete(f"{API}/remittances/{rid}?business_id={bid}")
        assert rd.status_code == 200


# ---------- Misc ----------
class TestMisc:
    def test_misc_create_list_delete(self, s_userA):
        s = s_userA["session"]; bid = s_userA["business_id"]
        r = s.post(f"{API}/misc?business_id={bid}", json={"name": "TEST_Rent", "type": "expense", "category": "Rent", "amount": 8000})
        assert r.status_code == 200
        mid = r.json()["id"]
        rl = s.get(f"{API}/misc?business_id={bid}")
        assert any(m["id"] == mid for m in rl.json())
        s.delete(f"{API}/misc/{mid}?business_id={bid}")


# ---------- Analytics ----------
class TestAnalytics:
    def test_dashboard_has_keys(self, s_existing, s_existing_business_id):
        r = s_existing.get(f"{API}/analytics/dashboard?business_id={s_existing_business_id}&period=30d")
        assert r.status_code == 200, r.text
        d = r.json()
        for k in ("kpi", "breakdown", "payment_split", "channels", "remittances", "inventory", "purchases"):
            assert k in d
        for k in ("revenue", "total_cost", "net_profit", "orders_count"):
            assert k in d["kpi"]

    def test_trend_period_length(self, s_existing, s_existing_business_id):
        r = s_existing.get(f"{API}/analytics/trend?business_id={s_existing_business_id}&period=7d")
        assert r.status_code == 200
        series = r.json()
        assert isinstance(series, list)
        assert len(series) == 7

    def test_leaderboard_top7(self, s_existing, s_existing_business_id):
        r = s_existing.get(f"{API}/analytics/leaderboard?business_id={s_existing_business_id}&period=30d")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) <= 7

    def test_break_even_uses_fixed_costs(self, s_userA):
        s = s_userA["session"]; bid = s_userA["business_id"]
        r = s.get(f"{API}/analytics/break-even?business_id={bid}")
        assert r.status_code == 200
        d = r.json()
        assert d["fixed_monthly_costs"] == 5000

    def test_finance_returns_breakdown(self, s_existing, s_existing_business_id):
        r = s_existing.get(f"{API}/analytics/finance?business_id={s_existing_business_id}")
        assert r.status_code == 200
        d = r.json()
        assert "expense_breakdown" in d
        assert "comparison" in d
        assert "cod" in d["comparison"] and "prepaid" in d["comparison"]


# ---------- Tenancy ----------
class TestTenancy:
    def test_userA_cannot_read_userB_business(self, s_userA, s_userB):
        sA = s_userA["session"]; bidB = s_userB["business_id"]
        r = sA.get(f"{API}/businesses/{bidB}")
        assert r.status_code == 404

    def test_userA_cannot_list_inventory_in_userB_biz(self, s_userA, s_userB):
        sA = s_userA["session"]; bidB = s_userB["business_id"]
        r = sA.get(f"{API}/inventory?business_id={bidB}")
        assert r.status_code == 404

    def test_userA_cannot_create_order_in_userB_biz(self, s_userA, s_userB):
        sA = s_userA["session"]; bidB = s_userB["business_id"]
        r = sA.post(f"{API}/orders?business_id={bidB}", json={
            "product_name": "TEST_Foreign", "qty": 1, "selling_price": 100, "cost_per_unit": 50
        })
        assert r.status_code == 404

    def test_userA_cannot_access_userB_analytics(self, s_userA, s_userB):
        sA = s_userA["session"]; bidB = s_userB["business_id"]
        r = sA.get(f"{API}/analytics/dashboard?business_id={bidB}")
        assert r.status_code == 404


# ---------- Export ----------
class TestExport:
    def test_orders_csv(self, s_existing, s_existing_business_id):
        r = s_existing.get(f"{API}/export/orders.csv?business_id={s_existing_business_id}")
        assert r.status_code == 200
        assert "text/csv" in r.headers.get("content-type", "")

    def test_backup_json(self, s_existing, s_existing_business_id):
        r = s_existing.get(f"{API}/export/backup.json?business_id={s_existing_business_id}")
        assert r.status_code == 200
        body = r.json()
        for k in ("business", "orders", "inventory", "purchases", "remittances"):
            assert k in body
