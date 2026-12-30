from fastapi import APIRouter, HTTPException, Query

from app.schemas.statistics import (
    DistrictStatistic,
    NationalStatistic,
    StatisticsOverview,
)
from app.services import statistics_service

router = APIRouter(
    prefix="/statistics",
    tags=["Statistics"],
)


@router.get("", response_model=StatisticsOverview)
async def statistics_overview(
    season_id: str | None = None,
    limit: int = Query(default=100, ge=1, le=300),
    offset: int = Query(default=0, ge=0),
):
    """Get national and district paddy statistics."""

    try:
        national = await statistics_service.get_national_statistics(
            season_id=season_id
        )
        districts = await statistics_service.get_district_statistics(
            season_id=season_id,
            limit=limit,
            offset=offset,
        )

        return {
            "national": national,
            "districts": districts,
        }

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve statistics: {str(exc)}",
        )


@router.get("/national", response_model=list[NationalStatistic])
async def national_statistics(season_id: str | None = None):
    """Get national paddy statistics by season, newest first."""

    try:
        return await statistics_service.get_national_statistics(
            season_id=season_id
        )

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve national statistics: {str(exc)}",
        )


@router.get("/national/{season_id}", response_model=NationalStatistic)
async def national_statistics_detail(season_id: str):
    """Get national paddy statistics for a single season."""

    try:
        statistic = await statistics_service.get_national_statistic(
            season_id=season_id
        )

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve national statistics: {str(exc)}",
        )

    if statistic is None:
        raise HTTPException(
            status_code=404,
            detail="National statistics not found for season",
        )

    return statistic


@router.get("/districts", response_model=list[DistrictStatistic])
@router.get(
    "/district",
    response_model=list[DistrictStatistic],
    include_in_schema=False,
)
async def district_statistics(
    district_id: str | None = None,
    season_id: str | None = None,
    limit: int = Query(default=100, ge=1, le=300),
    offset: int = Query(default=0, ge=0),
):
    """Get district paddy statistics, filtered by district and/or season."""

    try:
        return await statistics_service.get_district_statistics(
            district_id=district_id,
            season_id=season_id,
            limit=limit,
            offset=offset,
        )

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve district statistics: {str(exc)}",
        )
