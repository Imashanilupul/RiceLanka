from fastapi import APIRouter, HTTPException

from app.schemas.seasons import SeasonDetail, SeasonSummary
from app.services import seasons_service

router = APIRouter(
    prefix="/seasons",
    tags=["Statistics"],
)


@router.get("", response_model=list[SeasonSummary])
async def list_seasons():
    """Get cultivation seasons with national and district coverage."""

    try:
        return await seasons_service.get_seasons()

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve seasons: {str(exc)}",
        )


@router.get("/{season_id}", response_model=SeasonDetail)
async def season_detail(season_id: str):
    """Get a cultivation season with national and district statistics."""

    try:
        season = await seasons_service.get_season(season_id)

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve season: {str(exc)}",
        )

    if season is None:
        raise HTTPException(status_code=404, detail="Season not found")

    return season
