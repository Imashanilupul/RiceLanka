from app.services.fuseki_service import execute_select_query
from app.services.ontology_utils import (
    PREFIXES,
    get_int,
    get_number,
    get_value,
    local_name,
    safe_resource_uri,
)

MAX_COMPARISON_VARIETIES = 10


def _escape_literal(value: str) -> str:
    """Escape a user supplied string for use in a SPARQL string literal."""
    return value.replace("\\", "\\\\").replace('"', '\\"')


async def _query_varieties(
    variety_id: str | None = None,
    variety_ids: list[str] | None = None,
    district_id: str | None = None,
    grain_shape_id: str | None = None,
    pericarp_colour_id: str | None = None,
    min_maturity_days: int | None = None,
    max_maturity_days: int | None = None,
    min_yield_t_per_ha: float | None = None,
    max_yield_t_per_ha: float | None = None,
    recommended_for: str | None = None,
    search: str | None = None,
) -> list[dict]:
    filters = []

    if variety_id:
        filters.append(f"?variety = {safe_resource_uri(variety_id, 'variety identifier')}")

    if variety_ids:
        uris = ", ".join(
            safe_resource_uri(variety, "variety identifier")
            for variety in variety_ids
        )
        filters.append(f"?variety IN ({uris})")

    if district_id:
        filters.append(f"?district = {safe_resource_uri(district_id, 'district identifier')}")

    if grain_shape_id:
        filters.append(
            "?grainShape = "
            f"{safe_resource_uri(grain_shape_id, 'grain shape identifier')}"
        )

    if pericarp_colour_id:
        filters.append(
            "?pericarpColour = "
            f"{safe_resource_uri(pericarp_colour_id, 'pericarp colour identifier')}"
        )

    if min_maturity_days is not None:
        filters.append(f"?maturityDays >= {int(min_maturity_days)}")

    if max_maturity_days is not None:
        filters.append(f"?maturityDays <= {int(max_maturity_days)}")

    if min_yield_t_per_ha is not None:
        filters.append(f"?reportedYieldTPerHa >= {float(min_yield_t_per_ha)}")

    if max_yield_t_per_ha is not None:
        filters.append(f"?reportedYieldTPerHa <= {float(max_yield_t_per_ha)}")

    if recommended_for:
        escaped = _escape_literal(recommended_for)
        filters.append(
            f'CONTAINS(LCASE(STR(?recommendedFor)), LCASE("{escaped}"))'
        )

    if search:
        escaped = _escape_literal(search)
        filters.append(f'CONTAINS(LCASE(STR(?varietyLabel)), LCASE("{escaped}"))')

    filter_clause = f"FILTER ({' && '.join(filters)})" if filters else ""

    query = PREFIXES + f"""
    SELECT
        ?variety
        ?varietyLabel
        ?grainShape
        ?grainShapeLabel
        ?pericarpColour
        ?pericarpColourLabel
        ?maturityDays
        ?releaseYear
        ?reportedYieldTPerHa
        ?recommendedFor
        ?district
        ?districtLabel
        ?source
        ?sourceLabel
        ?sourceUrl
    WHERE {{
        ?variety rdf:type :PaddyVariety .

        OPTIONAL {{ ?variety rdfs:label ?varietyLabel . }}
        OPTIONAL {{
            ?variety :hasGrainShape ?grainShape .
            OPTIONAL {{ ?grainShape rdfs:label ?grainShapeLabel . }}
        }}
        OPTIONAL {{
            ?variety :hasPericarpColour ?pericarpColour .
            OPTIONAL {{ ?pericarpColour rdfs:label ?pericarpColourLabel . }}
        }}
        OPTIONAL {{ ?variety :maturityDays ?maturityDays . }}
        OPTIONAL {{ ?variety :releaseYear ?releaseYear . }}
        OPTIONAL {{ ?variety :reportedYieldTPerHa ?reportedYieldTPerHa . }}
        OPTIONAL {{ ?variety :recommendedFor ?recommendedFor . }}
        OPTIONAL {{
            ?variety :widelyCultivatedIn ?district .
            OPTIONAL {{ ?district rdfs:label ?districtLabel . }}
        }}
        OPTIONAL {{
            ?variety :hasSource ?source .
            OPTIONAL {{ ?source rdfs:label ?sourceLabel . }}
            OPTIONAL {{ ?source :sourceURL ?sourceUrl . }}
        }}
        {filter_clause}
    }}
    ORDER BY ?varietyLabel
    """

    return await execute_select_query(query)


def _shape_varieties(bindings: list[dict]) -> list[dict]:
    grouped: dict[str, dict] = {}

    for binding in bindings:
        variety_uri = get_value(binding, "variety", "")
        item = grouped.setdefault(
            variety_uri,
            {
                "variety_id": local_name(variety_uri),
                "variety": get_value(binding, "varietyLabel") or local_name(variety_uri),
                "grain_shape_id": None,
                "grain_shape": None,
                "pericarp_colour_id": None,
                "pericarp_colour": None,
                "maturity_days": get_int(binding, "maturityDays"),
                "release_year": get_int(binding, "releaseYear"),
                "reported_yield_t_per_ha": get_number(binding, "reportedYieldTPerHa"),
                "recommended_for": get_value(binding, "recommendedFor"),
                "_districts": {},
                "_sources": {},
            },
        )

        grain_shape_uri = get_value(binding, "grainShape")
        if grain_shape_uri and item["grain_shape_id"] is None:
            item["grain_shape_id"] = local_name(grain_shape_uri)
            item["grain_shape"] = (
                get_value(binding, "grainShapeLabel") or local_name(grain_shape_uri)
            )

        pericarp_uri = get_value(binding, "pericarpColour")
        if pericarp_uri and item["pericarp_colour_id"] is None:
            item["pericarp_colour_id"] = local_name(pericarp_uri)
            item["pericarp_colour"] = (
                get_value(binding, "pericarpColourLabel") or local_name(pericarp_uri)
            )

        district_uri = get_value(binding, "district")
        if district_uri:
            item["_districts"][district_uri] = (
                get_value(binding, "districtLabel") or local_name(district_uri)
            )

        source_uri = get_value(binding, "source")
        if source_uri:
            item["_sources"][source_uri] = (
                get_value(binding, "sourceLabel") or local_name(source_uri),
                get_value(binding, "sourceUrl"),
            )

    results = []

    for item in grouped.values():
        districts = sorted(item.pop("_districts").items(), key=lambda entry: entry[1])
        sources = sorted(item.pop("_sources").values(), key=lambda entry: entry[0])

        item["widely_cultivated_in"] = [district for _, district in districts]
        item["widely_cultivated_in_ids"] = [
            local_name(uri) for uri, _ in districts
        ]
        item["sources"] = [source for source, _ in sources]
        item["source_urls"] = [url for _, url in sources if url]

        results.append(item)

    results.sort(key=lambda item: item["variety"])
    return results


async def get_varieties(
    district_id: str | None = None,
    grain_shape_id: str | None = None,
    pericarp_colour_id: str | None = None,
    min_maturity_days: int | None = None,
    max_maturity_days: int | None = None,
    min_yield_t_per_ha: float | None = None,
    max_yield_t_per_ha: float | None = None,
    recommended_for: str | None = None,
    search: str | None = None,
) -> list[dict]:
    bindings = await _query_varieties(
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
    return _shape_varieties(bindings)


async def get_variety(variety_id: str) -> dict | None:
    bindings = await _query_varieties(variety_id=variety_id)

    if not bindings:
        return None

    shapes = _shape_varieties(bindings)
    return shapes[0] if shapes else None


def _numeric_range(varieties: list[dict], field: str) -> dict:
    values = [
        variety[field]
        for variety in varieties
        if variety.get(field) is not None
    ]

    if not values:
        return {"min": None, "max": None}

    return {"min": min(values), "max": max(values)}


async def get_variety_filters() -> dict:
    varieties = await get_varieties()

    districts: dict[str, str] = {}
    grain_shapes: dict[str, str] = {}
    pericarp_colours: dict[str, str] = {}
    recommended_for: set[str] = set()

    for variety in varieties:
        if variety["grain_shape_id"]:
            grain_shapes.setdefault(
                variety["grain_shape_id"],
                variety["grain_shape"] or variety["grain_shape_id"],
            )

        if variety["pericarp_colour_id"]:
            pericarp_colours.setdefault(
                variety["pericarp_colour_id"],
                variety["pericarp_colour"] or variety["pericarp_colour_id"],
            )

        for district_id, district in zip(
            variety["widely_cultivated_in_ids"],
            variety["widely_cultivated_in"],
        ):
            districts.setdefault(district_id, district)

        if variety.get("recommended_for"):
            recommended_for.add(variety["recommended_for"])

    def _options(values: dict[str, str]) -> list[dict]:
        return [
            {"id": option_id, "name": name}
            for option_id, name in sorted(values.items(), key=lambda entry: entry[1])
        ]

    return {
        "districts": _options(districts),
        "grain_shapes": _options(grain_shapes),
        "pericarp_colours": _options(pericarp_colours),
        "recommended_for": sorted(recommended_for),
        "maturity_days": _numeric_range(varieties, "maturity_days"),
        "release_years": _numeric_range(varieties, "release_year"),
        "reported_yield_t_per_ha": _numeric_range(
            varieties, "reported_yield_t_per_ha"
        ),
    }


async def compare_varieties(variety_ids: list[str]) -> list[dict]:
    cleaned_ids: list[str] = []
    seen: set[str] = set()

    for variety_id in variety_ids:
        cleaned = variety_id.strip()
        if not cleaned or cleaned in seen:
            continue

        safe_resource_uri(cleaned, "variety identifier")
        seen.add(cleaned)
        cleaned_ids.append(cleaned)

    if not cleaned_ids:
        raise ValueError("At least one variety identifier is required")

    if len(cleaned_ids) > MAX_COMPARISON_VARIETIES:
        raise ValueError(
            f"At most {MAX_COMPARISON_VARIETIES} varieties can be compared"
        )

    bindings = await _query_varieties(variety_ids=cleaned_ids)
    varieties = _shape_varieties(bindings)
    by_id = {variety["variety_id"]: variety for variety in varieties}

    return [
        by_id[variety_id]
        for variety_id in cleaned_ids
        if variety_id in by_id
    ]
