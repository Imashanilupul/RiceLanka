from fastapi import APIRouter, HTTPException, Query

from app.services import dashboard_service
from app.schemas.dashboard import (
    DashboardSummary,
    NationalTrend,
    DistrictRanking,
)

router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard"],
)


@router.get("/summary", response_model=DashboardSummary)
async def dashboard_summary():
    """Get the latest national paddy cultivation statistics."""

    try:
        return await dashboard_service.get_summary()

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve dashboard summary: {str(exc)}",
        )


@router.get("/national-trends", response_model=list[NationalTrend])
async def national_trends():
    """Get national production and yield statistics over time."""

    try:
        return await dashboard_service.get_national_trends()

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve national trends: {str(exc)}",
        )


@router.get("/top-districts", response_model=list[DistrictRanking])
async def top_districts(
    limit: int = Query(default=10, ge=1, le=25),
    season_id: str | None = None,
):
    """Get districts ranked by total paddy production."""

    try:
        return await dashboard_service.get_district_rankings(
            metric="productionMt",
            limit=limit,
            season_id=season_id,
        )

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve top districts: {str(exc)}",
        )


@router.get("/yield-ranking", response_model=list[DistrictRanking])
async def yield_ranking(
    limit: int = Query(default=10, ge=1, le=25),
    season_id: str | None = None,
):
    """Get districts ranked by average yield."""

    try:
        return await dashboard_service.get_district_rankings(
            metric="averageYieldKgPerHa",
            limit=limit,
            season_id=season_id,
        )

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve yield ranking: {str(exc)}",
        )
