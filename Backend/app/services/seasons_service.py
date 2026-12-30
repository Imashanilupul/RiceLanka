from app.services import statistics_service
from app.services.fuseki_service import execute_select_query
from app.services.ontology_utils import (
    PREFIXES,
    get_number,
    get_value,
    local_name,
    safe_resource_uri,
    season_sort_key,
)


def _season_type(season_type_uri: str | None, season_id: str) -> str | None:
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


async def _query_seasons(season_id: str | None = None) -> list[dict]:
    filter_clause = ""

    if season_id:
        filter_clause = (
            "FILTER (?season = "
            f"{safe_resource_uri(season_id, 'season identifier')})"
        )

    query = PREFIXES + f"""
    SELECT
        ?season
        ?seasonLabel
        ?seasonType
        ?cultivationYear
        ?nationalRecord
        ?productionMt
        ?averageYieldKgPerHa
        ?harvestedExtentHa
        ?sownExtentHa
        ?districtRecord
        ?district
    WHERE {{
        ?season rdf:type ?seasonType .
        VALUES ?seasonType {{ :MahaSeason :YalaSeason }}

        OPTIONAL {{ ?season rdfs:label ?seasonLabel . }}
        OPTIONAL {{ ?season :cultivationYear ?cultivationYear . }}
        OPTIONAL {{
            ?nationalRecord rdf:type :NationalSeasonRecord ;
                            :inSeason ?season .
            OPTIONAL {{ ?nationalRecord :productionMt ?productionMt . }}
            OPTIONAL {{
                ?nationalRecord :averageYieldKgPerHa ?averageYieldKgPerHa .
            }}
            OPTIONAL {{
                ?nationalRecord :harvestedExtentHa ?harvestedExtentHa .
            }}
            OPTIONAL {{ ?nationalRecord :sownExtentHa ?sownExtentHa . }}
        }}
        OPTIONAL {{
            ?districtRecord rdf:type :DistrictSeasonRecord ;
                            :inSeason ?season ;
                            :forDistrict ?district .
        }}
        {filter_clause}
    }}
    """

    return await execute_select_query(query)


def _shape_seasons(bindings: list[dict]) -> list[dict]:
    grouped: dict[str, dict] = {}

    for binding in bindings:
        season_uri = get_value(binding, "season")
        if not season_uri:
            continue

        season_id = local_name(season_uri)
        entry = grouped.setdefault(
            season_uri,
            {
                "season_id": season_id,
                "season": get_value(binding, "seasonLabel") or season_id,
                "season_type": _season_type(
                    get_value(binding, "seasonType"), season_id
                ),
                "cultivation_year": get_value(binding, "cultivationYear"),
                "national_record_count": 0,
                "district_record_count": 0,
                "district_count": 0,
                "production_mt": None,
                "average_yield_kg_per_ha": None,
                "harvested_extent_ha": None,
                "sown_extent_ha": None,
                "_national_records": set(),
                "_district_records": set(),
                "_districts": set(),
            },
        )

        national_record = get_value(binding, "nationalRecord")
        if national_record and national_record not in entry["_national_records"]:
            entry["_national_records"].add(national_record)
            entry["production_mt"] = get_number(binding, "productionMt")
            entry["average_yield_kg_per_ha"] = get_number(
                binding, "averageYieldKgPerHa"
            )
            entry["harvested_extent_ha"] = get_number(
                binding, "harvestedExtentHa"
            )
            entry["sown_extent_ha"] = get_number(binding, "sownExtentHa")

        district_record = get_value(binding, "districtRecord")
        if district_record:
            entry["_district_records"].add(district_record)

        district = get_value(binding, "district")
        if district:
            entry["_districts"].add(district)

    seasons = []

    for entry in grouped.values():
        entry["national_record_count"] = len(entry["_national_records"])
        entry["district_record_count"] = len(entry["_district_records"])
        entry["district_count"] = len(entry["_districts"])
        for key in ("_national_records", "_district_records", "_districts"):
            entry.pop(key)
        seasons.append(entry)

    seasons.sort(
        key=lambda season: season_sort_key(season["season_id"]),
        reverse=True,
    )
    return seasons


async def get_seasons() -> list[dict]:
    bindings = await _query_seasons()
    return _shape_seasons(bindings)


async def get_season(season_id: str) -> dict | None:
    bindings = await _query_seasons(season_id=season_id)

    if not bindings:
        return None

    seasons = _shape_seasons(bindings)
    if not seasons:
        return None

    season = seasons[0]
    season["national_statistics"] = (
        await statistics_service.get_national_statistic(season_id)
    )
    season["district_statistics"] = (
        await statistics_service.get_district_statistics(season_id=season_id)
    )
    return season
