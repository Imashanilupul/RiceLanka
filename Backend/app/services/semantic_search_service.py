from difflib import SequenceMatcher

from app.services.fuseki_service import execute_select_query
from app.services.ontology_utils import (
    PREFIXES,
    get_value,
    local_name,
    safe_resource_uri,
)

ENTITY_TYPES = {
    "District": "district",
    "Province": "province",
    "Country": "country",
    "MahaSeason": "season",
    "YalaSeason": "season",
    "PaddyVariety": "variety",
    "MajorIrrigationScheme": "irrigation_system",
    "MinorIrrigationScheme": "irrigation_system",
    "RainfedSystem": "irrigation_system",
    "GrainShape": "grain_shape",
    "PericarpColour": "pericarp_colour",
    "DataSource": "data_source",
    "LandPreparation": "farming_activity",
    "Sowing": "farming_activity",
    "Harvesting": "farming_activity",
    "FertilizerApplication": "farming_activity",
    "PestControl": "farming_activity",
    "WeedControl": "farming_activity",
    "Farmer": "farmer",
}

ALLOWED_ENTITY_TYPES = sorted(set(ENTITY_TYPES.values()))

PROPERTY_TYPE_ORDER = [
    "ObjectProperty",
    "DatatypeProperty",
    "AnnotationProperty",
]


def _normalize_text(value: str | None) -> str:
    if not value:
        return ""

    cleaned = str(value).replace("_", " ").replace("/", " ")
    return " ".join(cleaned.lower().split())


def _tokens(value: str) -> list[str]:
    return [token for token in _normalize_text(value).split() if token]


def _text_score(query: str, text: str) -> float:
    normalized_query = _normalize_text(query)
    normalized_text = _normalize_text(text)

    if not normalized_query or not normalized_text:
        return 0.0

    if normalized_query == normalized_text:
        return 1.0

    if normalized_text.startswith(normalized_query):
        return 0.9

    if normalized_query in normalized_text:
        return 0.75

    query_tokens = _tokens(query)
    text_tokens = set(_tokens(text))

    if query_tokens and all(token in text_tokens for token in query_tokens):
        return 0.65

    matching_tokens = [
        token for token in query_tokens if token in normalized_text
    ]
    if matching_tokens:
        return 0.4 * (len(matching_tokens) / len(query_tokens))

    ratio = SequenceMatcher(
        None, normalized_query, normalized_text
    ).ratio()

    if ratio >= 0.6:
        return round(0.55 * ratio, 4)

    return 0.0


def _type_values_clause() -> str:
    return " ".join(f":{type_name}" for type_name in ENTITY_TYPES)


def _score_result(query: str, result: dict) -> tuple[float, list[str]]:
    field_scores = [
        ("label", _text_score(query, result.get("label", ""))),
        ("entity_id", _text_score(query, result.get("entity_id", ""))),
        (
            "description",
            _text_score(query, result.get("description") or "") * 0.55,
        ),
        (
            "ontology_type",
            _text_score(query, result.get("ontology_type") or "") * 0.45,
        ),
        (
            "type_label",
            _text_score(query, result.get("type_label") or "") * 0.35,
        ),
        (
            "entity_type",
            _text_score(query, result.get("entity_type") or "") * 0.5,
        ),
    ]

    score = 0.0
    matched_on = []

    for field_name, value in field_scores:
        if value > 0:
            matched_on.append(field_name)
            if value > score:
                score = value

    return round(score, 4), matched_on


async def _query_searchable_entities() -> list[dict]:
    query = PREFIXES + f"""
    SELECT DISTINCT
        ?entity
        ?entityLabel
        ?entityComment
        ?type
        ?typeLabel
    WHERE {{
        VALUES ?type {{ {_type_values_clause()} }}

        ?entity rdf:type ?type .
        OPTIONAL {{ ?entity rdfs:label ?entityLabel . }}
        OPTIONAL {{ ?entity rdfs:comment ?entityComment . }}
        OPTIONAL {{ ?type rdfs:label ?typeLabel . }}
    }}
    """

    return await execute_select_query(query)


def _shape_search_candidates(bindings: list[dict]) -> list[dict]:
    grouped: dict[str, dict] = {}

    for binding in bindings:
        entity_uri = get_value(binding, "entity")
        type_uri = get_value(binding, "type")

        if not entity_uri or not type_uri:
            continue

        ontology_type = local_name(type_uri)
        entity_type = ENTITY_TYPES.get(ontology_type)

        if not entity_type:
            continue

        entry = grouped.setdefault(
            entity_uri,
            {
                "entity_id": local_name(entity_uri),
                "label": get_value(binding, "entityLabel")
                or local_name(entity_uri),
                "entity_type": entity_type,
                "ontology_type": ontology_type,
                "type_label": get_value(binding, "typeLabel")
                or ontology_type,
                "description": get_value(binding, "entityComment"),
                "uri": entity_uri,
            },
        )

        if not entry.get("description"):
            description = get_value(binding, "entityComment")
            if description:
                entry["description"] = description

    return list(grouped.values())


async def search_entities(
    query_text: str,
    entity_type: str | None = None,
    limit: int = 20,
) -> dict:
    cleaned_query = (query_text or "").strip()

    if not cleaned_query:
        raise ValueError("Search query is required")

    selected_type = None
    if entity_type:
        selected_type = entity_type.strip().lower().replace(" ", "_")
        if selected_type not in ALLOWED_ENTITY_TYPES:
            allowed = ", ".join(ALLOWED_ENTITY_TYPES)
            raise ValueError(
                f"Unsupported entity_type '{entity_type}'. "
                f"Allowed values: {allowed}"
            )

    bindings = await _query_searchable_entities()
    candidates = _shape_search_candidates(bindings)
    scored_results = []

    for candidate in candidates:
        score, matched_on = _score_result(cleaned_query, candidate)

        if score <= 0:
            continue

        result = {
            **candidate,
            "matched_on": matched_on,
            "score": score,
        }
        scored_results.append(result)

    facets: dict[str, int] = {}

    for result in scored_results:
        result_type = result["entity_type"]
        facets[result_type] = facets.get(result_type, 0) + 1

    if selected_type:
        scored_results = [
            result
            for result in scored_results
            if result["entity_type"] == selected_type
        ]

    scored_results.sort(
        key=lambda result: (-result["score"], result["label"].lower())
    )

    total = len(scored_results)
    limited_results = scored_results[:limit]

    return {
        "query": cleaned_query,
        "entity_type": selected_type,
        "total": total,
        "facets": dict(sorted(facets.items())),
        "results": limited_results,
    }


async def get_suggestions(
    query_text: str,
    entity_type: str | None = None,
    limit: int = 10,
) -> list[dict]:
    response = await search_entities(
        query_text=query_text,
        entity_type=entity_type,
        limit=limit,
    )

    return [
        {
            "entity_id": result["entity_id"],
            "label": result["label"],
            "entity_type": result["entity_type"],
            "ontology_type": result.get("ontology_type"),
            "uri": result["uri"],
        }
        for result in response["results"]
    ]


async def _query_entity_info(entity_uri: str) -> list[dict]:
    query = PREFIXES + f"""
    SELECT DISTINCT
        ?label
        ?comment
        ?type
        ?typeLabel
    WHERE {{
        {entity_uri} ?anyProperty ?anyValue .

        OPTIONAL {{ {entity_uri} rdfs:label ?label . }}
        OPTIONAL {{ {entity_uri} rdfs:comment ?comment . }}
        OPTIONAL {{
            {entity_uri} rdf:type ?type .
            OPTIONAL {{ ?type rdfs:label ?typeLabel . }}
        }}
    }}
    """

    return await execute_select_query(query)


async def _query_entity_outgoing(entity_uri: str) -> list[dict]:
    query = PREFIXES + f"""
    SELECT DISTINCT
        ?property
        ?propertyLabel
        ?value
        ?valueLabel
        ?valueType
        ?valueTypeLabel
    WHERE {{
        {entity_uri} ?property ?value .
        FILTER (
            STRSTARTS(
                STR(?property),
                "http://example.org/paddycultivationlk#"
            )
        )

        OPTIONAL {{ ?property rdfs:label ?propertyLabel . }}
        OPTIONAL {{ ?value rdfs:label ?valueLabel . }}
        OPTIONAL {{
            ?value rdf:type ?valueType .
            OPTIONAL {{ ?valueType rdfs:label ?valueTypeLabel . }}
        }}
    }}
    """

    return await execute_select_query(query)


async def _query_entity_incoming(entity_uri: str) -> list[dict]:
    query = PREFIXES + f"""
    SELECT DISTINCT
        ?property
        ?propertyLabel
        ?value
        ?valueLabel
        ?valueType
        ?valueTypeLabel
    WHERE {{
        ?value ?property {entity_uri} .
        FILTER (
            STRSTARTS(
                STR(?property),
                "http://example.org/paddycultivationlk#"
            )
        )

        OPTIONAL {{ ?property rdfs:label ?propertyLabel . }}
        OPTIONAL {{ ?value rdfs:label ?valueLabel . }}
        OPTIONAL {{
            ?value rdf:type ?valueType .
            OPTIONAL {{ ?valueType rdfs:label ?valueTypeLabel . }}
        }}
    }}
    """

    return await execute_select_query(query)


def _shape_discovered_properties(
    bindings: list[dict],
    direction: str,
) -> list[dict]:
    grouped: dict[str, dict] = {}

    for binding in bindings:
        property_uri = get_value(binding, "property")

        if not property_uri:
            continue

        property_id = local_name(property_uri)
        property_entry = grouped.setdefault(
            property_id,
            {
                "property_id": property_id,
                "property": get_value(binding, "propertyLabel")
                or property_id,
                "direction": direction,
                "values": [],
                "_value_map": {},
            },
        )

        raw_value = binding.get("value")
        if not raw_value:
            continue

        raw_text = raw_value.get("value", "")
        is_resource = raw_value.get("type") == "uri"
        value_id = local_name(raw_text) if is_resource else None
        label = get_value(binding, "valueLabel") or (
            value_id if is_resource else raw_text
        )
        value_key = value_id if is_resource else raw_text
        value_entry = property_entry["_value_map"].get(value_key)

        if value_entry is None:
            value_entry = {
                "value": label,
                "label": label,
                "value_id": value_id,
                "is_resource": is_resource,
                "ontology_type": None,
                "ontology_type_label": None,
                "_value_types": [],
            }
            property_entry["_value_map"][value_key] = value_entry
            property_entry["values"].append(value_entry)

        value_type_uri = get_value(binding, "valueType")
        if value_type_uri:
            value_type = local_name(value_type_uri)
            if all(
                existing[0] != value_type
                for existing in value_entry["_value_types"]
            ):
                value_entry["_value_types"].append(
                    (
                        value_type,
                        get_value(binding, "valueTypeLabel") or value_type,
                    )
                )

    results = []

    for property_entry in grouped.values():
        for value_entry in property_entry["values"]:
            value_types = value_entry.pop("_value_types")
            selected_type = None

            for value_type, value_type_label in value_types:
                if value_type in ENTITY_TYPES:
                    selected_type = (value_type, value_type_label)
                    break

            if selected_type is None:
                for value_type, value_type_label in value_types:
                    if value_type not in {"NamedIndividual"}:
                        selected_type = (value_type, value_type_label)
                        break

            if selected_type is None and value_types:
                selected_type = value_types[0]

            if selected_type:
                value_entry["ontology_type"] = selected_type[0]
                value_entry["ontology_type_label"] = selected_type[1]

        property_entry.pop("_value_map")
        property_entry["values"].sort(
            key=lambda value: value["value"].lower()
        )
        results.append(property_entry)

    results.sort(key=lambda item: item["property"].lower())
    return results


async def discover_entity(entity_id: str) -> dict | None:
    entity_uri = safe_resource_uri(entity_id, "entity identifier")
    info_bindings = await _query_entity_info(entity_uri)

    if not info_bindings:
        return None

    label = entity_id
    description = None
    ontology_types = []
    type_labels = []

    for binding in info_bindings:
        if get_value(binding, "label"):
            label = get_value(binding, "label")
        if not description and get_value(binding, "comment"):
            description = get_value(binding, "comment")

        type_uri = get_value(binding, "type")
        if type_uri:
            type_id = local_name(type_uri)
            if type_id not in ontology_types:
                ontology_types.append(type_id)
            type_label = get_value(binding, "typeLabel") or type_id
            if type_label not in type_labels:
                type_labels.append(type_label)

    ontology_types.sort()
    type_labels.sort()

    outgoing_bindings = await _query_entity_outgoing(entity_uri)
    incoming_bindings = await _query_entity_incoming(entity_uri)

    outgoing = _shape_discovered_properties(outgoing_bindings, "outgoing")
    incoming = _shape_discovered_properties(incoming_bindings, "incoming")

    entity_type = None
    for ontology_type in ontology_types:
        if ontology_type in ENTITY_TYPES:
            entity_type = ENTITY_TYPES[ontology_type]
            break

    return {
        "entity_id": entity_id,
        "label": label,
        "entity_type": entity_type,
        "ontology_types": ontology_types,
        "type_labels": type_labels,
        "description": description,
        "uri": entity_uri.strip("<>"),
        "properties": outgoing + incoming,
    }


async def _query_ontology_classes() -> list[dict]:
    query = PREFIXES + """
    SELECT DISTINCT
        ?class
        ?classLabel
        ?classComment
        ?parent
        ?parentLabel
    WHERE {
        ?class rdf:type owl:Class .
        FILTER (
            STRSTARTS(
                STR(?class),
                "http://example.org/paddycultivationlk#"
            )
        )

        OPTIONAL { ?class rdfs:label ?classLabel . }
        OPTIONAL { ?class rdfs:comment ?classComment . }
        OPTIONAL {
            ?class rdfs:subClassOf ?parent .
            FILTER (
                STRSTARTS(
                    STR(?parent),
                    "http://example.org/paddycultivationlk#"
                )
            )
            OPTIONAL { ?parent rdfs:label ?parentLabel . }
        }
    }
    """

    return await execute_select_query(query)


async def _query_ontology_properties() -> list[dict]:
    query = PREFIXES + """
    SELECT DISTINCT
        ?property
        ?propertyLabel
        ?propertyComment
        ?propertyType
        ?domain
        ?domainLabel
        ?range
        ?rangeLabel
    WHERE {
        VALUES ?propertyType {
            owl:ObjectProperty
            owl:DatatypeProperty
            owl:AnnotationProperty
        }

        ?property rdf:type ?propertyType .
        FILTER (
            STRSTARTS(
                STR(?property),
                "http://example.org/paddycultivationlk#"
            )
        )

        OPTIONAL { ?property rdfs:label ?propertyLabel . }
        OPTIONAL { ?property rdfs:comment ?propertyComment . }
        OPTIONAL {
            ?property rdfs:domain ?domain .
            OPTIONAL { ?domain rdfs:label ?domainLabel . }
        }
        OPTIONAL {
            ?property rdfs:range ?range .
            OPTIONAL { ?range rdfs:label ?rangeLabel . }
        }
    }
    """

    return await execute_select_query(query)


def _shape_ontology_classes(bindings: list[dict]) -> list[dict]:
    grouped: dict[str, dict] = {}

    for binding in bindings:
        class_uri = get_value(binding, "class")

        if not class_uri:
            continue

        class_id = local_name(class_uri)
        entry = grouped.setdefault(
            class_uri,
            {
                "class_id": class_id,
                "label": get_value(binding, "classLabel") or class_id,
                "description": get_value(binding, "classComment"),
                "parent_ids": [],
                "parent_labels": [],
            },
        )

        parent_uri = get_value(binding, "parent")
        if parent_uri:
            parent_id = local_name(parent_uri)
            if parent_id not in entry["parent_ids"]:
                entry["parent_ids"].append(parent_id)
                entry["parent_labels"].append(
                    get_value(binding, "parentLabel") or parent_id
                )

    classes = list(grouped.values())
    classes.sort(key=lambda item: item["label"].lower())
    return classes


def _shape_ontology_properties(bindings: list[dict]) -> list[dict]:
    grouped: dict[str, dict] = {}

    for binding in bindings:
        property_uri = get_value(binding, "property")

        if not property_uri:
            continue

        property_id = local_name(property_uri)
        entry = grouped.setdefault(
            property_uri,
            {
                "property_id": property_id,
                "label": get_value(binding, "propertyLabel") or property_id,
                "description": get_value(binding, "propertyComment"),
                "property_type": None,
                "domain_ids": [],
                "domain_labels": [],
                "range_ids": [],
                "range_labels": [],
                "_property_types": set(),
            },
        )

        property_type_uri = get_value(binding, "propertyType")
        if property_type_uri:
            entry["_property_types"].add(local_name(property_type_uri))

        domain_uri = get_value(binding, "domain")
        if domain_uri:
            domain_id = local_name(domain_uri)
            if domain_id not in entry["domain_ids"]:
                entry["domain_ids"].append(domain_id)
                entry["domain_labels"].append(
                    get_value(binding, "domainLabel") or domain_id
                )

        range_uri = get_value(binding, "range")
        if range_uri:
            range_id = local_name(range_uri)
            if range_id not in entry["range_ids"]:
                entry["range_ids"].append(range_id)
                entry["range_labels"].append(
                    get_value(binding, "rangeLabel") or range_id
                )

    properties = []

    for entry in grouped.values():
        for preferred_type in PROPERTY_TYPE_ORDER:
            if preferred_type in entry["_property_types"]:
                entry["property_type"] = preferred_type
                break

        if entry["property_type"] is None and entry["_property_types"]:
            entry["property_type"] = sorted(entry["_property_types"])[0]

        entry.pop("_property_types")
        properties.append(entry)

    properties.sort(key=lambda item: item["label"].lower())
    return properties


def _matches_schema_search(search: str, searchable_values: list[str]) -> bool:
    normalized_search = _normalize_text(search)
    if not normalized_search:
        return True

    haystack = " ".join(_normalize_text(value) for value in searchable_values)
    if normalized_search in haystack:
        return True

    search_tokens = _tokens(search)
    return bool(search_tokens) and all(
        token in haystack for token in search_tokens
    )


async def get_ontology_schema(search: str | None = None) -> dict:
    class_bindings = await _query_ontology_classes()
    property_bindings = await _query_ontology_properties()

    classes = _shape_ontology_classes(class_bindings)
    properties = _shape_ontology_properties(property_bindings)

    cleaned_search = (search or "").strip()

    if cleaned_search:
        classes = [
            item
            for item in classes
            if _matches_schema_search(
                cleaned_search,
                [
                    item["class_id"],
                    item["label"],
                    item["description"] or "",
                    *item["parent_ids"],
                    *item["parent_labels"],
                ],
            )
        ]

        properties = [
            item
            for item in properties
            if _matches_schema_search(
                cleaned_search,
                [
                    item["property_id"],
                    item["label"],
                    item["description"] or "",
                    item["property_type"] or "",
                    *item["domain_ids"],
                    *item["domain_labels"],
                    *item["range_ids"],
                    *item["range_labels"],
                ],
            )
        ]

    return {
        "classes": classes,
        "properties": properties,
    }
