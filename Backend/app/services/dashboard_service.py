import re

from app.services.fuseki_service import execute_select_query

PREFIXES = """
PREFIX : <http://example.org/paddycultivationlk#>
PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
"""


def get_value(binding: dict, key: str, default=None):
    """Safely extract a value from a SPARQL binding."""
    item = binding.get(key)
    return item["value"] if item else default


def get_number(binding: dict, key: str):
    """Convert a SPARQL numeric value into a Python float."""
    value = get_value(binding, key)
    return float(value) if value is not None else None


def season_sort_key(season_uri: str):
    """
    Sort season identifiers chronologically.

    Examples:
        Maha_2023_2024
        Yala_2024
        Maha_2024_2025
    """
    local_name = season_uri.rsplit("#", 1)[-1].rsplit("/", 1)[-1]

    years = [int(x) for x in re.findall(r"\d{4}", local_name)]

    end_year = max(years) if years else 0

    # Maha occurs after Yala when both have the same ending year.
    season_rank = 1 if "Maha" in local_name else 0

    return end_year, season_rank


def latest_season(records: list[dict]) -> dict | None:
    if not records:
        return None

    return max(
        records,
        key=lambda record: season_sort_key(get_value(record, "season", "")),
    )


def safe_season_uri(season_id: str) -> str:
    """Prevent arbitrary SPARQL injection through season identifiers."""
    if not re.fullmatch(r"[A-Za-z0-9_]+", season_id):
        raise ValueError("Invalid season identifier")

    return f"<http://example.org/paddycultivationlk#{season_id}>"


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
