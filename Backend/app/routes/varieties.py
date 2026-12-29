from fastapi import APIRouter, HTTPException

from app.schemas.varieties import Variety
from app.services import varieties_service

router = APIRouter(
    prefix="/varieties",
    tags=["Districts"],
)


@router.get("", response_model=list[Variety])
async def list_varieties(district_id: str | None = None):
    """Get paddy varieties, optionally filtered by a cultivation district."""

    try:
        return await varieties_service.get_varieties(district_id=district_id)

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve varieties: {str(exc)}",
        )


@router.get("/{variety_id}", response_model=Variety)
async def variety_detail(variety_id: str):
    """Get details for a single paddy variety."""

    try:
        variety = await varieties_service.get_variety(variety_id)

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve variety: {str(exc)}",
        )

    if variety is None:
        raise HTTPException(status_code=404, detail="Variety not found")

    return variety
