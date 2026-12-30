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

MAX_COMPARISON_TYPES = 10


def _shape_irrigation_record(binding: dict) -> dict:
    district_uri = get_value(binding, "district", "")
    season_uri = get_value(binding, "season", "")
    system_uri = get_value(binding, "irrigationSystem", "")
    record_uri = get_value(binding, "record", "")
    parent_uri = get_value(binding, "districtRecord")
    source_uri = get_value(binding, "source")

    return {
        "record_id": local_name(record_uri),
        "record": get_value(binding, "recordLabel") or local_name(record_uri),
        "district_id": local_name(district_uri),
        "district": get_value(binding, "districtLabel") or local_name(district_uri),
        "season_id": local_name(season_uri),
        "season": get_value(binding, "seasonLabel") or local_name(season_uri),
        "irrigation_system_id": local_name(system_uri),
        "irrigation_system": (
            get_value(binding, "irrigationSystemLabel") or local_name(system_uri)
        ),
        "average_yield_kg_per_ha": get_number(binding, "averageYieldKgPerHa"),
        "average_yield_bu_per_acre": get_number(binding, "averageYieldBuPerAcre"),
        "harvested_extent_ha": get_number(binding, "harvestedExtentHa"),
        "harvested_extent_acres": get_int(binding, "harvestedExtentAcres"),
        "sown_extent_ha": get_number(binding, "sownExtentHa"),
        "sown_extent_acres": get_int(binding, "sownExtentAcres"),
        "district_record_id": local_name(parent_uri) if parent_uri else None,
        "source_id": local_name(source_uri) if source_uri else None,
        "source": get_value(binding, "sourceLabel") or (
            local_name(source_uri) if source_uri else None
        ),
        "source_url": get_value(binding, "sourceUrl"),
    }


async def _query_irrigation_records(
    district_id: str | None = None,
    season_id: str | None = None,
    irrigation_system_id: str | None = None,
    district_record_id: str | None = None,
    record_id: str | None = None,
) -> list[dict]:
    filters = []

    if record_id:
        filters.append(f"?record = {safe_resource_uri(record_id, 'record identifier')}")

    if district_id:
        filters.append(f"?district = {safe_resource_uri(district_id, 'district identifier')}")

    if season_id:
        filters.append(f"?season = {safe_resource_uri(season_id, 'season identifier')}")

    if irrigation_system_id:
        filters.append(
            "?irrigationSystem = "
            f"{safe_resource_uri(irrigation_system_id, 'irrigation system identifier')}"
        )

    if district_record_id:
        filters.append(
            "?districtRecord = "
            f"{safe_resource_uri(district_record_id, 'record identifier')}"
        )

    filter_clause = f"FILTER ({' && '.join(filters)})" if filters else ""

    query = PREFIXES + f"""
    SELECT
        ?record
        ?recordLabel
        ?district
        ?districtLabel
        ?season
        ?seasonLabel
        ?irrigationSystem
        ?irrigationSystemLabel
        ?averageYieldKgPerHa
        ?averageYieldBuPerAcre
        ?harvestedExtentHa
        ?harvestedExtentAcres
        ?sownExtentHa
        ?sownExtentAcres
        ?districtRecord
        ?source
        ?sourceLabel
        ?sourceUrl
    WHERE {{
        ?record rdf:type :IrrigationRecord ;
                :forDistrict ?district ;
                :inSeason ?season ;
                :usesIrrigation ?irrigationSystem .

        OPTIONAL {{ ?record rdfs:label ?recordLabel . }}
        OPTIONAL {{ ?district rdfs:label ?districtLabel . }}
        OPTIONAL {{ ?season rdfs:label ?seasonLabel . }}
        OPTIONAL {{ ?irrigationSystem rdfs:label ?irrigationSystemLabel . }}
        OPTIONAL {{ ?record :averageYieldKgPerHa ?averageYieldKgPerHa . }}
        OPTIONAL {{ ?record :averageYieldBuPerAcre ?averageYieldBuPerAcre . }}
        OPTIONAL {{ ?record :harvestedExtentHa ?harvestedExtentHa . }}
        OPTIONAL {{ ?record :harvestedExtentAcres ?harvestedExtentAcres . }}
        OPTIONAL {{ ?record :sownExtentHa ?sownExtentHa . }}
        OPTIONAL {{ ?record :sownExtentAcres ?sownExtentAcres . }}
        OPTIONAL {{ ?districtRecord :hasIrrigationRecord ?record . }}
        OPTIONAL {{
            ?record :hasSource ?source .
            OPTIONAL {{ ?source rdfs:label ?sourceLabel . }}
            OPTIONAL {{ ?source :sourceURL ?sourceUrl . }}
        }}
        {filter_clause}
    }}
    """

    return await execute_select_query(query)


async def get_irrigation_records(
    district_id: str | None = None,
    season_id: str | None = None,
    irrigation_system_id: str | None = None,
    district_record_id: str | None = None,
    limit: int | None = None,
    offset: int = 0,
) -> list[dict]:
    bindings = await _query_irrigation_records(
        district_id=district_id,
        season_id=season_id,
        irrigation_system_id=irrigation_system_id,
        district_record_id=district_record_id,
    )

    bindings.sort(
        key=lambda binding: (
            season_sort_key(get_value(binding, "season", "")),
            get_value(binding, "districtLabel", ""),
            get_value(binding, "irrigationSystemLabel", ""),
        ),
        reverse=True,
    )

    if offset:
        bindings = bindings[offset:]

    if limit is not None:
        bindings = bindings[:limit]

    return [_shape_irrigation_record(binding) for binding in bindings]


async def get_irrigation_record(record_id: str) -> dict | None:
    bindings = await _query_irrigation_records(record_id=record_id)

    if not bindings:
        return None

    return _shape_irrigation_record(bindings[0])


def _mean(values: list[float]) -> float | None:
    if not values:
        return None
    return sum(values) / len(values)


def _sum_optional(values: list[float]) -> float | None:
    if not values:
        return None
    return sum(values)


def _sum_optional_int(values: list[int]) -> int | None:
    if not values:
        return None
    return sum(values)


def _build_irrigation_types(records: list[dict]) -> list[dict]:
    grouped: dict[str, dict] = {}
    seen_records: set[str] = set()

    for record in records:
        record_id = record.get("record_id")
        if record_id:
            if record_id in seen_records:
                continue
            seen_records.add(record_id)

        system_id = record.get("irrigation_system_id")
        if not system_id:
            continue

        entry = grouped.setdefault(
            system_id,
            {
                "irrigation_system_id": system_id,
                "irrigation_system": (
                    record.get("irrigation_system") or system_id
                ),
                "_records": 0,
                "_districts": set(),
                "_seasons": set(),
                "_yield_kg": [],
                "_yield_bu": [],
                "_harvested_ha": [],
                "_harvested_acres": [],
                "_sown_ha": [],
                "_sown_acres": [],
            },
        )

        entry["_records"] += 1

        if record.get("district_id"):
            entry["_districts"].add(record["district_id"])
        if record.get("season_id"):
            entry["_seasons"].add(record["season_id"])

        if record.get("average_yield_kg_per_ha") is not None:
            entry["_yield_kg"].append(record["average_yield_kg_per_ha"])
        if record.get("average_yield_bu_per_acre") is not None:
            entry["_yield_bu"].append(record["average_yield_bu_per_acre"])
        if record.get("harvested_extent_ha") is not None:
            entry["_harvested_ha"].append(record["harvested_extent_ha"])
        if record.get("harvested_extent_acres") is not None:
            entry["_harvested_acres"].append(record["harvested_extent_acres"])
        if record.get("sown_extent_ha") is not None:
            entry["_sown_ha"].append(record["sown_extent_ha"])
        if record.get("sown_extent_acres") is not None:
            entry["_sown_acres"].append(record["sown_extent_acres"])

    results = []

    for entry in grouped.values():
        results.append(
            {
                "irrigation_system_id": entry["irrigation_system_id"],
                "irrigation_system": entry["irrigation_system"],
                "record_count": entry["_records"],
                "district_count": len(entry["_districts"]),
                "season_count": len(entry["_seasons"]),
                "average_yield_kg_per_ha": _mean(entry["_yield_kg"]),
                "average_yield_bu_per_acre": _mean(entry["_yield_bu"]),
                "harvested_extent_ha": _sum_optional(entry["_harvested_ha"]),
                "harvested_extent_acres": _sum_optional_int(
                    entry["_harvested_acres"]
                ),
                "sown_extent_ha": _sum_optional(entry["_sown_ha"]),
                "sown_extent_acres": _sum_optional_int(entry["_sown_acres"]),
            }
        )

    results.sort(key=lambda item: item["irrigation_system"])
    return results


async def get_irrigation_types(
    district_id: str | None = None,
    season_id: str | None = None,
) -> list[dict]:
    records = await get_irrigation_records(
        district_id=district_id,
        season_id=season_id,
    )
    return _build_irrigation_types(records)


async def compare_irrigation_types(
    irrigation_system_ids: list[str] | None = None,
    district_id: str | None = None,
    season_id: str | None = None,
) -> list[dict]:
    selected_ids: list[str] = []

    for system_id in irrigation_system_ids or []:
        cleaned = system_id.strip()
        if not cleaned or cleaned in selected_ids:
            continue

        safe_resource_uri(cleaned, "irrigation system identifier")
        selected_ids.append(cleaned)

    if len(selected_ids) > MAX_COMPARISON_TYPES:
        raise ValueError(
            f"At most {MAX_COMPARISON_TYPES} irrigation system types can be compared"
        )

    records = await get_irrigation_records(
        district_id=district_id,
        season_id=season_id,
    )
    types = _build_irrigation_types(records)

    if not selected_ids:
        return types

    by_id = {
        irrigation_type["irrigation_system_id"]: irrigation_type
        for irrigation_type in types
    }

    return [
        by_id[system_id]
        for system_id in selected_ids
        if system_id in by_id
    ]
