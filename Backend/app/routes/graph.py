from fastapi import APIRouter, HTTPException, Query

from app.schemas.graph import (
    GraphClass,
    GraphIndividual,
    GraphOverview,
    GraphProperty,
    GraphRelation,
    GraphVisualization,
)
from app.services import graph_service

router = APIRouter(
    prefix="/graph",
    tags=["kowledge-graph"],
)


@router.get("", response_model=GraphOverview)
async def graph_overview():
    """Get summary counts for the paddy cultivation knowledge graph."""

    try:
        return await graph_service.get_overview()

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve graph overview: {str(exc)}",
        )


@router.get("/classes", response_model=list[GraphClass])
async def graph_classes(search: str | None = None):
    """Get ontology classes with parent, instance, and property counts."""

    try:
        return await graph_service.get_classes(search=search)

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve graph classes: {str(exc)}",
        )


@router.get("/properties", response_model=list[GraphProperty])
async def graph_properties(
    search: str | None = None,
    property_type: str | None = None,
):
    """Get ontology properties with domains, ranges, and usage counts."""

    try:
        return await graph_service.get_properties(
            search=search,
            property_type=property_type,
        )

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve graph properties: {str(exc)}",
        )


@router.get("/individuals", response_model=list[GraphIndividual])
async def graph_individuals(
    type_id: str | None = None,
    class_id: str | None = None,
    search: str | None = None,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
):
    """Get ontology individuals, optionally filtered by class or search."""

    selected_class = class_id or type_id

    try:
        return await graph_service.get_individuals(
            type_id=selected_class,
            search=search,
            limit=limit,
            offset=offset,
        )

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve graph individuals: {str(exc)}",
        )


@router.get("/relations", response_model=list[GraphRelation])
async def graph_relations(
    property_id: str | None = None,
    source_id: str | None = None,
    target_id: str | None = None,
    search: str | None = None,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
):
    """Get object-property relations between knowledge graph individuals."""

    try:
        return await graph_service.get_relations(
            property_id=property_id,
            source_id=source_id,
            target_id=target_id,
            search=search,
            limit=limit,
            offset=offset,
        )

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve graph relations: {str(exc)}",
        )


@router.get("/visualization", response_model=GraphVisualization)
async def graph_visualization(
    mode: str = "full",
    class_id: str | None = None,
    type_id: str | None = None,
    property_id: str | None = None,
    search: str | None = None,
    limit: int = Query(default=200, ge=1, le=500),
):
    """Get nodes and edges for knowledge graph visualization."""

    selected_class = class_id or type_id

    try:
        return await graph_service.get_visualization(
            mode=mode,
            class_id=selected_class,
            property_id=property_id,
            search=search,
            limit=limit,
        )

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve graph visualization: {str(exc)}",
        )
