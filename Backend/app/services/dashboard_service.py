from app.services.fuseki_service import execute_select_query
from app.services.ontology_utils import (
    PREFIXES,
    get_number,
    get_value,
    latest_season,
    safe_resource_uri,
    season_sort_key,
)


def safe_season_uri(season_id: str) -> str:
    """Prevent arbitrary SPARQL injection through season identifiers."""
    return safe_resource_uri(season_id, "season identifier")


async def get_national_records() -> list[dict]:
    query = PREFIXES + """
    SELECT
        ?record
        ?recordLabel
        ?season
        ?seasonLabel
        ?productionMt
        ?averageYieldKgPerHa
        ?harvestedExtentHa
        ?sownExtentHa
    WHERE {
        ?record rdf:type :NationalSeasonRecord ;
                :inSeason ?season ;
                :productionMt ?productionMt .

        OPTIONAL { ?record rdfs:label ?recordLabel . }
        OPTIONAL { ?season rdfs:label ?seasonLabel . }
        OPTIONAL { ?record :averageYieldKgPerHa ?averageYieldKgPerHa . }
        OPTIONAL { ?record :harvestedExtentHa ?harvestedExtentHa . }
        OPTIONAL { ?record :sownExtentHa ?sownExtentHa . }
    }
    """

    return await execute_select_query(query)


async def get_summary() -> dict:
    records = await get_national_records()
    record = latest_season(records)

    if record is None:
        return {
            "season": "No data available",
            "production_mt": None,
            "average_yield_kg_per_ha": None,
            "harvested_extent_ha": None,
            "sown_extent_ha": None,
        }

    season = (
        get_value(record, "seasonLabel")
        or get_value(record, "recordLabel")
        or get_value(record, "season", "").rsplit("#", 1)[-1]
    )

    return {
        "season": season,
        "production_mt": get_number(record, "productionMt"),
        "average_yield_kg_per_ha": get_number(record, "averageYieldKgPerHa"),
        "harvested_extent_ha": get_number(record, "harvestedExtentHa"),
        "sown_extent_ha": get_number(record, "sownExtentHa"),
    }


async def get_national_trends() -> list[dict]:
    records = await get_national_records()

    records.sort(key=lambda record: season_sort_key(get_value(record, "season", "")))

    return [
        {
            "season": (
                get_value(record, "seasonLabel")
                or get_value(record, "recordLabel")
                or get_value(record, "season", "").rsplit("#", 1)[-1]
            ),
            "production_mt": get_number(record, "productionMt"),
            "average_yield_kg_per_ha": get_number(record, "averageYieldKgPerHa"),
            "harvested_extent_ha": get_number(record, "harvestedExtentHa"),
        }
        for record in records
    ]


async def get_district_rankings(
    metric: str = "productionMt",
    limit: int = 10,
    season_id: str | None = None,
) -> list[dict]:

    allowed_metrics = {
        "productionMt",
        "averageYieldKgPerHa",
    }

    if metric not in allowed_metrics:
        raise ValueError("Unsupported ranking metric")

    if season_id:
        selected_season = safe_season_uri(season_id)
    else:
        national_records = await get_national_records()
        latest = latest_season(national_records)

        if latest is None:
            return []

        selected_season = safe_season_uri(
            get_value(latest, "season").rsplit("#", 1)[-1]
        )

    query = PREFIXES + f"""
    SELECT
        ?district
        ?districtLabel
        ?productionMt
        ?averageYieldKgPerHa
        ?harvestedExtentHa
    WHERE {{
        ?record rdf:type :DistrictSeasonRecord ;
                :forDistrict ?district ;
                :inSeason {selected_season} ;
                :productionMt ?productionMt .

        OPTIONAL {{ ?district rdfs:label ?districtLabel . }}
        OPTIONAL {{
            ?record :averageYieldKgPerHa ?averageYieldKgPerHa .
        }}
        OPTIONAL {{ ?record :harvestedExtentHa ?harvestedExtentHa . }}
    }}
    ORDER BY DESC(?{metric})
    LIMIT {limit}
    """

    records = await execute_select_query(query)

    return [
        {
            "district": (
                get_value(record, "districtLabel")
                or get_value(record, "district", "").rsplit("#", 1)[-1]
            ),
            "production_mt": get_number(record, "productionMt"),
            "average_yield_kg_per_ha": get_number(record, "averageYieldKgPerHa"),
            "harvested_extent_ha": get_number(record, "harvestedExtentHa"),
        }
        for record in records
    ]
