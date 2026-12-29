from app.services.fuseki_service import execute_select_query
from app.services.ontology_utils import (
    PREFIXES,
    get_int,
    get_number,
    get_value,
    local_name,
    safe_resource_uri,
)


async def _query_varieties(
    variety_id: str | None = None,
    district_id: str | None = None,
) -> list[dict]:
    filters = []

    if variety_id:
        filters.append(f"?variety = {safe_resource_uri(variety_id, 'variety identifier')}")

    if district_id:
        filters.append(f"?district = {safe_resource_uri(district_id, 'district identifier')}")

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


async def get_varieties(district_id: str | None = None) -> list[dict]:
    bindings = await _query_varieties(district_id=district_id)
    return _shape_varieties(bindings)


async def get_variety(variety_id: str) -> dict | None:
    bindings = await _query_varieties(variety_id=variety_id)

    if not bindings:
        return None

    shapes = _shape_varieties(bindings)
    return shapes[0] if shapes else None
