from fastapi import APIRouter, HTTPException, Query

from app.schemas.records import DistrictRecord, DistrictRecordDetail
from app.services import records_service

router = APIRouter(
    prefix="/records",
    tags=["Districts"],
)


@router.get("", response_model=list[DistrictRecord])
async def list_records(
    district_id: str | None = None,
    season_id: str | None = None,
    limit: int = Query(default=100, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
):
    """Get district paddy statistics records."""

    try:
        return await records_service.get_records(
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
            detail=f"Could not retrieve records: {str(exc)}",
        )


@router.get("/{record_id}", response_model=DistrictRecordDetail)
async def record_detail(record_id: str):
    """Get a district record and its irrigation breakdown."""

    try:
        record = await records_service.get_record(record_id)

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve record: {str(exc)}",
        )

    if record is None:
        raise HTTPException(status_code=404, detail="Record not found")

    return record
