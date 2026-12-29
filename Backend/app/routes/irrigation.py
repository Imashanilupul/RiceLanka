from fastapi import APIRouter, HTTPException, Query

from app.schemas.irrigation import IrrigationRecord
from app.services import irrigation_service

router = APIRouter(
    prefix="/irrigation",
    tags=["Districts"],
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
