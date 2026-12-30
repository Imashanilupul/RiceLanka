from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings

from app.routes.dashboard import router as dashboardRouter
from app.routes.districts import router as districtsRouter
from app.routes.graph import router as graphRouter
from app.routes.irrigation import router as irrigationRouter
from app.routes.records import router as recordsRouter
from app.routes.seasons import router as seasonsRouter
from app.routes.semantic_search import router as semanticSearchRouter
from app.routes.statistics import router as statisticsRouter
from app.routes.varieties import router as varietiesRouter

app = FastAPI(
    title="RiceLanka API",
    description="Sri Lankan Paddy Cultivation Knowledge Graph API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"message": "Welcome to RiceLanka API", "status": "running"}


@app.get("/api/health")
def health():
    return {"status": "healthy"}


app.include_router(
    dashboardRouter,
    prefix="/api",
)

app.include_router(
    districtsRouter,
    prefix="/api",
)

app.include_router(
    graphRouter,
    prefix="/api",
)

app.include_router(
    recordsRouter,
    prefix="/api",
)

app.include_router(
    irrigationRouter,
    prefix="/api",
)

app.include_router(
    varietiesRouter,
    prefix="/api",
)

app.include_router(
    seasonsRouter,
    prefix="/api",
)

app.include_router(
    statisticsRouter,
    prefix="/api",
)

app.include_router(
    semanticSearchRouter,
    prefix="/api",
)
