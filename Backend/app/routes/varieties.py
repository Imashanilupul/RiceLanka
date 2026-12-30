from fastapi import APIRouter, HTTPException, Query

from app.schemas.varieties import Variety, VarietyFilters
from app.services import varieties_service

router = APIRouter(
    prefix="/varieties",
    tags=["Varieties"],
)


@router.get("", response_model=list[Variety])
async def list_varieties(
    district_id: str | None = None,
    grain_shape_id: str | None = None,
    pericarp_colour_id: str | None = None,
    min_maturity_days: int | None = Query(default=None, ge=0),
    max_maturity_days: int | None = Query(default=None, ge=0),
    min_yield_t_per_ha: float | None = Query(default=None, ge=0),
    max_yield_t_per_ha: float | None = Query(default=None, ge=0),
    recommended_for: str | None = None,
    search: str | None = None,
):
    """Get paddy varieties, optionally filtered by district and traits."""

    try:
        return await varieties_service.get_varieties(
            district_id=district_id,
            grain_shape_id=grain_shape_id,
            pericarp_colour_id=pericarp_colour_id,
            min_maturity_days=min_maturity_days,
            max_maturity_days=max_maturity_days,
            min_yield_t_per_ha=min_yield_t_per_ha,
            max_yield_t_per_ha=max_yield_t_per_ha,
            recommended_for=recommended_for,
            search=search,
        )

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve varieties: {str(exc)}",
        )


@router.get("/filters", response_model=VarietyFilters)
async def variety_filters():
    """Get the available paddy variety filter options and value ranges."""

    try:
        return await varieties_service.get_variety_filters()

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve variety filters: {str(exc)}",
        )


@router.get("/compare", response_model=list[Variety])
@router.get("/comparison", response_model=list[Variety], include_in_schema=False)
async def compare_varieties(
    variety_ids: list[str] | None = Query(default=None),
    ids: list[str] | None = Query(default=None),
):
    """Compare multiple paddy varieties by their identifiers."""

    raw_ids = (variety_ids or []) + (ids or [])
    parsed_ids = [
        identifier.strip()
        for value in raw_ids
        for identifier in value.split(",")
        if identifier.strip()
    ]

    if not parsed_ids:
        raise HTTPException(
            status_code=400,
            detail="Provide at least one variety identifier using variety_ids",
        )

    try:
        varieties = await varieties_service.compare_varieties(parsed_ids)

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not compare varieties: {str(exc)}",
        )

    if not varieties:
        raise HTTPException(status_code=404, detail="Varieties not found")

    return varieties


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
