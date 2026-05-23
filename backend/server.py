from fastapi import FastAPI, APIRouter
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
import os
import logging
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# WIKAGO routers
from app.routers.auth_router import router as auth_router
from app.routers.businesses import router as businesses_router
from app.routers.inventory import router as inventory_router
from app.routers.orders import router as orders_router
from app.routers.purchases import router as purchases_router
from app.routers.remittances import router as remittances_router
from app.routers.misc import router as misc_router
from app.routers.analytics import router as analytics_router
from app.routers.templates import router as templates_router
from app.routers.export import router as export_router
from app.routers.admin import router as admin_router

app = FastAPI(title="WIKAGO API", version="1.0.0")

# Single /api prefix
api_router = APIRouter(prefix="/api")


@api_router.get("/")
async def root():
    return {"app": "WIKAGO", "ok": True}


@api_router.get("/health")
async def health():
    return {"status": "ok"}


# Include all feature routers under /api
api_router.include_router(auth_router)
api_router.include_router(businesses_router)
api_router.include_router(inventory_router)
api_router.include_router(orders_router)
api_router.include_router(purchases_router)
api_router.include_router(remittances_router)
api_router.include_router(misc_router)
api_router.include_router(analytics_router)
api_router.include_router(templates_router)
api_router.include_router(export_router)
api_router.include_router(admin_router)

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)
