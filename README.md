# GraphLens — AI-Assisted Knowledge Graph Explorer

**See what breaks before you change it.**

GraphLens is an enterprise knowledge graph explorer and impact analysis workbench for legacy systems. It enables developers, architects, and business stakeholders to visually explore system dependencies, ask questions in plain English, run deterministic blast-radius impact analyses, and connect either to a live **Neo4j** database or an uploaded **JSON** dataset.

---

## Architecture & Tech Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS 4, Redux Toolkit, RTK Query, Cytoscape.js, `cytoscape-fcose`, Lucide Icons
- **Backend:** Node.js, Express 5, Zod, Multer, `cookie-parser` with HMAC-SHA256 signed HTTP-only sessions
- **Graph Database:** Neo4j 5 via official `neo4j-driver` v6 (Bolt protocol, read-only transactions)
- **AI Integration:** Server-side Anthropic Claude SDK (`@anthropic-ai/sdk`) with schema-aware deterministic fallback when `ANTHROPIC_API_KEY` is not set

### Repository Layout

```text
GraphLens/
├── client/                  # React 19 + Vite 8 + Cytoscape.js SPA
├── server/                  # Express 5 API, Neo4j driver, Claude AI, Impact Engine
│   ├── src/data/            # 58-node / 131-edge demo banking dataset
│   ├── src/services/        # Cypher validator, in-memory Cypher engine, impact engine, Neo4j, Claude
│   ├── src/session/         # Signed HTTP-only cookie session store
│   └── tests/               # Vitest unit & Supertest API integration tests
├── shared/                  # Shared TypeScript domain contracts (GraphNode, GraphEdge, ImpactAnalysisResult)
├── sample-data/             # Sample JSON upload dataset for Data Sources testing
└── .env.example             # Environment variable template (no credentials)
```

---

## Key Capabilities

1. **Dashboard Overview:** Live metrics for Applications, Programs, Tables, Fields, Relationships, deterministic High-Risk Component rankings, Quick Actions, and recent activity feed.
2. **Interactive Graph Explorer (Cytoscape + fCoSE):** Distinct shapes and colors per component type, edge styling per relationship type, search, type filter, domain grouping, zoom/pan, expand/collapse neighbors, center selected node, highlight connected neighborhood, and Component Inspector.
3. **Natural Language Query:** Plain-English questions translated into validated **read-only Cypher**, executed against live Neo4j or the in-memory JSON/Demo engine, visualized in Cytoscape, and summarized in plain English.
4. **Deterministic Impact Analysis Engine:**
   - Traverses graph dependencies up to 4 hops by default (configurable 1–6 hops).
   - Separates **Affected Components** (downstream blast radius) and **Relied-On Components** (upstream dependencies) with full dependency paths and hop distances.
   - Calculates a deterministic integer **Risk Score** (`High >= 10`, `Medium 4–9`, `Low < 4`).
   - Uses Anthropic Claude (or transparent deterministic summary when offline) strictly to *explain* the deterministic results without altering the score.
5. **Dual Data Integration:**
   - **Demo Banking Dataset:** Included out of the box with **58 components** and **131 relationships** featuring `ACCOUNT.BALANCE`, `CUSTOMER.DATA`, and `Payment Processing Hub`.
   - **Live Neo4j:** Bolt connection testing, server-side session credentials, dynamic schema introspection, and read-only session execution (`session.executeRead`).
   - **JSON Upload:** Drag-and-drop Multer file upload with structural validation and flexible normalization (`nodes`/`edges`, `components`/`relationships`, Cytoscape `{ elements }`).

---

## Security Model

- All Neo4j credentials and Anthropic API keys live exclusively on the server (`.env` or signed server-side session store) and are never returned to the browser.
- Every Cypher query (AI-generated or user-entered) passes `validateReadOnlyCypher()` before execution:
  - Rejects `CREATE`, `MERGE`, `DELETE`, `DETACH`, `SET`, `REMOVE`, `DROP`, `ALTER`, `GRANT`, `DENY`, `REVOKE`, `LOAD CSV`, `FOREACH`, `CALL` procedures, and semicolon-chained statements.
  - Enforces bounded `LIMIT` and execution timeouts.
- Claude receives only dynamic schema labels/relationships or anonymized deterministic impact metadata—never source code or secrets.

---

## Setup & Running Locally

### 1. Prerequisites

- Node.js `>= 20` (tested on Node `v24.14.1`)
- npm `>= 10`
- *(Optional)* Neo4j 5 instance if connecting to a live graph database
- *(Optional)* Anthropic API key (`ANTHROPIC_API_KEY`) for Claude-powered NL-to-Cypher & explanations

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env` in the repository root:

```bash
cp .env.example .env
```

Edit `.env` to add your optional `ANTHROPIC_API_KEY`, `SESSION_SECRET`, and default Neo4j credentials if desired.

### 4. Start Development Servers

```bash
npm run dev
```

- Frontend Vite dev server: `http://localhost:5173`
- Backend Express 5 API server: `http://localhost:4000` (proxied at `/api`)

### 5. Production Build & Start

```bash
npm run build
npm start
```

---

## Testing Instructions

### Automated Test Suite (Vitest + Supertest)

Run unit and API integration tests:

```bash
npm test
```

Typecheck both `server` and `client` workspaces:

```bash
npm run typecheck
```

### End-to-End Manual Walkthrough

1. Start the app (`npm run dev`) and open `http://localhost:5173`.
2. **Explore Graph:** Observe the 58-node / 131-edge CoreBank knowledge graph rendered with Cytoscape fCoSE. Click `ACCOUNT.BALANCE` to inspect incoming/outgoing dependencies.
3. **Impact Analysis:** Click **Analyze Impact** in the right Component Inspector (or navigate to **Impact Analysis**). Verify deterministic **High Risk** classification, affected/relied-on counts, hop distances, dependency paths, and AI impact explanation. Click **Visualize Blast Radius in Graph** to isolate the subgraph.
4. **Natural Language Query:** Use the top search bar to run:
   - `What programs depend on ACCOUNT.BALANCE?`
   - `Which applications use CUSTOMER.DATA?`
   - `Show all tables connected to the payment application.`
   Verify the generated read-only Cypher badge, matched rows table, and highlighted graph visualization.
5. **Security Verification:** Navigate to **Settings**, click **Test Write Block** (`MATCH (n) DELETE n RETURN n`), and run it to confirm the server returns HTTP `403` and blocks write operations.
6. **JSON Upload:** Navigate to **Data Sources**, drag and drop `sample-data/treasury-subsystem.json`, and verify the graph updates dynamically. Click **Load Demo Banking Dataset (58 / 131)** to restore the banking dataset.
