from app.services import irrigation_service
from app.services.fuseki_service import execute_select_query
from app.services.ontology_utils import (
    PREFIXES,
    get_int,
    get_number,
    get_value,
    local_name,
    safe_resource_uri,
    season_sort_key,
)


def _shape_record(binding: dict) -> dict:
    record_uri = get_value(binding, "record", "")
    district_uri = get_value(binding, "district", "")
    season_uri = get_value(binding, "season", "")
    irrigation_uri = get_value(binding, "dominantIrrigation")
    source_uri = get_value(binding, "source")

    return {
        "record_id": local_name(record_uri),
        "record": get_value(binding, "recordLabel") or local_name(record_uri),
        "district_id": local_name(district_uri),
        "district": get_value(binding, "districtLabel") or local_name(district_uri),
        "season_id": local_name(season_uri),
        "season": get_value(binding, "seasonLabel") or local_name(season_uri),
        "production_mt": get_number(binding, "productionMt"),
        "average_yield_kg_per_ha": get_number(binding, "averageYieldKgPerHa"),
        "harvested_extent_ha": get_number(binding, "harvestedExtentHa"),
        "sown_extent_ha": get_number(binding, "sownExtentHa"),
        "net_harvested_extent_ha": get_number(binding, "netHarvestedExtentHa"),
        "average_yield_bu_per_acre": get_number(binding, "averageYieldBuPerAcre"),
        "production_thousand_bushels": get_int(binding, "productionThousandBushels"),
        "dominant_irrigation_id": (
            local_name(irrigation_uri) if irrigation_uri else None
        ),
        "dominant_irrigation": (
            get_value(binding, "dominantIrrigationLabel")
            or (local_name(irrigation_uri) if irrigation_uri else None)
        ),
        "source_id": local_name(source_uri) if source_uri else None,
        "source": get_value(binding, "sourceLabel")
        or (local_name(source_uri) if source_uri else None),
        "source_url": get_value(binding, "sourceUrl"),
    }


async def _query_records(
    district_id: str | None = None,
    season_id: str | None = None,
    record_id: str | None = None,
) -> list[dict]:
    filters = []

    if record_id:
        filters.append(f"?record = {safe_resource_uri(record_id, 'record identifier')}")

    if district_id:
        filters.append(f"?district = {safe_resource_uri(district_id, 'district identifier')}")

    if season_id:
        filters.append(f"?season = {safe_resource_uri(season_id, 'season identifier')}")

    filter_clause = f"FILTER ({' && '.join(filters)})" if filters else ""

    query = PREFIXES + f"""
    SELECT
        ?record
        ?recordLabel
        ?district
        ?districtLabel
        ?season
        ?seasonLabel
        ?productionMt
        ?averageYieldKgPerHa
        ?harvestedExtentHa
        ?sownExtentHa
        ?netHarvestedExtentHa
        ?averageYieldBuPerAcre
        ?productionThousandBushels
        ?dominantIrrigation
        ?dominantIrrigationLabel
        ?source
        ?sourceLabel
        ?sourceUrl
    WHERE {{
        ?record rdf:type :DistrictSeasonRecord ;
                :forDistrict ?district ;
                :inSeason ?season ;
                :productionMt ?productionMt .

        OPTIONAL {{ ?record rdfs:label ?recordLabel . }}
        OPTIONAL {{ ?district rdfs:label ?districtLabel . }}
        OPTIONAL {{ ?season rdfs:label ?seasonLabel . }}
        OPTIONAL {{ ?record :averageYieldKgPerHa ?averageYieldKgPerHa . }}
        OPTIONAL {{ ?record :harvestedExtentHa ?harvestedExtentHa . }}
        OPTIONAL {{ ?record :sownExtentHa ?sownExtentHa . }}
        OPTIONAL {{ ?record :netHarvestedExtentHa ?netHarvestedExtentHa . }}
        OPTIONAL {{ ?record :averageYieldBuPerAcre ?averageYieldBuPerAcre . }}
        OPTIONAL {{
            ?record :productionThousandBushels ?productionThousandBushels .
        }}
        OPTIONAL {{
            ?record :hasDominantIrrigation ?dominantIrrigation .
            OPTIONAL {{
                ?dominantIrrigation rdfs:label ?dominantIrrigationLabel .
            }}
        }}
        OPTIONAL {{
            ?record :hasSource ?source .
            OPTIONAL {{ ?source rdfs:label ?sourceLabel . }}
            OPTIONAL {{ ?source :sourceURL ?sourceUrl . }}
        }}
        {filter_clause}
    }}
    """

    return await execute_select_query(query)


async def get_records(
    district_id: str | None = None,
    season_id: str | None = None,
    limit: int | None = None,
    offset: int = 0,
) -> list[dict]:
    bindings = await _query_records(
        district_id=district_id,
        season_id=season_id,
    )

    bindings.sort(
        key=lambda binding: (
            season_sort_key(get_value(binding, "season", "")),
            get_number(binding, "productionMt") or 0,
        ),
        reverse=True,
    )

    if offset:
        bindings = bindings[offset:]

    if limit is not None:
        bindings = bindings[:limit]

    return [_shape_record(binding) for binding in bindings]


async def get_record(record_id: str) -> dict | None:
    bindings = await _query_records(record_id=record_id)

    if not bindings:
        return None

    record = _shape_record(bindings[0])
    record["irrigation_records"] = await irrigation_service.get_irrigation_records(
        district_record_id=record_id,
    )
    return record
