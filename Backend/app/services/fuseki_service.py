import httpx

from app.config import settings


async def execute_select_query(query: str) -> list[dict]:
    """
    Execute a SPARQL SELECT query against Apache Jena Fuseki.

    Returns:
        A list of SPARQL result bindings.
    """

    headers = {"Accept": "application/sparql-results+json"}

    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(
            settings.FUSEKI_QUERY_URL,
            data={"query": query},
            headers=headers,
        )

        response.raise_for_status()

        result = response.json()

    return result["results"]["bindings"]
