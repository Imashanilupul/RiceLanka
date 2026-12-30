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


def _season_type(binding: dict, season_id: str) -> str | None:
    season_type_uri = get_value(binding, "seasonType")

    if season_type_uri:
        season_type = local_name(season_type_uri)
        if season_type.endswith("Season"):
            season_type = season_type[: -len("Season")]
        if season_type:
            return season_type

    if season_id.startswith("Maha"):
        return "Maha"
    if season_id.startswith("Yala") or "_Yala" in season_id:
        return "Yala"

    return None


def _shape_national_statistic(binding: dict) -> dict:
    season_uri = get_value(binding, "season", "")
    season_id = local_name(season_uri)
    record_uri = get_value(binding, "record", "")
    source_uri = get_value(binding, "source")

    return {
        "record_id": local_name(record_uri),
        "record": get_value(binding, "recordLabel") or local_name(record_uri),
        "season_id": season_id,
        "season": get_value(binding, "seasonLabel") or season_id,
        "season_type": _season_type(binding, season_id),
        "cultivation_year": get_value(binding, "cultivationYear"),
        "production_mt": get_number(binding, "productionMt"),
        "average_yield_kg_per_ha": get_number(binding, "averageYieldKgPerHa"),
        "harvested_extent_ha": get_number(binding, "harvestedExtentHa"),
        "net_harvested_extent_ha": get_number(binding, "netHarvestedExtentHa"),
        "sown_extent_ha": get_number(binding, "sownExtentHa"),
        "source_id": local_name(source_uri) if source_uri else None,
        "source": get_value(binding, "sourceLabel")
        or (local_name(source_uri) if source_uri else None),
        "source_url": get_value(binding, "sourceUrl"),
    }


def _shape_district_statistic(binding: dict) -> dict:
    record_uri = get_value(binding, "record", "")
    district_uri = get_value(binding, "district", "")
    province_uri = get_value(binding, "province")
    season_uri = get_value(binding, "season", "")
    season_id = local_name(season_uri)
    irrigation_uri = get_value(binding, "dominantIrrigation")
    source_uri = get_value(binding, "source")

    return {
        "record_id": local_name(record_uri),
        "record": get_value(binding, "recordLabel") or local_name(record_uri),
        "district_id": local_name(district_uri),
        "district": get_value(binding, "districtLabel") or local_name(district_uri),
        "province_id": local_name(province_uri) if province_uri else None,
        "province": get_value(binding, "provinceLabel")
        or (local_name(province_uri) if province_uri else None),
        "season_id": season_id,
        "season": get_value(binding, "seasonLabel") or season_id,
        "season_type": _season_type(binding, season_id),
        "cultivation_year": get_value(binding, "cultivationYear"),
        "production_mt": get_number(binding, "productionMt"),
        "average_yield_kg_per_ha": get_number(binding, "averageYieldKgPerHa"),
        "average_yield_bu_per_acre": get_number(binding, "averageYieldBuPerAcre"),
        "harvested_extent_ha": get_number(binding, "harvestedExtentHa"),
        "harvested_extent_acres": get_int(binding, "harvestedExtentAcres"),
        "net_harvested_extent_ha": get_number(binding, "netHarvestedExtentHa"),
        "net_harvested_extent_acres": get_int(binding, "netHarvestedExtentAcres"),
        "sown_extent_ha": get_number(binding, "sownExtentHa"),
        "sown_extent_acres": get_int(binding, "sownExtentAcres"),
        "production_thousand_bushels": get_int(
            binding, "productionThousandBushels"
        ),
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


async def _query_national_statistics(
    season_id: str | None = None,
) -> list[dict]:
    filters = []

    if season_id:
        filters.append(
            f"?season = {safe_resource_uri(season_id, 'season identifier')}"
        )

    filter_clause = f"FILTER ({' && '.join(filters)})" if filters else ""

    query = PREFIXES + f"""
    SELECT
        ?record
        ?recordLabel
        ?season
        ?seasonLabel
        ?seasonType
        ?cultivationYear
        ?productionMt
        ?averageYieldKgPerHa
        ?harvestedExtentHa
        ?netHarvestedExtentHa
        ?sownExtentHa
        ?source
        ?sourceLabel
        ?sourceUrl
    WHERE {{
        ?record rdf:type :NationalSeasonRecord ;
                :inSeason ?season .

        OPTIONAL {{ ?record rdfs:label ?recordLabel . }}
        OPTIONAL {{ ?season rdfs:label ?seasonLabel . }}
        OPTIONAL {{ ?season :cultivationYear ?cultivationYear . }}
        OPTIONAL {{
            ?season rdf:type ?seasonType .
            FILTER (?seasonType IN (:MahaSeason, :YalaSeason))
        }}
        OPTIONAL {{ ?record :productionMt ?productionMt . }}
        OPTIONAL {{ ?record :averageYieldKgPerHa ?averageYieldKgPerHa . }}
        OPTIONAL {{ ?record :harvestedExtentHa ?harvestedExtentHa . }}
        OPTIONAL {{ ?record :netHarvestedExtentHa ?netHarvestedExtentHa . }}
        OPTIONAL {{ ?record :sownExtentHa ?sownExtentHa . }}
        OPTIONAL {{
            ?record :hasSource ?source .
            OPTIONAL {{ ?source rdfs:label ?sourceLabel . }}
            OPTIONAL {{ ?source :sourceURL ?sourceUrl . }}
        }}
        {filter_clause}
    }}
    """

    return await execute_select_query(query)


async def _query_district_statistics(
    district_id: str | None = None,
    season_id: str | None = None,
) -> list[dict]:
    filters = []

    if district_id:
        filters.append(
            f"?district = {safe_resource_uri(district_id, 'district identifier')}"
        )

    if season_id:
        filters.append(
            f"?season = {safe_resource_uri(season_id, 'season identifier')}"
        )

    filter_clause = f"FILTER ({' && '.join(filters)})" if filters else ""

    query = PREFIXES + f"""
    SELECT
        ?record
        ?recordLabel
        ?district
        ?districtLabel
        ?province
        ?provinceLabel
        ?season
        ?seasonLabel
        ?seasonType
        ?cultivationYear
        ?productionMt
        ?averageYieldKgPerHa
        ?averageYieldBuPerAcre
        ?harvestedExtentHa
        ?harvestedExtentAcres
        ?netHarvestedExtentHa
        ?netHarvestedExtentAcres
        ?sownExtentHa
        ?sownExtentAcres
        ?productionThousandBushels
        ?dominantIrrigation
        ?dominantIrrigationLabel
        ?source
        ?sourceLabel
        ?sourceUrl
    WHERE {{
        ?record rdf:type :DistrictSeasonRecord ;
                :forDistrict ?district ;
                :inSeason ?season .

        OPTIONAL {{ ?record rdfs:label ?recordLabel . }}
        OPTIONAL {{ ?district rdfs:label ?districtLabel . }}
        OPTIONAL {{
            ?district :locatedIn ?province .
            OPTIONAL {{ ?province rdfs:label ?provinceLabel . }}
        }}
        OPTIONAL {{ ?season rdfs:label ?seasonLabel . }}
        OPTIONAL {{ ?season :cultivationYear ?cultivationYear . }}
        OPTIONAL {{
            ?season rdf:type ?seasonType .
            FILTER (?seasonType IN (:MahaSeason, :YalaSeason))
        }}
        OPTIONAL {{ ?record :productionMt ?productionMt . }}
        OPTIONAL {{ ?record :averageYieldKgPerHa ?averageYieldKgPerHa . }}
        OPTIONAL {{ ?record :averageYieldBuPerAcre ?averageYieldBuPerAcre . }}
        OPTIONAL {{ ?record :harvestedExtentHa ?harvestedExtentHa . }}
        OPTIONAL {{ ?record :harvestedExtentAcres ?harvestedExtentAcres . }}
        OPTIONAL {{ ?record :netHarvestedExtentHa ?netHarvestedExtentHa . }}
        OPTIONAL {{ ?record :netHarvestedExtentAcres ?netHarvestedExtentAcres . }}
        OPTIONAL {{ ?record :sownExtentHa ?sownExtentHa . }}
        OPTIONAL {{ ?record :sownExtentAcres ?sownExtentAcres . }}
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


async def get_national_statistics(
    season_id: str | None = None,
) -> list[dict]:
    bindings = await _query_national_statistics(season_id=season_id)
    statistics = [_shape_national_statistic(binding) for binding in bindings]
    statistics.sort(
        key=lambda statistic: season_sort_key(statistic["season_id"]),
        reverse=True,
    )
    return statistics


async def get_national_statistic(season_id: str) -> dict | None:
    statistics = await get_national_statistics(season_id=season_id)
    return statistics[0] if statistics else None


async def get_district_statistics(
    district_id: str | None = None,
    season_id: str | None = None,
    limit: int | None = None,
    offset: int = 0,
) -> list[dict]:
    bindings = await _query_district_statistics(
        district_id=district_id,
        season_id=season_id,
    )
    statistics = [_shape_district_statistic(binding) for binding in bindings]
    statistics.sort(
        key=lambda statistic: (
            season_sort_key(statistic["season_id"]),
            statistic["production_mt"] or 0,
        ),
        reverse=True,
    )

    if offset:
        statistics = statistics[offset:]

    if limit is not None:
        statistics = statistics[:limit]

    return statistics
