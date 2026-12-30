import re

PREFIXES = """
PREFIX : <http://example.org/paddycultivationlk#>
PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX owl: <http://www.w3.org/2002/07/owl#>
"""


def get_value(binding: dict, key: str, default=None):
    """Safely extract a value from a SPARQL binding."""
    item = binding.get(key)
    return item["value"] if item else default


def get_number(binding: dict, key: str):
    """Convert a SPARQL numeric value into a Python float."""
    value = get_value(binding, key)
    return float(value) if value is not None else None


def get_int(binding: dict, key: str):
    """Convert a SPARQL integer value into a Python int."""
    value = get_value(binding, key)
    return int(float(value)) if value is not None else None


def local_name(resource: str) -> str:
    """Extract the local identifier from an ontology resource URI."""
    if not resource:
        return ""

    return resource.rsplit("#", 1)[-1].rsplit("/", 1)[-1]


def safe_resource_uri(identifier: str, field_name: str = "identifier") -> str:
    """Validate a local ontology identifier and build its full URI."""
    if not re.fullmatch(r"[A-Za-z0-9_]+", identifier):
        raise ValueError(f"Invalid {field_name}")

    return f"<http://example.org/paddycultivationlk#{identifier}>"


def season_sort_key(season_uri: str):
    """
    Sort season identifiers chronologically.

    Examples:
        Maha_2023_2024
        Yala_2024
        Maha_2024_2025
    """
    local_name_value = local_name(season_uri)

    years = [int(x) for x in re.findall(r"\d{4}", local_name_value)]

    end_year = max(years) if years else 0

    # Maha occurs after Yala when both have the same ending year.
    season_rank = 1 if "Maha" in local_name_value else 0

    return end_year, season_rank


def latest_season(records: list[dict]) -> dict | None:
    if not records:
        return None

    return max(
        records,
        key=lambda record: season_sort_key(get_value(record, "season", "")),
    )
