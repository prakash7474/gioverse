<p align="center">
  <img src="frontend/public/banner.svg" alt="ReqForge — Requirement Engineering Platform" width="100%"/>
</p>

<p align="center">
  <strong>Turn a project brief into an approved Software Requirements Specification.</strong><br/>
  Roles &amp; permissions · Functional &amp; non-functional requirements · Domain model · Business rules · Risks ·
  AI-assisted discovery · Database architecture · Export-ready SRS
</p>

<p align="center">
  <a href="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white"><img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white" alt="React 19"/></a>
  <a href="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white"><img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" alt="TypeScript"/></a>
  <a href="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white"><img src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white" alt="Express 5"/></a>
  <a href="https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white"><img src="https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white" alt="Prisma 6"/></a>
  <a href="https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white"><img src="https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4"/></a>
  <a href="https://img.shields.io/badge/tests-58%20passed-brightgreen"><img src="https://img.shields.io/badge/tests-58%20passed-brightgreen" alt="58 tests passing"/></a>
  <a href="https://img.shields.io/badge/AI-OpenAI%20%2B%20local%20fallback-863bff"><img src="https://img.shields.io/badge/AI-OpenAI%20%2B%20local%20fallback-863bff" alt="AI provider with local fallback"/></a>
</p>

---

## Why ReqForge?

Requirements engineering is where projects succeed or fail — yet most teams still chase requirements across
spreadsheets, wikis and chat threads. **ReqForge** gives the whole workflow one home:

- 🧭 **AI discovery that knows its place** — a requirements analyst interviews your brief, dedupes questions
  across runs and carries your answers forward. Accepting a suggestion creates only a *proposed* record;
  **nothing becomes confirmed without a human.**
- 📄 **A living SRS** — a 16-section specification generated from the live inventory, editable section by
  section, with submit → review → approve workflow and **PDF / Markdown export**.
- 🗄️ **Phase 2 database architecture** — import approved requirements, model entities and relationships,
  render an interactive ER diagram, generate physical tables, review normalization findings, emit
  dependency-ordered **PostgreSQL DDL**, snapshot versions and approve immutable releases.
- 🔐 **Built for teams** — JWT auth, ownership-scoped projects, a permission catalog, audit log on every
  mutation, rate limiting and helmet hardening.

## Highlights

| Phase 1 — Requirements | Phase 2 — Database Architecture |
|---|---|
| Project wizard with problem statement, objectives & constraints | Requirement import behind a review gate (409 until deliverables are approved) |
| Clarifying questions & suggested features/risks/assumptions | Entities, attributes, relationships with cardinality & referential behaviour |
| Roles & permissions from an editable catalog | Interactive ER diagram — drag, pan, zoom, 3 levels, SVG/PNG export |
| Functional (FR-00N) & non-functional (NFR-00N) requirements | Table generation, indexes, constraints & reasoned index suggestions |
| Domain entities, business rules, risks & assumptions register | 1NF/2NF/3NF normalization findings — advisory, never auto-applied |
| 16-section SRS: preview, edit, regenerate, approve, export | PostgreSQL DDL generator, migration diff, version snapshots & approval |

## Architecture

```mermaid
flowchart TB
    subgraph client["Frontend — React 19 + Vite (port 5173)"]
        UI["ReqForge SPA<br/>Dashboard · Projects · Discovery · Requirements<br/>SRS Library · Database Designer · Settings"]
    end

    subgraph server["Backend — Express 5 (port 4000)"]
        API["REST API /api<br/>JWT auth · Zod validation · rate limits · audit log"]
        AI["AI layer<br/>OpenAI-compatible provider or local heuristic analyst"]
    end

    DB[("Prisma ORM<br/>SQLite (dev) · PostgreSQL (prod)")]

    UI -- "GET / POST /api  (dev proxy)" --> API
    API --> AI
    API --> DB

    style client fill:#161129,stroke:#863bff,color:#ece9f8
    style server fill:#0f1a2e,stroke:#47bfff,color:#ece9f8
    style DB fill:#111827,stroke:#6b7280,color:#f9fafb
```

## Tech stack

| Layer | Choice |
|---|---|
| UI | React 19 · TypeScript · Vite · Tailwind CSS 4 · lucide-react |
| API | Express 5 · Zod validation · helmet · CORS · express-rate-limit |
| Data | Prisma 6 — SQLite locally, PostgreSQL in production (schema is provider-agnostic) |
| Auth | JWT (7 d) · bcrypt-hashed passwords · ownership checks on every project route |
| AI | Any OpenAI-compatible endpoint (`OPENAI_API_KEY`, `OPENAI_BASE_URL`, `AI_MODEL`) with a built-in deterministic fallback |
| Tests | Vitest + Supertest — **58 integration & unit tests**, sequential against a throwaway SQLite DB |

## Quick start

Requires **Node.js 20+**.

```bash
git clone <repo-url> && cd gioverse

# ── 1) API (terminal A) ─────────────────────────────────────────────
cd frontend/server
npm install
cp .env.example .env          # defaults work as-is (SQLite, port 4000)
npm run db:push               # create tables
npm run db:seed               # demo user + MediBook project
npm run dev                   # → http://localhost:4000

# ── 2) Web app (terminal B) ─────────────────────────────────────────
cd frontend
npm install
npm run dev                   # → http://localhost:5173  (/api proxied to :4000)
```

Open **http://localhost:5173** and sign in with the seeded demo account:

> **demo@reqforge.dev** / **Demo1234!**

## Tests

```bash
npm test          # from the repo root — runs the full backend suite
```

```bash
cd frontend/server && npm test    # or directly: 58 tests across 11 files
```

The suite covers authentication & account flows, the end-to-end project → requirements → SRS workflow,
Phase 2 database architecture, domain/rules/risks, documents, and the read APIs — including validation
errors (400), auth (401), ownership (403) and conflict paths. The test script generates the Prisma client
automatically, so it works on a fresh clone.

## Repository layout

```
gioverse/
├── frontend/
│   ├── public/            # favicon, README banner
│   ├── src/               # React SPA — pages, components, services, hooks
│   └── server/            # Express API
│       ├── src/           # modules: auth, projects, discovery, requirements,
│       │                  # domain, rules, risks, documents, dbdesign, dashboard
│       ├── prisma/        # schema, migrations, seed
│       └── tests/         # 11 Vitest files (58 tests)
├── backend/docs/
│   └── phase-3-api/       # Phase 3 API design: architecture, contracts, ADRs, openapi.yaml
└── package.json           # root scripts (npm test → server suite)
```

## Documentation

| Document | What's inside |
|---|---|
| [`frontend/README.md`](frontend/README.md) | Full product guide, feature reference, complete API endpoint table |
| [`backend/docs/phase-3-api/`](backend/docs/phase-3-api/) | Phase 3 API design — architecture, resource inventory, contracts, auth & RBAC, ADRs, completion report |
| [`backend/docs/phase-3-api/openapi.yaml`](backend/docs/phase-3-api/openapi.yaml) | Machine-readable OpenAPI specification |

## Good to know

- **AI stays a proposal** — every AI output is labelled, traceable to its source and reversible; the local
  heuristic analyst keeps the platform fully usable offline (`AI_PROVIDER=auto|openai|heuristic`).
- **SQLite by default** — zero external services to run locally; switch the Prisma datasource to
  `postgresql` for production without schema changes.
- **Generated SQL is never executed** — ReqForge emits PostgreSQL DDL and migration previews for you to run.
- **Security** — keys stay server-side, every mutation is audit-logged, project routes enforce ownership
  (403/404), and the API is rate-limited and helmet-secured.

---

<p align="center">
  <img src="frontend/public/favicon.svg" width="42" alt="ReqForge logo"/><br/>
  <sub>ReqForge · built with React, Express &amp; Prisma · ISC licensed</sub>
</p>
