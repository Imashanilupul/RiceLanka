# RiceLanka

**RiceLanka** is an ontological information system for Sri Lankan paddy cultivation. It combines a formal RDF/OWL ontology, an Apache Jena Fuseki SPARQL endpoint, a FastAPI backend, and a React dashboard to make national and district-level paddy statistics explorable through a knowledge graph.

![Ontology](https://img.shields.io/badge/Ontology-RDF%2FOWL-2F855A)
![Backend](https://img.shields.io/badge/Backend-FastAPI-009688)
![Frontend](https://img.shields.io/badge/Frontend-React%2019-61DAFB)
![Graph Store](https://img.shields.io/badge/Graph%20Store-Apache%20Jena%20Fuseki-173D2B)

---

## Table of Contents

- [Features](#features)
- [System Preview](#system-preview)
- [Architecture](#architecture)
- [Technical Document](#technical-document)
- [Project Structure](#project-structure)
- [Ontology Overview](#ontology-overview)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [1. Fuseki (Ontology Store)](#1-fuseki-ontology-store)
  - [2. Backend](#2-backend)
  - [3. Frontend](#3-frontend)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [Frontend Routes and Scripts](#frontend-routes-and-scripts)
- [Testing](#testing)
- [Data Sources](#data-sources)

---

## Features

- **Dashboard** — latest national season summary (production, average yield, harvested extent, sown extent), historical production trends, top production districts, and district yield rankings.
- **Analytics** — national and district-level statistics with season filtering, comparisons, and charts.
- **Districts** — district profiles with province, latest season summary, paddy records, irrigation records, and recommended varieties.
- **Rice Varieties** — variety catalogue with traits, recommended districts, sources, filtering, and side-by-side comparison.
- **Irrigation** — irrigation statistics by district and season, irrigation system types, and system comparisons.
- **Knowledge Graph** — browse ontology classes, properties, individuals, and relations, with an interactive node-link visualization in ontology, instance, and full-graph modes.
- **Semantic Search** — ontology-aware entity search with relevance scoring, suggestions, schema browsing, and entity discovery.
- **Semantic data layer** — all figures are read from the `PaddyCultivationLK` ontology via SPARQL rather than a relational database.
- **Health endpoints** — root and `/api/health` endpoints for quick connectivity checks.

---

## System Preview

![RiceLanka dashboard showing the 2024/2025 Maha season summary, national production trends and top production districts](Images/RiceLanka_System_image.png)

---

## Architecture

![RiceLanka semantic architecture diagram: user → React + Vite frontend → FastAPI backend → Apache Jena Fuseki → PaddyCultivationLK ontology](<Images/RiceLanka Semantic_Architecture_Diagram.png>)

```text
React dashboard (Vite)
        │  Axios /api/*
        ▼
FastAPI backend (routes → services → schemas)
        │  SPARQL 1.1 SELECT queries
        ▼
Apache Jena Fuseki (PaddyCultivationLK dataset)
        │
        ▼
Ontology/PaddyCultivationLK.ttl (RDF/OWL Turtle)
```

RiceLanka uses a layered architecture:

- **Frontend layer** — React, Vite, Tailwind CSS and shadcn/ui, providing the dashboard, analytics, district, variety, irrigation, knowledge graph and semantic search views.
- **Backend layer** — Python and FastAPI. Routes handle HTTP concerns, services execute SPARQL queries and shape results, and Pydantic schemas define response models.
- **Knowledge graph layer** — Apache Jena Fuseki stores the RDF data generated from the `PaddyCultivationLK` ontology and exposes a SPARQL endpoint queried by the backend.

All three layers currently run as separate local services.

---

## Technical Document

The full technical report is available at [`RiceLanka Technical Document.pdf`](RiceLanka%20Technical%20Document.pdf). It covers:

- **Requirements and competency questions** — the agricultural concepts and questions the ontology is designed to answer.
- **Ontology design and implementation** — 32 OWL classes, 16 object properties, 16 datatype properties and 186 individuals developed in Protégé.
- **SPARQL query implementation** — national production, district-level production, rice variety, irrigation and semantic search queries.
- **System architecture** — frontend, backend and knowledge graph layers and their local integration.
- **Testing and results** — HermiT reasoning and consistency checks, OOPS! ontology quality evaluation, and SPARQL query execution in Fuseki.
- **Limitations and future work** — data coverage gaps, public deployment, real-time data integration, expanded knowledge base, farmer advisory and decision-support features.

Related evaluation screenshots are in `Images/` (`HermiT Resoner test.png`, `OOPS!_Test.png`).

---

## Project Structure

```text
RiceLanka/
├── Ontology/
│   ├── PaddyCultivationLK.ttl      # Main RDF/OWL ontology (Turtle)
│   └── tankcascade.properties      # Protégé/JDBC connection file (no credentials)
├── Backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI app, CORS, router registration
│   │   ├── config.py               # Environment settings loader
│   │   ├── routes/                 # API routers (dashboard, districts, records,
│   │   │                           #   irrigation, seasons, statistics, varieties,
│   │   │                           #   semantic_search, graph)
│   │   ├── services/               # SPARQL services + Fuseki execution + ontology utils
│   │   └── schemas/                # Pydantic response models
│   ├── main.py                     # Placeholder entry point (not the API)
│   ├── pyproject.toml              # Dependencies (uv)
│   ├── uv.lock
│   ├── .env.example
│   └── README.md
├── frontend/
│   ├── src/
│   │   ├── App.jsx                 # Layout shell (Sidebar + Navbar + routes)
│   │   ├── main.jsx                # React entry point + BrowserRouter
│   │   ├── routes/AppRoutes.jsx    # Route definitions
│   │   ├── Pages/                  # Dashboard, Analytics, Districts, Varieties,
│   │   │                           #   Irrigation, KnowledgeGraph, SemanticSearch
│   │   ├── Components/             # Sidebar, Navbar, SummaryCard, ui/*
│   │   ├── Services/               # Axios API client + per-module services
│   │   └── lib/utils.js
│   ├── package.json
│   ├── vite.config.js              # Vite + React + Tailwind + "@" alias
│   ├── components.json             # shadcn/ui configuration
│   └── .env.example
├── Docs/
│   └── PaddyCultivationLK_Data_Sources.md
├── Images/
│   ├── RiceLanka_System_image.png                 # Dashboard screenshot
│   ├── RiceLanka Semantic_Architecture_Diagram.png # System architecture diagram
│   ├── HermiT Resoner test.png                    # Reasoner evaluation screenshot
│   └── OOPS!_Test.png                             # OOPS! evaluation screenshot
├── RiceLanka Technical Document.pdf # Technical report
├── tests/
│   └── test_fuseki.py              # Fuseki connection and dataset tests
├── apache-jena-6.4.0/              # Local Jena/Fuseki distribution (gitignored)
├── .github/
└── ReadMe.md
```

---

## Ontology Overview

The knowledge graph is defined in `Ontology/PaddyCultivationLK.ttl` (Turtle).

- **Base namespace:** `http://example.org/paddycultivationlk#` (prefix `:`)
- **Size:** ~2,200 lines; 32 OWL classes, 32 properties (16 object and 16 datatype), and 186 individuals covering districts, seasons, records, irrigation schemes, varieties, data sources, and farming activities.
- **Key classes:**
  - **Records:** `PaddyStatisticRecord`, `DistrictSeasonRecord`, `NationalSeasonRecord`, `IrrigationRecord`
  - **Geographic:** `Country`, `Province`, `District`, `AdministrativeArea`
  - **Cultivation:** `CultivationSeason`, `MahaSeason`, `YalaSeason`, `PaddyVariety`, `FarmingActivity` (`LandPreparation`, `Sowing`, `Harvesting`, `FertilizerApplication`, `PestControl`, `WeedControl`), `Farmer`
  - **Irrigation:** `IrrigationSystem`, `MajorIrrigationScheme`, `MinorIrrigationScheme`, `RainfedSystem`
  - **Descriptors:** `GrainShape`, `PericarpColour`, `DataSource`
  - **Inferred/derived:** `HighYieldDistrict`, `HighYieldRecord`, `LowYieldRecord`, `MajorProductionRecord`, `RainfedDominantRecord`
- **Coverage:** 27 district-season records, 10 national-season records, 25 districts, and 5 paddy varieties (`At 362`, `Bg 252`, `Bg 300`, `Bg 350`, `Bg 352`). Seasons include Maha and Yala across multiple years (e.g. `Yala_2023`, `Maha_2024_2025`).
- **Units:** District metric values are converted from DCS imperial tables (`1 acre = 0.40468564 ha`, `1 bushel of paddy = 20.87 kg`). Records carry both imperial and metric fields.
- **Version:** `1.0 (2026-12-29)`.

Example SPARQL query (latest national records):

```sparql
PREFIX : <http://example.org/paddycultivationlk#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>

SELECT ?season ?seasonLabel ?productionMt ?averageYieldKgPerHa
WHERE {
  ?record a :NationalSeasonRecord ;
          :inSeason ?season ;
          :productionMt ?productionMt .
  OPTIONAL { ?season rdfs:label ?seasonLabel . }
  OPTIONAL { ?record :averageYieldKgPerHa ?averageYieldKgPerHa . }
}
ORDER BY DESC(?season)
```

Full source attribution is in [Docs/PaddyCultivationLK_Data_Sources.md](Docs/PaddyCultivationLK_Data_Sources.md) (Department of Census and Statistics paddy statistics; Department of Agriculture / RRDI variety pages).

---

## Tech Stack

| Layer | Technology |
|---|---|
| Ontology | RDF / OWL / Turtle, SPARQL 1.1 |
| Graph store | Apache Jena Fuseki 6.4.0 (Jena TDB/TDB2 or in-memory dataset) |
| Backend | Python 3.11, FastAPI, Pydantic, httpx, python-dotenv, pytest, `uv` |
| Frontend | React 19, Vite 8, Tailwind CSS v4, shadcn/ui (base-vega), React Router 7, Recharts, Axios, lucide-react |
| Tooling | ESLint, npm, uv |

---

## Getting Started

### Prerequisites

- **Python 3.11+** and [uv](https://docs.astral.sh/uv/) (a `.venv` + `uv.lock` are used)
- **Node.js 20+** and npm
- **Java 17+** (to run Fuseki) — or access to an existing Fuseki instance
- **Apache Jena Fuseki 6.4.0** — place the distribution under `apache-jena-6.4.0/` (gitignored) or use your own installation

### 1. Fuseki (Ontology Store)

1. Start Fuseki, e.g. from the bundled distribution:

   ```bash
   apache-jena-6.4.0/apache-jena-fuseki-6.4.0/fuseki-server
   # Windows: apache-jena-6.4.0\apache-jena-fuseki-6.4.0\fuseki-server.bat
   ```

   By default the server listens on `http://localhost:3030`.

2. Create a dataset (for example `paddycultivation`) and upload `Ontology/PaddyCultivationLK.ttl` through the Fuseki web UI (`http://localhost:3030`) or via the command line. With TDB2:

   ```bash
   apache-jena-6.4.0/apache-jena-6.4.0/bin/tdb2.tdbloader \
     --loc apache-jena-6.4.0/apache-jena-fuseki-6.4.0/run/databases/paddycultivation \
     Ontology/PaddyCultivationLK.ttl
   ```

3. Confirm the dataset is reachable at `http://localhost:3030/paddycultivation/query`.

> Keep the dataset name consistent with `FUSEKI_DATASET` and the query URL in `Backend/.env`.

### 2. Backend

```bash
cd Backend

# Install dependencies from uv.lock (creates .venv)
uv sync

# Configure environment
cp .env.example .env
# Edit .env with your Fuseki URL and frontend origin (see Environment Variables)

# Run the API (use the app module, not Backend/main.py)
uv run uvicorn app.main:app --reload --port 8000
```

- API root: `http://localhost:8000/`
- Interactive docs (Swagger UI): `http://localhost:8000/docs`
- Health check: `http://localhost:8000/api/health`

`Backend/main.py` is a placeholder script only; the FastAPI application lives in `Backend/app/main.py`.

### 3. Frontend

```bash
cd frontend

npm install

# Configure the API base URL
cp .env.example .env
# Set VITE_API_BASE_URL=http://localhost:8000/api

npm run dev
```

Open `http://localhost:5173` in a browser. The dashboard loads summary, trends, rankings, and module data from the backend.

---

## Environment Variables

### Backend — `Backend/.env`

| Variable | Description | Example |
|---|---|---|
| `FRONTEND_URL` | Allowed CORS origin for the frontend | `http://localhost:5173` |
| `FUSEKI_BASE_URL` | Base URL of the Fuseki server | `http://localhost:3030` |
| `FUSEKI_DATASET` | Dataset name | `paddycultivation` |
| `FUSEKI_QUERY_URL` | SPARQL query endpoint | `http://localhost:3030/paddycultivation/query` |
| `FUSEKI_UPDATE_URL` | SPARQL update endpoint | `http://localhost:3030/paddycultivation/update` |

### Frontend — `frontend/.env`

| Variable | Description | Example |
|---|---|---|
| `VITE_API_BASE_URL` | Base URL of the backend API, **including** `/api` | `http://localhost:8000/api` |

Both projects load configuration with `python-dotenv` / Vite env loading. Real `.env` files are gitignored; only `.env.example` templates are committed.

---

## API Reference

Base URL: `http://localhost:8000`

### Dashboard, Records & Geography

| Method | Endpoint | Description | Query Parameters |
|---|---|---|---|
| GET | `/` | API welcome message | — |
| GET | `/api/health` | Health check (`{"status": "healthy"}`) | — |
| GET | `/api/dashboard/summary` | Latest national season summary | — |
| GET | `/api/dashboard/national-trends` | National production/yield/extent history sorted chronologically | — |
| GET | `/api/dashboard/top-districts` | Districts ranked by total production (MT) | `limit` (1–25, default 10), `season_id` (optional) |
| GET | `/api/dashboard/yield-ranking` | Districts ranked by average yield (kg/ha) | `limit` (1–25, default 10), `season_id` (optional) |
| GET | `/api/districts` | All districts with province and latest season summary | — |
| GET | `/api/districts/{district_id}` | District detail with records, irrigation records, and varieties | — |
| GET | `/api/records` | District paddy statistics records, newest season first | `district_id`, `season_id` (optional), `limit` (1–200, default 100), `offset` |
| GET | `/api/records/{record_id}` | Single district record with its irrigation breakdown | — |

### Irrigation, Seasons & Statistics

| Method | Endpoint | Description | Query Parameters |
|---|---|---|---|
| GET | `/api/irrigation` | Irrigation statistics by district and season | `district_id`, `season_id`, `irrigation_system_id` (optional), `limit` (1–300, default 100), `offset` |
| GET | `/api/irrigation/types` | Irrigation system types with aggregated statistics | `district_id`, `season_id` (optional) |
| GET | `/api/irrigation/compare` | Compare irrigation system types | `irrigation_system_ids` (comma-separated or repeated), `district_id`, `season_id` (optional) |
| GET | `/api/irrigation/{record_id}` | Single irrigation record | — |
| GET | `/api/seasons` | Cultivation seasons with national and district coverage | — |
| GET | `/api/seasons/{season_id}` | Season detail with national and district statistics | — |
| GET | `/api/statistics` | Combined national and district statistics | `season_id` (optional), `limit` (1–300, default 100), `offset` |
| GET | `/api/statistics/national` | National paddy statistics by season, newest first | `season_id` (optional) |
| GET | `/api/statistics/national/{season_id}` | National paddy statistics for a single season | — |
| GET | `/api/statistics/districts` | District paddy statistics | `district_id`, `season_id` (optional), `limit` (1–300, default 100), `offset` |

### Varieties, Semantic Search & Knowledge Graph

| Method | Endpoint | Description | Query Parameters |
|---|---|---|---|
| GET | `/api/varieties` | All paddy varieties with traits and sources | `district_id`, `grain_shape_id`, `pericarp_colour_id`, `min_maturity_days`, `max_maturity_days`, `min_yield_t_per_ha`, `max_yield_t_per_ha`, `recommended_for`, `search` (all optional) |
| GET | `/api/varieties/filters` | Available filter options and numeric ranges | — |
| GET | `/api/varieties/compare` | Compare varieties side by side | `variety_ids` (comma-separated or repeated, e.g. `At362,Bg252`) |
| GET | `/api/varieties/{variety_id}` | Single paddy variety | — |
| GET | `/api/semantic-search` | Ontology entity search with relevance scoring and facets | `q` or `query`, `entity_type` (optional), `limit` (1–100, default 20) |
| GET | `/api/semantic-search/suggestions` | Search suggestions for an ontology term | `q` or `query`, `entity_type` (optional), `limit` (1–25, default 10) |
| GET | `/api/semantic-search/schema` | Ontology classes and properties | `search` or `q` (optional) |
| GET | `/api/semantic-search/discover/{entity_id}` | Entity types, properties and relationships | — |
| GET | `/api/graph` | Knowledge graph overview counts and property type breakdown | — |
| GET | `/api/graph/classes` | Ontology classes with parents, descriptions, instance and property counts | `search` (optional) |
| GET | `/api/graph/properties` | Ontology properties with domains, ranges and usage counts | `search`, `property_type` (optional) |
| GET | `/api/graph/individuals` | Knowledge graph individuals with types and relation counts | `type_id` or `class_id`, `search` (optional), `limit` (1–500, default 100), `offset` |
| GET | `/api/graph/relations` | Object-property relations between individuals | `property_id`, `source_id`, `target_id`, `search` (optional), `limit` (1–500, default 100), `offset` |
| GET | `/api/graph/visualization` | Graph nodes and edges for visualization | `mode` (`full`, `ontology`, `instances`; default `full`), `class_id` or `type_id`, `property_id`, `search` (optional), `limit` (1–500, default 200) |

**Response shapes**

- `DashboardSummary`: `season`, `production_mt`, `average_yield_kg_per_ha`, `harvested_extent_ha`, `sown_extent_ha`
- `NationalTrend[]`: `season`, `production_mt`, `average_yield_kg_per_ha`, `harvested_extent_ha`
- `DistrictRanking[]`: `district`, `production_mt`, `average_yield_kg_per_ha`, `harvested_extent_ha`

**Notes**

- If `season_id` is omitted, district rankings use the latest season found in the ontology. When supplied it must be a local season identifier matching `[A-Za-z0-9_]+`, e.g. `Maha_2024_2025` or `Yala_2023` (invalid values return `400`).
- Upstream Fuseki/database failures return `502` with a descriptive `detail`.

---

## Frontend Routes and Scripts

| Route | Page |
|---|---|
| `/` | Dashboard |
| `/analytics` | Analytics |
| `/districts` | Districts |
| `/varieties` | Rice Varieties |
| `/irrigation` | Irrigation |
| `/knowledge-graph` | Knowledge Graph |
| `/semantic-search` | Semantic Search |

| npm script | Purpose |
|---|---|
| `npm run dev` | Start the Vite dev server with HMR |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run ESLint |

The Vite config defines the `@` alias pointing to `frontend/src`, so imports like `@/components/...` resolve to `frontend/src/components/...`.

---

## Testing

Integration tests verify the Fuseki server, dataset access, SPARQL querying, ontology triple count, and resource retrieval. They require a running Fuseki instance with the ontology loaded and `Backend/.env` configured.

From the repository root:

```bash
pytest tests/test_fuseki.py -v
```

The tests read `FUSEKI_BASE_URL`, `FUSEKI_DATASET`, and `FUSEKI_QUERY_URL` from the backend settings.

Ontology-level evaluation is documented in the [technical document](#technical-document): consistency checking with the HermiT reasoner in Protégé, ontology quality assessment with OOPS!, and SPARQL query execution against the Fuseki endpoint.

---

## Data Sources

All statistics and variety facts are attributed inside the ontology:

- **Department of Census and Statistics (DCS):** paddy statistics for 2021 Yala, 2023 Yala, 2024/2025 Maha, and national figures (2017–2025).
- **Department of Agriculture (DOA) / RRDI:** rice variety characteristics for `At 362`, `Bg 252`, `Bg 300`, `Bg 350`, and `Bg 352`.

See [Docs/PaddyCultivationLK_Data_Sources.md](Docs/PaddyCultivationLK_Data_Sources.md) for the full table of links and conversion factors.
