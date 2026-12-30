from app.services import irrigation_service, records_service, varieties_service
from app.services.fuseki_service import execute_select_query
from app.services.ontology_utils import (
    PREFIXES,
    get_number,
    get_value,
    local_name,
    safe_resource_uri,
    season_sort_key,
)


async def _query_district_rows(district_id: str | None = None) -> list[dict]:
    filter_clause = ""

    if district_id:
        district_uri = safe_resource_uri(district_id, "district identifier")
        filter_clause = f"FILTER (?district = {district_uri})"

    query = PREFIXES + f"""
    SELECT
        ?district
        ?districtLabel
        ?province
        ?provinceLabel
        ?record
        ?season
        ?seasonLabel
        ?productionMt
        ?averageYieldKgPerHa
        ?harvestedExtentHa
        ?sownExtentHa
        ?dominantIrrigation
        ?dominantIrrigationLabel
    WHERE {{
        ?district rdf:type :District .

        OPTIONAL {{ ?district rdfs:label ?districtLabel . }}
        OPTIONAL {{
            ?district :locatedIn ?province .
            OPTIONAL {{ ?province rdfs:label ?provinceLabel . }}
        }}
        OPTIONAL {{
            ?record rdf:type :DistrictSeasonRecord ;
                    :forDistrict ?district ;
                    :inSeason ?season ;
                    :productionMt ?productionMt .

            OPTIONAL {{ ?season rdfs:label ?seasonLabel . }}
            OPTIONAL {{ ?record :averageYieldKgPerHa ?averageYieldKgPerHa . }}
            OPTIONAL {{ ?record :harvestedExtentHa ?harvestedExtentHa . }}
            OPTIONAL {{ ?record :sownExtentHa ?sownExtentHa . }}
            OPTIONAL {{
                ?record :hasDominantIrrigation ?dominantIrrigation .
                OPTIONAL {{
                    ?dominantIrrigation rdfs:label ?dominantIrrigationLabel .
                }}
            }}
        }}
        {filter_clause}
    }}
    ORDER BY ?districtLabel
    """

    return await execute_select_query(query)


def _shape_district_summary(district_uri: str, rows: list[dict]) -> dict:
    first_row = rows[0]
    records: dict[str, dict] = {}

    for row in rows:
        record_uri = get_value(row, "record")
        if record_uri and record_uri not in records:
            records[record_uri] = row

    latest_row = None
    if records:
        latest_row = max(
            records.values(),
            key=lambda row: season_sort_key(get_value(row, "season", "")),
        )

    province_uri = get_value(first_row, "province")
    season_uri = get_value(latest_row, "season") if latest_row else None

    return {
        "district_id": local_name(district_uri),
        "district": (
            get_value(first_row, "districtLabel") or local_name(district_uri)
        ),
        "province_id": local_name(province_uri) if province_uri else None,
        "province": get_value(first_row, "provinceLabel")
        or (local_name(province_uri) if province_uri else None),
        "record_count": len(records),
        "latest_season": (
            get_value(latest_row, "seasonLabel") or local_name(season_uri)
            if latest_row
            else None
        ),
        "production_mt": (
            get_number(latest_row, "productionMt") if latest_row else None
        ),
        "average_yield_kg_per_ha": (
            get_number(latest_row, "averageYieldKgPerHa") if latest_row else None
        ),
        "harvested_extent_ha": (
            get_number(latest_row, "harvestedExtentHa") if latest_row else None
        ),
        "sown_extent_ha": (
            get_number(latest_row, "sownExtentHa") if latest_row else None
        ),
        "dominant_irrigation": (
            get_value(latest_row, "dominantIrrigationLabel")
            or (
                local_name(get_value(latest_row, "dominantIrrigation"))
                if get_value(latest_row, "dominantIrrigation")
                else None
            )
            if latest_row
            else None
        ),
    }


def _group_district_rows(rows: list[dict]) -> list[tuple[str, list[dict]]]:
    grouped: dict[str, list[dict]] = {}

    for row in rows:
        district_uri = get_value(row, "district")
        if district_uri:
            grouped.setdefault(district_uri, []).append(row)

    return list(grouped.items())


async def get_districts() -> list[dict]:
    rows = await _query_district_rows()
    summaries = [
        _shape_district_summary(district_uri, district_rows)
        for district_uri, district_rows in _group_district_rows(rows)
    ]
    summaries.sort(key=lambda district: district["district"])
    return summaries


async def get_district(district_id: str) -> dict | None:
    rows = await _query_district_rows(district_id=district_id)

    if not rows:
        return None

    grouped = _group_district_rows(rows)
    if not grouped:
        return None

    district_uri, district_rows = grouped[0]
    summary = _shape_district_summary(district_uri, district_rows)

    summary["records"] = await records_service.get_records(district_id=district_id)
    summary["irrigation_records"] = (
        await irrigation_service.get_irrigation_records(district_id=district_id)
    )
    summary["varieties"] = await varieties_service.get_varieties(
        district_id=district_id
    )

    return summary
