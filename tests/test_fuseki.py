import sys
from pathlib import Path

import httpx
import pytest

# Add Backend directory to Python import path
PROJECT_ROOT = Path(__file__).resolve().parent.parent
BACKEND_DIR = PROJECT_ROOT / "Backend"

sys.path.insert(0, str(BACKEND_DIR))

# Import existing configuration
from app.config import settings

# --------------------------------------------------
# 1. Test Fuseki server connection
# --------------------------------------------------


def test_fuseki_server_connection():

    response = httpx.get(settings.FUSEKI_BASE_URL, timeout=30)

    assert response.status_code == 200

    print("\n[PASS] Fuseki server is running!")


# --------------------------------------------------
# 2. Test dataset connection
# --------------------------------------------------


def test_fuseki_dataset_connection():

    response = httpx.post(
        settings.FUSEKI_QUERY_URL,
        data={"query": "ASK { }"},
        headers={"Accept": "application/sparql-results+json"},
        timeout=30,
    )

    assert response.status_code == 200
    assert response.json()["boolean"] is True

    print(f"\n[PASS] Dataset '{settings.FUSEKI_DATASET}' is accessible!")


# --------------------------------------------------
# 3. Test SPARQL SELECT query
# --------------------------------------------------


def test_sparql_select_query():

    query = """
    SELECT ?subject ?predicate ?object
    WHERE {
        ?subject ?predicate ?object .
    }
    LIMIT 5
    """

    response = httpx.post(
        settings.FUSEKI_QUERY_URL,
        data={"query": query},
        headers={"Accept": "application/sparql-results+json"},
        timeout=30,
    )

    assert response.status_code == 200

    result = response.json()
    bindings = result["results"]["bindings"]

    print("\n[PASS] SPARQL SELECT query executed!")

    for triple in bindings:
        print(f"Subject: {triple['subject']['value']}")
        print(f"Predicate: {triple['predicate']['value']}")
        print(f"Object: {triple['object']['value']}\n")


# --------------------------------------------------
# 4. Test ontology triple count
# --------------------------------------------------


def test_ontology_triple_count():

    query = """
    SELECT (COUNT(*) AS ?count)
    WHERE {
        ?subject ?predicate ?object .
    }
    """

    response = httpx.post(
        settings.FUSEKI_QUERY_URL,
        data={"query": query},
        headers={"Accept": "application/sparql-results+json"},
        timeout=30,
    )

    assert response.status_code == 200

    result = response.json()

    triple_count = int(result["results"]["bindings"][0]["count"]["value"])

    print(f"\n[INFO] Total triples: {triple_count}")

    assert triple_count > 0, "No ontology triples found!"

    print("[PASS] Ontology data is loaded!")


# --------------------------------------------------
# 5. Test ontology resource retrieval
# --------------------------------------------------


def test_ontology_resources():

    query = """
    SELECT DISTINCT ?subject
    WHERE {
        ?subject ?predicate ?object .
    }
    LIMIT 10
    """

    response = httpx.post(
        settings.FUSEKI_QUERY_URL,
        data={"query": query},
        headers={"Accept": "application/sparql-results+json"},
        timeout=30,
    )

    assert response.status_code == 200

    resources = response.json()["results"]["bindings"]

    assert len(resources) > 0

    print("\n[PASS] Ontology resources retrieved!")

    for resource in resources:
        print(resource["subject"]["value"])
