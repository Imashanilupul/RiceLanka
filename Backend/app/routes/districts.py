from fastapi import APIRouter, HTTPException

from app.schemas.districts import DistrictDetail, DistrictSummary
from app.services import districts_service

router = APIRouter(
    prefix="/districts",
    tags=["Districts"],
)


@router.get("", response_model=list[DistrictSummary])
async def list_districts():
    """Get all districts with their latest season summary."""

    try:
        return await districts_service.get_districts()

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve districts: {str(exc)}",
        )


@router.get("/{district_id}", response_model=DistrictDetail)
async def district_detail(district_id: str):
    """Get a district with its records, irrigation data, and varieties."""

    try:
        district = await districts_service.get_district(district_id)

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve district: {str(exc)}",
        )

    if district is None:
        raise HTTPException(status_code=404, detail="District not found")

    return district
