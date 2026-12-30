from fastapi import APIRouter, HTTPException, Query

from app.schemas.irrigation import (
    IrrigationRecord,
    IrrigationType,
    IrrigationTypeComparison,
)
from app.services import irrigation_service

router = APIRouter(
    prefix="/irrigation",
    tags=["Irrigation"],
)


@router.get("", response_model=list[IrrigationRecord])
async def list_irrigation_records(
    district_id: str | None = None,
    season_id: str | None = None,
    irrigation_system_id: str | None = None,
    limit: int = Query(default=100, ge=1, le=300),
    offset: int = Query(default=0, ge=0),
):
    """Get irrigation system statistics for districts and seasons."""

    try:
        return await irrigation_service.get_irrigation_records(
            district_id=district_id,
            season_id=season_id,
            irrigation_system_id=irrigation_system_id,
            limit=limit,
            offset=offset,
        )

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve irrigation records: {str(exc)}",
        )


@router.get("/types", response_model=list[IrrigationType])
async def list_irrigation_types(
    district_id: str | None = None,
    season_id: str | None = None,
):
    """Get irrigation system types with aggregated statistics."""

    try:
        return await irrigation_service.get_irrigation_types(
            district_id=district_id,
            season_id=season_id,
        )

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve irrigation types: {str(exc)}",
        )


@router.get("/compare", response_model=list[IrrigationTypeComparison])
@router.get(
    "/comparison",
    response_model=list[IrrigationTypeComparison],
    include_in_schema=False,
)
async def compare_irrigation_types(
    irrigation_system_ids: list[str] | None = Query(default=None),
    ids: list[str] | None = Query(default=None),
    district_id: str | None = None,
    season_id: str | None = None,
):
    """Compare irrigation system types by their identifiers."""

    raw_ids = (irrigation_system_ids or []) + (ids or [])
    parsed_ids = [
        identifier.strip()
        for value in raw_ids
        for identifier in value.split(",")
        if identifier.strip()
    ]

    try:
        comparisons = await irrigation_service.compare_irrigation_types(
            irrigation_system_ids=parsed_ids,
            district_id=district_id,
            season_id=season_id,
        )

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not compare irrigation types: {str(exc)}",
        )

    if not comparisons:
        raise HTTPException(
            status_code=404,
            detail="Irrigation system types not found",
        )

    return comparisons


@router.get("/{record_id}", response_model=IrrigationRecord)
async def irrigation_record_detail(record_id: str):
    """Get a single irrigation record."""

    try:
        record = await irrigation_service.get_irrigation_record(record_id)

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve irrigation record: {str(exc)}",
        )

    if record is None:
        raise HTTPException(status_code=404, detail="Irrigation record not found")

    return record
