from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings

from app.routes.dashboard import router as dashboardRouter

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
