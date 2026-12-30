import asyncio

from app.services.fuseki_service import execute_select_query
from app.services.ontology_utils import (
    PREFIXES,
    get_int,
    get_value,
    local_name,
    safe_resource_uri,
)

NAMESPACE = "http://example.org/paddycultivationlk#"

PROPERTY_TYPE_ORDER = [
    "ObjectProperty",
    "DatatypeProperty",
    "AnnotationProperty",
]

PROPERTY_TYPE_ALIASES = {
    "objectproperty": "ObjectProperty",
    "object_property": "ObjectProperty",
    "object property": "ObjectProperty",
    "datatypeproperty": "DatatypeProperty",
    "datatype_property": "DatatypeProperty",
    "datatype property": "DatatypeProperty",
    "annotationproperty": "AnnotationProperty",
    "annotation_property": "AnnotationProperty",
    "annotation property": "AnnotationProperty",
}

VISUALIZATION_MODES = {"full", "ontology", "instances"}


def _escape_literal(value: str) -> str:
    """Escape a user supplied string for use in a SPARQL string literal."""
    return value.replace("\\", "\\\\").replace('"', '\\"')


def _normalize_text(value: str | None) -> str:
    if not value:
        return ""

    cleaned = str(value).replace("_", " ").replace("/", " ")
    return " ".join(cleaned.lower().split())


def _tokens(value: str) -> list[str]:
    return [token for token in _normalize_text(value).split() if token]


def _matches_search(search: str, values: list[str]) -> bool:
    normalized_search = _normalize_text(search)

    if not normalized_search:
        return True

    haystack = " ".join(_normalize_text(value) for value in values)

    if normalized_search in haystack:
        return True

    search_tokens = _tokens(search)
    return bool(search_tokens) and all(
        token in haystack for token in search_tokens
    )


def _normalize_property_type(value: str | None) -> str | None:
    if not value:
        return None

    cleaned = (
        value.strip()
        .rsplit("#", 1)[-1]
        .rsplit(":", 1)[-1]
        .strip()
    )
    normalized = PROPERTY_TYPE_ALIASES.get(cleaned.lower())

    if normalized is None:
        allowed = ", ".join(PROPERTY_TYPE_ORDER)
        raise ValueError(
            f"Unsupported property_type '{value}'. Allowed values: {allowed}"
        )

    return normalized


def _normalize_visualization_mode(value: str | None) -> str:
    mode = (value or "full").strip().lower()

    if mode not in VISUALIZATION_MODES:
        allowed = ", ".join(sorted(VISUALIZATION_MODES))
        raise ValueError(
            f"Unsupported visualization mode '{value}'. "
            f"Allowed values: {allowed}"
        )

    return mode


def _count_map(rows: list[dict], key: str, value_key: str) -> dict[str, int]:
    counts: dict[str, int] = {}

    for row in rows:
        resource_uri = get_value(row, key)
        if resource_uri:
            counts[resource_uri] = get_int(row, value_key) or 0

    return counts


async def _query_ontology_classes() -> list[dict]:
    query = PREFIXES + f"""
    SELECT DISTINCT
        ?class
        ?classLabel
        ?classComment
        ?parent
        ?parentLabel
    WHERE {{
        ?class rdf:type owl:Class .
        FILTER (
            STRSTARTS(
                STR(?class),
                "{NAMESPACE}"
            )
        )

        OPTIONAL {{ ?class rdfs:label ?classLabel . }}
        OPTIONAL {{ ?class rdfs:comment ?classComment . }}
        OPTIONAL {{
            ?class rdfs:subClassOf ?parent .
            FILTER (
                STRSTARTS(
                    STR(?parent),
                    "{NAMESPACE}"
                )
            )
            OPTIONAL {{ ?parent rdfs:label ?parentLabel . }}
        }}
    }}
    """

    return await execute_select_query(query)


async def _query_class_instance_counts() -> list[dict]:
    query = PREFIXES + f"""
    SELECT ?class (COUNT(DISTINCT ?instance) AS ?instanceCount)
    WHERE {{
        ?instance rdf:type ?class .
        FILTER (
            STRSTARTS(
                STR(?class),
                "{NAMESPACE}"
            )
        )
    }}
    GROUP BY ?class
    """

    return await execute_select_query(query)


async def _query_class_property_counts() -> list[dict]:
    query = PREFIXES + f"""
    SELECT ?class (COUNT(DISTINCT ?property) AS ?propertyCount)
    WHERE {{
        ?property rdfs:domain ?class .
        FILTER (
            STRSTARTS(
                STR(?class),
                "{NAMESPACE}"
            )
        )
        FILTER (
            STRSTARTS(
                STR(?property),
                "{NAMESPACE}"
            )
        )
    }}
    GROUP BY ?class
    """

    return await execute_select_query(query)


def _shape_classes(
    bindings: list[dict],
    instance_counts: dict[str, int],
    property_counts: dict[str, int],
) -> list[dict]:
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
                "uri": class_uri,
                "parent_ids": [],
                "parent_labels": [],
                "instance_count": instance_counts.get(class_uri, 0),
                "property_count": property_counts.get(class_uri, 0),
            },
        )

        if not entry.get("description"):
            description = get_value(binding, "classComment")
            if description:
                entry["description"] = description

        parent_uri = get_value(binding, "parent")
        if parent_uri:
            parent_id = local_name(parent_uri)
            if parent_id not in entry["parent_ids"]:
                entry["parent_ids"].append(parent_id)
                entry["parent_labels"].append(
                    get_value(binding, "parentLabel") or parent_id
                )

    classes = list(grouped.values())

    for entry in classes:
        parent_pairs = sorted(
            zip(entry["parent_ids"], entry["parent_labels"]),
            key=lambda item: item[1].lower(),
        )
        entry["parent_ids"] = [parent_id for parent_id, _ in parent_pairs]
        entry["parent_labels"] = [
            parent_label for _, parent_label in parent_pairs
        ]

    classes.sort(key=lambda item: (item["label"].lower(), item["class_id"]))
    return classes


def _filter_classes(classes: list[dict], search: str | None) -> list[dict]:
    cleaned_search = (search or "").strip()

    if not cleaned_search:
        return classes

    return [
        item
        for item in classes
        if _matches_search(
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


async def get_classes(search: str | None = None) -> list[dict]:
    class_bindings, instance_rows, property_rows = await asyncio.gather(
        _query_ontology_classes(),
        _query_class_instance_counts(),
        _query_class_property_counts(),
    )
    instance_counts = _count_map(
        instance_rows, "class", "instanceCount"
    )
    property_counts = _count_map(
        property_rows, "class", "propertyCount"
    )
    classes = _shape_classes(
        class_bindings,
        instance_counts,
        property_counts,
    )
    return _filter_classes(classes, search)


async def _query_ontology_properties() -> list[dict]:
    query = PREFIXES + f"""
    SELECT DISTINCT
        ?property
        ?propertyLabel
        ?propertyComment
        ?propertyType
        ?domain
        ?domainLabel
        ?range
        ?rangeLabel
    WHERE {{
        VALUES ?propertyType {{
            owl:ObjectProperty
            owl:DatatypeProperty
            owl:AnnotationProperty
        }}

        ?property rdf:type ?propertyType .
        FILTER (
            STRSTARTS(
                STR(?property),
                "{NAMESPACE}"
            )
        )

        OPTIONAL {{ ?property rdfs:label ?propertyLabel . }}
        OPTIONAL {{ ?property rdfs:comment ?propertyComment . }}
        OPTIONAL {{
            ?property rdfs:domain ?domain .
            OPTIONAL {{ ?domain rdfs:label ?domainLabel . }}
        }}
        OPTIONAL {{
            ?property rdfs:range ?range .
            OPTIONAL {{ ?range rdfs:label ?rangeLabel . }}
        }}
    }}
    """

    return await execute_select_query(query)


async def _query_property_usage_counts() -> list[dict]:
    query = PREFIXES + f"""
    SELECT ?property (COUNT(*) AS ?usageCount)
    WHERE {{
        ?subject ?property ?object .
        FILTER (
            STRSTARTS(
                STR(?property),
                "{NAMESPACE}"
            )
        )
    }}
    GROUP BY ?property
    """

    return await execute_select_query(query)


def _shape_properties(
    bindings: list[dict],
    usage_counts: dict[str, int],
) -> list[dict]:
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
                "label": get_value(binding, "propertyLabel")
                or property_id,
                "description": get_value(binding, "propertyComment"),
                "uri": property_uri,
                "property_type": None,
                "domain_ids": [],
                "domain_labels": [],
                "range_ids": [],
                "range_labels": [],
                "usage_count": usage_counts.get(property_uri, 0),
                "_property_types": set(),
            },
        )

        if not entry.get("description"):
            description = get_value(binding, "propertyComment")
            if description:
                entry["description"] = description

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

    properties.sort(key=lambda item: (item["label"].lower(), item["property_id"]))
    return properties


def _filter_properties(
    properties: list[dict],
    search: str | None,
    property_type: str | None,
) -> list[dict]:
    selected_type = _normalize_property_type(property_type)
    cleaned_search = (search or "").strip()
    filtered = properties

    if selected_type:
        filtered = [
            item
            for item in filtered
            if item["property_type"] == selected_type
        ]

    if cleaned_search:
        filtered = [
            item
            for item in filtered
            if _matches_search(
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

    return filtered


async def get_properties(
    search: str | None = None,
    property_type: str | None = None,
) -> list[dict]:
    property_bindings, usage_rows = await asyncio.gather(
        _query_ontology_properties(),
        _query_property_usage_counts(),
    )
    usage_counts = _count_map(usage_rows, "property", "usageCount")
    properties = _shape_properties(property_bindings, usage_counts)
    return _filter_properties(properties, search, property_type)


async def _query_individuals(
    type_id: str | None = None,
    search: str | None = None,
) -> list[dict]:
    filters = [
        "FILTER(isIRI(?individual))",
        f'FILTER(STRSTARTS(STR(?individual), "{NAMESPACE}"))',
        f'FILTER(STRSTARTS(STR(?type), "{NAMESPACE}"))',
    ]

    if type_id:
        class_uri = safe_resource_uri(type_id, "class identifier")
        filters.append(f"FILTER(?type = {class_uri})")

    if search:
        escaped = _escape_literal(search)
        filters.append(
            "FILTER ("
            f'CONTAINS(LCASE(STR(?individual)), LCASE("{escaped}")) || '
            "CONTAINS("
            f'LCASE(STR(COALESCE(?label, ""))), LCASE("{escaped}")'
            ") || "
            "CONTAINS("
            f'LCASE(STR(COALESCE(?comment, ""))), LCASE("{escaped}")'
            ")"
            ")"
        )

    filter_clause = "\n        ".join(filters)

    query = PREFIXES + f"""
    SELECT DISTINCT
        ?individual
        ?label
        ?comment
        ?type
        ?typeLabel
    WHERE {{
        ?individual rdf:type ?type .

        {filter_clause}

        OPTIONAL {{ ?individual rdfs:label ?label . }}
        OPTIONAL {{ ?individual rdfs:comment ?comment . }}
        OPTIONAL {{ ?type rdfs:label ?typeLabel . }}
    }}
    ORDER BY ?individual ?type
    """

    return await execute_select_query(query)


async def _query_outgoing_relation_counts() -> list[dict]:
    query = PREFIXES + f"""
    SELECT ?individual (COUNT(*) AS ?relationCount)
    WHERE {{
        ?individual ?property ?target .
        FILTER(isIRI(?individual))
        FILTER(isIRI(?target))
        FILTER (
            STRSTARTS(
                STR(?individual),
                "{NAMESPACE}"
            )
        )
        FILTER (
            STRSTARTS(
                STR(?property),
                "{NAMESPACE}"
            )
        )
        FILTER (
            STRSTARTS(
                STR(?target),
                "{NAMESPACE}"
            )
        )
    }}
    GROUP BY ?individual
    """

    return await execute_select_query(query)


async def _query_incoming_relation_counts() -> list[dict]:
    query = PREFIXES + f"""
    SELECT ?individual (COUNT(*) AS ?relationCount)
    WHERE {{
        ?source ?property ?individual .
        FILTER(isIRI(?source))
        FILTER(isIRI(?individual))
        FILTER (
            STRSTARTS(
                STR(?individual),
                "{NAMESPACE}"
            )
        )
        FILTER (
            STRSTARTS(
                STR(?property),
                "{NAMESPACE}"
            )
        )
        FILTER (
            STRSTARTS(
                STR(?source),
                "{NAMESPACE}"
            )
        )
    }}
    GROUP BY ?individual
    """

    return await execute_select_query(query)


def _shape_individuals(
    bindings: list[dict],
    outgoing_counts: dict[str, int],
    incoming_counts: dict[str, int],
) -> list[dict]:
    grouped: dict[str, dict] = {}

    for binding in bindings:
        individual_uri = get_value(binding, "individual")

        if not individual_uri:
            continue

        individual_id = local_name(individual_uri)
        entry = grouped.setdefault(
            individual_uri,
            {
                "individual_id": individual_id,
                "label": get_value(binding, "label") or individual_id,
                "description": get_value(binding, "comment"),
                "uri": individual_uri,
                "type_ids": [],
                "type_labels": [],
                "primary_type_id": None,
                "primary_type": None,
                "outgoing_relation_count": outgoing_counts.get(
                    individual_uri, 0
                ),
                "incoming_relation_count": incoming_counts.get(
                    individual_uri, 0
                ),
                "relation_count": outgoing_counts.get(individual_uri, 0)
                + incoming_counts.get(individual_uri, 0),
                "_type_pairs": [],
            },
        )

        if not entry.get("description"):
            description = get_value(binding, "comment")
            if description:
                entry["description"] = description

        type_uri = get_value(binding, "type")
        if type_uri:
            type_id = local_name(type_uri)
            if all(
                existing_id != type_id
                for existing_id, _ in entry["_type_pairs"]
            ):
                entry["_type_pairs"].append(
                    (
                        type_id,
                        get_value(binding, "typeLabel") or type_id,
                    )
                )

    individuals = list(grouped.values())

    for entry in individuals:
        type_pairs = sorted(
            entry.pop("_type_pairs"),
            key=lambda item: (item[1].lower(), item[0]),
        )
        entry["type_ids"] = [type_id for type_id, _ in type_pairs]
        entry["type_labels"] = [
            type_label for _, type_label in type_pairs
        ]

        if type_pairs:
            entry["primary_type_id"] = type_pairs[0][0]
            entry["primary_type"] = type_pairs[0][1]

    individuals.sort(
        key=lambda item: (item["label"].lower(), item["individual_id"])
    )
    return individuals


async def get_individuals(
    type_id: str | None = None,
    search: str | None = None,
    limit: int | None = 100,
    offset: int = 0,
) -> list[dict]:
    if type_id:
        safe_resource_uri(type_id, "class identifier")

    bindings, outgoing_rows, incoming_rows = await asyncio.gather(
        _query_individuals(type_id=type_id, search=search),
        _query_outgoing_relation_counts(),
        _query_incoming_relation_counts(),
    )
    outgoing_counts = _count_map(
        outgoing_rows, "individual", "relationCount"
    )
    incoming_counts = _count_map(
        incoming_rows, "individual", "relationCount"
    )
    individuals = _shape_individuals(
        bindings,
        outgoing_counts,
        incoming_counts,
    )

    if offset:
        individuals = individuals[offset:]

    if limit is not None:
        individuals = individuals[:limit]

    return individuals


async def _query_relations(
    property_id: str | None = None,
    source_id: str | None = None,
    target_id: str | None = None,
    search: str | None = None,
) -> list[dict]:
    filters = [
        "FILTER(isIRI(?source))",
        "FILTER(isIRI(?target))",
        f'FILTER(STRSTARTS(STR(?source), "{NAMESPACE}"))',
        f'FILTER(STRSTARTS(STR(?property), "{NAMESPACE}"))',
        f'FILTER(STRSTARTS(STR(?target), "{NAMESPACE}"))',
    ]

    if property_id:
        property_uri = safe_resource_uri(
            property_id, "property identifier"
        )
        filters.append(f"FILTER(?property = {property_uri})")

    if source_id:
        source_uri = safe_resource_uri(source_id, "source identifier")
        filters.append(f"FILTER(?source = {source_uri})")

    if target_id:
        target_uri = safe_resource_uri(target_id, "target identifier")
        filters.append(f"FILTER(?target = {target_uri})")

    if search:
        escaped = _escape_literal(search)
        filters.append(
            "FILTER ("
            f'CONTAINS(LCASE(STR(?source)), LCASE("{escaped}")) || '
            "CONTAINS("
            f'LCASE(STR(COALESCE(?sourceLabel, ""))), LCASE("{escaped}")'
            ") || "
            f'CONTAINS(LCASE(STR(?property)), LCASE("{escaped}")) || '
            "CONTAINS("
            f'LCASE(STR(COALESCE(?propertyLabel, ""))), LCASE("{escaped}")'
            ") || "
            f'CONTAINS(LCASE(STR(?target)), LCASE("{escaped}")) || '
            "CONTAINS("
            f'LCASE(STR(COALESCE(?targetLabel, ""))), LCASE("{escaped}")'
            ")"
            ")"
        )

    filter_clause = "\n        ".join(filters)

    query = PREFIXES + f"""
    SELECT DISTINCT
        ?source
        ?sourceLabel
        ?sourceType
        ?sourceTypeLabel
        ?property
        ?propertyLabel
        ?target
        ?targetLabel
        ?targetType
        ?targetTypeLabel
    WHERE {{
        ?source ?property ?target .

        {filter_clause}

        OPTIONAL {{ ?source rdfs:label ?sourceLabel . }}
        OPTIONAL {{ ?property rdfs:label ?propertyLabel . }}
        OPTIONAL {{ ?target rdfs:label ?targetLabel . }}
        OPTIONAL {{
            ?source rdf:type ?sourceType .
            FILTER (
                STRSTARTS(
                    STR(?sourceType),
                    "{NAMESPACE}"
                )
            )
            OPTIONAL {{ ?sourceType rdfs:label ?sourceTypeLabel . }}
        }}
        OPTIONAL {{
            ?target rdf:type ?targetType .
            FILTER (
                STRSTARTS(
                    STR(?targetType),
                    "{NAMESPACE}"
                )
            )
            OPTIONAL {{ ?targetType rdfs:label ?targetTypeLabel . }}
        }}
    }}
    ORDER BY ?source ?property ?target
    """

    return await execute_select_query(query)


def _shape_relations(bindings: list[dict]) -> list[dict]:
    grouped: dict[tuple[str, str, str], dict] = {}

    for binding in bindings:
        source_uri = get_value(binding, "source")
        property_uri = get_value(binding, "property")
        target_uri = get_value(binding, "target")

        if not source_uri or not property_uri or not target_uri:
            continue

        key = (source_uri, property_uri, target_uri)
        source_id = local_name(source_uri)
        property_id = local_name(property_uri)
        target_id = local_name(target_uri)
        entry = grouped.setdefault(
            key,
            {
                "relation_id": f"{source_id}:{property_id}:{target_id}",
                "source_id": source_id,
                "source": get_value(binding, "sourceLabel") or source_id,
                "source_type_id": None,
                "source_type": None,
                "property_id": property_id,
                "property": get_value(binding, "propertyLabel")
                or property_id,
                "target_id": target_id,
                "target": get_value(binding, "targetLabel") or target_id,
                "target_type_id": None,
                "target_type": None,
                "_source_types": [],
                "_target_types": [],
            },
        )

        source_type_uri = get_value(binding, "sourceType")
        if source_type_uri:
            source_type_id = local_name(source_type_uri)
            if all(
                existing_id != source_type_id
                for existing_id, _ in entry["_source_types"]
            ):
                entry["_source_types"].append(
                    (
                        source_type_id,
                        get_value(binding, "sourceTypeLabel")
                        or source_type_id,
                    )
                )

        target_type_uri = get_value(binding, "targetType")
        if target_type_uri:
            target_type_id = local_name(target_type_uri)
            if all(
                existing_id != target_type_id
                for existing_id, _ in entry["_target_types"]
            ):
                entry["_target_types"].append(
                    (
                        target_type_id,
                        get_value(binding, "targetTypeLabel")
                        or target_type_id,
                    )
                )

    relations = list(grouped.values())

    for entry in relations:
        source_types = sorted(
            entry.pop("_source_types"),
            key=lambda item: (item[1].lower(), item[0]),
        )
        target_types = sorted(
            entry.pop("_target_types"),
            key=lambda item: (item[1].lower(), item[0]),
        )

        if source_types:
            entry["source_type_id"] = source_types[0][0]
            entry["source_type"] = source_types[0][1]

        if target_types:
            entry["target_type_id"] = target_types[0][0]
            entry["target_type"] = target_types[0][1]

    relations.sort(
        key=lambda item: (
            item["source"].lower(),
            item["property"].lower(),
            item["target"].lower(),
            item["relation_id"],
        )
    )
    return relations


async def get_relations(
    property_id: str | None = None,
    source_id: str | None = None,
    target_id: str | None = None,
    search: str | None = None,
    limit: int | None = 100,
    offset: int = 0,
) -> list[dict]:
    for value, field_name in [
        (property_id, "property identifier"),
        (source_id, "source identifier"),
        (target_id, "target identifier"),
    ]:
        if value:
            safe_resource_uri(value, field_name)

    bindings = await _query_relations(
        property_id=property_id,
        source_id=source_id,
        target_id=target_id,
        search=search,
    )
    relations = _shape_relations(bindings)

    if offset:
        relations = relations[offset:]

    if limit is not None:
        relations = relations[:limit]

    return relations


async def get_overview() -> dict:
    classes, properties, individuals, relations = await asyncio.gather(
        get_classes(),
        get_properties(),
        get_individuals(limit=None),
        get_relations(limit=None),
    )
    property_types: dict[str, int] = {}

    for property_item in properties:
        property_type = property_item.get("property_type") or "Unknown"
        property_types[property_type] = (
            property_types.get(property_type, 0) + 1
        )

    return {
        "class_count": len(classes),
        "property_count": len(properties),
        "individual_count": len(individuals),
        "relation_count": len(relations),
        "property_types": dict(sorted(property_types.items())),
    }


def _add_visualization_edge(
    edges: list[dict],
    seen_edge_ids: set[str],
    source: str,
    target: str,
    label: str,
    property_id: str,
    edge_type: str,
) -> None:
    edge_id = f"{edge_type}:{source}:{property_id}:{target}"

    if edge_id in seen_edge_ids:
        return

    seen_edge_ids.add(edge_id)
    edges.append(
        {
            "id": edge_id,
            "source": source,
            "target": target,
            "label": label,
            "property_id": property_id,
            "edge_type": edge_type,
        }
    )


async def get_visualization(
    mode: str | None = "full",
    class_id: str | None = None,
    property_id: str | None = None,
    search: str | None = None,
    limit: int = 200,
) -> dict:
    normalized_mode = _normalize_visualization_mode(mode)
    cleaned_search = (search or "").strip() or None

    if class_id:
        safe_resource_uri(class_id, "class identifier")

    if property_id:
        safe_resource_uri(property_id, "property identifier")

    classes: list[dict] = []
    properties: list[dict] = []
    individuals: list[dict] = []
    relations: list[dict] = []

    if normalized_mode == "ontology":
        classes, properties = await asyncio.gather(
            get_classes(search=cleaned_search),
            get_properties(search=cleaned_search),
        )
    elif normalized_mode == "instances":
        individuals, relations = await asyncio.gather(
            get_individuals(
                type_id=class_id,
                search=cleaned_search,
                limit=limit,
                offset=0,
            ),
            get_relations(
                property_id=property_id,
                limit=None,
                offset=0,
            ),
        )
    else:
        classes, properties, individuals, relations = await asyncio.gather(
            get_classes(),
            get_properties(),
            get_individuals(
                type_id=class_id,
                search=cleaned_search,
                limit=limit,
                offset=0,
            ),
            get_relations(
                property_id=property_id,
                limit=None,
                offset=0,
            ),
        )

    nodes: list[dict] = []
    seen_node_ids: set[str] = set()
    class_node_ids: set[str] = set()

    if normalized_mode in {"full", "ontology"}:
        for class_item in classes:
            node_id = class_item["class_id"]
            if node_id in seen_node_ids:
                continue

            seen_node_ids.add(node_id)
            class_node_ids.add(node_id)
            nodes.append(
                {
                    "id": node_id,
                    "label": class_item["label"],
                    "node_type": "class",
                    "group": node_id,
                    "group_label": class_item["label"],
                    "uri": class_item["uri"],
                    "description": class_item.get("description"),
                    "instance_count": class_item.get("instance_count", 0),
                }
            )

    if normalized_mode in {"full", "instances"}:
        for individual in individuals:
            node_id = individual["individual_id"]
            if node_id in seen_node_ids:
                continue

            seen_node_ids.add(node_id)
            nodes.append(
                {
                    "id": node_id,
                    "label": individual["label"],
                    "node_type": "individual",
                    "group": individual.get("primary_type_id")
                    or "individual",
                    "group_label": individual.get("primary_type")
                    or "Individual",
                    "uri": individual["uri"],
                    "description": individual.get("description"),
                    "instance_count": None,
                }
            )

    edges: list[dict] = []
    seen_edge_ids: set[str] = set()

    if normalized_mode in {"full", "ontology"}:
        for class_item in classes:
            child_id = class_item["class_id"]

            if child_id not in seen_node_ids:
                continue

            for parent_id in class_item.get("parent_ids", []):
                if parent_id in class_node_ids and parent_id != child_id:
                    _add_visualization_edge(
                        edges,
                        seen_edge_ids,
                        source=child_id,
                        target=parent_id,
                        label="subClassOf",
                        property_id="subClassOf",
                        edge_type="subclass",
                    )

        for property_item in properties:
            if property_item.get("property_type") != "ObjectProperty":
                continue

            if (
                property_id
                and property_item["property_id"] != property_id
            ):
                continue

            for domain_id in property_item.get("domain_ids", []):
                for range_id in property_item.get("range_ids", []):
                    if (
                        domain_id in class_node_ids
                        and range_id in class_node_ids
                    ):
                        _add_visualization_edge(
                            edges,
                            seen_edge_ids,
                            source=domain_id,
                            target=range_id,
                            label=property_item["label"],
                            property_id=property_item["property_id"],
                            edge_type="property",
                        )

    if normalized_mode == "full":
        for individual in individuals:
            source_id = individual["individual_id"]
            target_id = individual.get("primary_type_id")

            if source_id not in seen_node_ids or not target_id:
                continue

            if target_id in class_node_ids:
                _add_visualization_edge(
                    edges,
                    seen_edge_ids,
                    source=source_id,
                    target=target_id,
                    label="instance of",
                    property_id="type",
                    edge_type="instance_of",
                )

    if normalized_mode in {"full", "instances"}:
        for relation in relations:
            source_id = relation["source_id"]
            target_id = relation["target_id"]

            if source_id not in seen_node_ids or target_id not in seen_node_ids:
                continue

            _add_visualization_edge(
                edges,
                seen_edge_ids,
                source=source_id,
                target=target_id,
                label=relation["property"],
                property_id=relation["property_id"],
                edge_type="relation",
            )

    class_count = sum(1 for node in nodes if node["node_type"] == "class")
    individual_count = sum(
        1 for node in nodes if node["node_type"] == "individual"
    )
    relation_count = sum(
        1 for edge in edges if edge["edge_type"] == "relation"
    )

    return {
        "mode": normalized_mode,
        "nodes": nodes,
        "edges": edges,
        "stats": {
            "node_count": len(nodes),
            "edge_count": len(edges),
            "class_count": class_count,
            "individual_count": individual_count,
            "relation_count": relation_count,
        },
    }
