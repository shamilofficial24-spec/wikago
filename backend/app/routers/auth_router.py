"""Auth router: signup, login (email/password), Google session login, /me"""
from fastapi import APIRouter, HTTPException
from ..db import get_sb
from ..auth import (
    hash_password,
    verify_password,
    issue_jwt,
    fetch_emergent_session,
    get_current_user,
    CurrentUser,
)
from ..models import SignupRequest, LoginRequest, GoogleSessionRequest, AuthResponse
from fastapi import Depends
from ..utils import now_iso

router = APIRouter(prefix="/auth", tags=["auth"])


def _serialize_user(u: dict) -> dict:
    return {
        "id": u["id"],
        "email": u["email"],
        "full_name": u.get("full_name"),
        "avatar_url": u.get("avatar_url"),
    }


@router.post("/signup", response_model=AuthResponse)
async def signup(payload: SignupRequest):
    sb = get_sb()
    existing = sb.table("app_users").select("id").eq("email", payload.email.lower()).limit(1).execute()
    if existing.data:
        raise HTTPException(status_code=400, detail="An account with this email already exists")

    pw_hash = hash_password(payload.password)
    res = sb.table("app_users").insert({
        "email": payload.email.lower(),
        "password_hash": pw_hash,
        "full_name": payload.full_name,
    }).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Could not create user")
    u = res.data[0]
    token = issue_jwt(u["id"], u["email"])
    return {"token": token, "user": _serialize_user(u)}


@router.post("/login", response_model=AuthResponse)
async def login(payload: LoginRequest):
    sb = get_sb()
    res = sb.table("app_users").select("*").eq("email", payload.email.lower()).limit(1).execute()
    if not res.data:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    u = res.data[0]
    if not u.get("password_hash"):
        raise HTTPException(status_code=401, detail="This account uses Google sign-in. Please use the Google button.")
    if not verify_password(payload.password, u["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = issue_jwt(u["id"], u["email"])
    return {"token": token, "user": _serialize_user(u)}


@router.post("/google", response_model=AuthResponse)
async def google_login(payload: GoogleSessionRequest):
    """Receive session_id from Emergent's Google auth flow, fetch user data, find or create."""
    data = await fetch_emergent_session(payload.session_id)
    # Expected fields: id (google sub), email, name, picture, session_token
    google_sub = data.get("id") or data.get("sub") or data.get("user_id")
    email = (data.get("email") or "").lower()
    name = data.get("name") or data.get("full_name")
    picture = data.get("picture") or data.get("avatar_url")
    if not email:
        raise HTTPException(status_code=400, detail="Google session did not return email")

    sb = get_sb()
    # Find by google_sub first, then by email
    user_row = None
    if google_sub:
        r = sb.table("app_users").select("*").eq("google_sub", google_sub).limit(1).execute()
        if r.data:
            user_row = r.data[0]
    if not user_row:
        r = sb.table("app_users").select("*").eq("email", email).limit(1).execute()
        if r.data:
            user_row = r.data[0]
            # Link google_sub to existing email user
            if google_sub and not user_row.get("google_sub"):
                upd = sb.table("app_users").update({
                    "google_sub": google_sub,
                    "full_name": user_row.get("full_name") or name,
                    "avatar_url": user_row.get("avatar_url") or picture,
                    "updated_at": now_iso(),
                }).eq("id", user_row["id"]).execute()
                if upd.data:
                    user_row = upd.data[0]
    if not user_row:
        # Create new
        ins = sb.table("app_users").insert({
            "email": email,
            "google_sub": google_sub,
            "full_name": name,
            "avatar_url": picture,
        }).execute()
        if not ins.data:
            raise HTTPException(status_code=500, detail="Could not create user")
        user_row = ins.data[0]

    token = issue_jwt(user_row["id"], user_row["email"])
    return {"token": token, "user": _serialize_user(user_row)}


@router.get("/me")
async def me(user: CurrentUser = Depends(get_current_user)):
    return user.model_dump()
