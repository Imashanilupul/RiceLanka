from fastapi import APIRouter, HTTPException, Query

from app.schemas.semantic_search import (
    OntologySchema,
    SemanticDiscovery,
    SemanticSearchResponse,
    SemanticSearchSuggestion,
)
from app.services import semantic_search_service

router = APIRouter(
    prefix="/semantic-search",
    tags=["semantic-search"],
)


@router.get("", response_model=SemanticSearchResponse)
async def semantic_search(
    q: str | None = None,
    query: str | None = None,
    entity_type: str | None = None,
    limit: int = Query(default=20, ge=1, le=100),
):
    """Search ontology entities using labels, identifiers and descriptions."""

    search_term = (q or query or "").strip()

    try:
        return await semantic_search_service.search_entities(
            query_text=search_term,
            entity_type=entity_type,
            limit=limit,
        )

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not perform semantic search: {str(exc)}",
        )


@router.get("/suggestions", response_model=list[SemanticSearchSuggestion])
async def semantic_search_suggestions(
    q: str | None = None,
    query: str | None = None,
    entity_type: str | None = None,
    limit: int = Query(default=10, ge=1, le=25),
):
    """Get ontology entity suggestions for a search term."""

    search_term = (q or query or "").strip()

    try:
        return await semantic_search_service.get_suggestions(
            query_text=search_term,
            entity_type=entity_type,
            limit=limit,
        )

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve search suggestions: {str(exc)}",
        )


@router.get("/schema", response_model=OntologySchema)
async def semantic_search_schema(
    search: str | None = None,
    q: str | None = None,
):
    """Get ontology classes and properties, optionally filtered by search."""

    search_term = (search or q or "").strip()

    try:
        return await semantic_search_service.get_ontology_schema(
            search=search_term or None
        )

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve ontology schema: {str(exc)}",
        )


@router.get("/discover/{entity_id}", response_model=SemanticDiscovery)
async def semantic_discovery(entity_id: str):
    """Discover ontology types, properties and relationships for an entity."""

    try:
        discovery = await semantic_search_service.discover_entity(entity_id)

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not discover entity: {str(exc)}",
        )

    if discovery is None:
        raise HTTPException(status_code=404, detail="Entity not found")

    return discovery
