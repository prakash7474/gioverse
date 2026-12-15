# ReqForge — Requirement Engineering Platform

Turn a project brief into an approved Software Requirements Specification (SRS): roles & permissions, functional and non-functional requirements, a domain model, business rules, risks, and assumptions — with AI-assisted discovery that suggests but never confirms requirements on your behalf.

## Quick start

```bash
# 1) Backend (port 4000)
cd server
npm install
cp .env.example .env        # defaults work as-is (SQLite)
npm run db:push             # create tables from schema
npm run db:seed             # demo user + MediBook project
npm run dev

# 2) Frontend (port 5173, /api proxied to :4000)
cd ..
npm install
npm run dev
```

Demo login: **demo@reqforge.dev** / **Demo1234!**

## What you can do

- **Auth** — register, login, logout, update profile, change password (JWT, bcrypt-hashed passwords).
- **Dashboard** — total / in-progress / completed / pending-approval counts, recent projects, activity feed.
- **Project wizard** — name, description, problem statement, target audience, objectives, expected outcomes, tech preferences, constraints (persisted; editable later). Archive/restore supported.
- **AI Discovery** — runs a requirements analyst over the brief: clarifying questions (deduped across runs, previous answers carried over), suggested features/risks/assumptions/ambiguities. Accepting a suggestion creates only a *proposed* record — never confirmed.
- **Roles & Permissions** — responsibilities, permissions and module access from a catalog, plus restrictions; includes a permission matrix and an editable catalog of permissions/modules.
- **Requirements** — functional (title, module, role, priority, acceptance criteria, dependencies, status) and non-functional (security, performance, scalability, availability, reliability, maintainability, usability, accessibility, observability) with measurable metric + target.
- **Domain Discovery** — entities with attributes, relationships, ownership, lifecycle, persistence (logical / persisted / external).
- **Business Rules** — validation, authorization, data, workflow, state, exception, integrity rules with enforcement notes.
- **Risk & Dependency Analysis** — category, severity, likelihood, mitigation, owner; plus a tracked assumptions register (unverified / verified / invalidated) and open questions routed through Discovery.
- **SRS Generator** — 16-section specification generated from the live inventory (proposed/assumed items clearly labeled, never presented as confirmed). Preview, edit individual sections, regenerate selected sections, submit for review, approve, and export **PDF** or **Markdown**. Editing an approved document reopens it for review.

## Phase 2 — Database architecture

Phase 2 extends the same application (same auth, projects, audit log and UI kit). It turns the approved Phase 1
inventory into a validated physical PostgreSQL design.

Open **Database Design** in the sidebar, pick a project, and work through the 13 sections:

1. **Overview** — completion checklist, statistics, validation status, AI architect suggestions.
2. **Requirement Import** — reads approved FRs/NFRs, rules, roles, constraints and the domain inventory; shows the review gate, missing information and candidate entities. Import is refused (409) until at least one requirement is confirmed/approved or an SRS version is approved, and it never deletes existing Phase 1 data.
3. **Domain Entities** — core/supporting/associative/value-object/reference/external entities with purpose, persistence, lifecycle, requirement traceability, plus duplicate merging.
4. **Attribute Designer** — type, length/precision, PK/FK/unique/nullable, default, enum values, sensitivity and descriptions; PostgreSQL type mapping shown inline.
5. **Relationship Designer** — cardinality, optionality, ownership, referential behaviour (cascade/restrict/set null/no action); uncertain relationships are flagged for review.
6. **ER Diagram** — interactive SVG rendered from the saved model: drag nodes (positions persist), pan, zoom, conceptual/logical/physical levels, create relationships, export **SVG/PNG**.
7. **Database Schema** — generate tables from entities (adds primary keys, FK columns from relationships and junction tables for many-to-many; skips logical/value-object/external entities), then edit tables and columns.
8. **Normalization** — per-table 1NF/2NF/3NF/BCNF findings with explanation, suggested correction and impact, plus over-normalization/denormalization notes. Advisory only: accept or reject, never auto-applied.
9. **Indexes & Constraints** — reasoned index suggestions (FKs, lookup columns, ordering, partial indexes) you apply individually, plus key/nullability/constraint checks.
10. **SQL Generator** — PostgreSQL DDL: enum types, dependency-ordered `CREATE TABLE`, deferred `ALTER TABLE … FOREIGN KEY` (safe for cycles), indexes. Copy/download, plus a migration preview diffing two saved versions (destructive statements are marked and never executed).
11. **Documentation** — 17-section database document with Markdown and PDF export.
12. **Version History** — immutable snapshots with title/change description, comparison (added/removed entities, modified attributes, relationship and column changes) and restore-into-new-draft.
13. **Approval** — approval is blocked (422) while blocking validation errors exist; approved versions are frozen.

AI assistance sends only structured model data to the configured provider, keeps every output as a *proposal*, explains the rationale, maintains requirement traceability and never auto-approves or overwrites user edits.

> Note: the application's own datastore is SQLite locally (see **Database**), while the generated DDL targets PostgreSQL as specified. ReqForge never executes generated SQL against a database.

## AI provider

- Set `OPENAI_API_KEY` (and optionally `OPENAI_BASE_URL`, `AI_MODEL`) in `server/.env` to use any OpenAI-compatible model. Keys are read only by the backend and never sent to the browser or shipped in the frontend bundle.
- Without a key, a built-in local analyst (`server/src/ai/heuristic.ts`) produces deterministic, brief-grounded discovery output so the platform works offline. If the LLM call fails or returns malformed JSON, the local analyst takes over (`AI_PROVIDER=auto|openai|heuristic`).

## Database

Prisma + SQLite by default (`server/prisma/dev.db`, zero external services). To use PostgreSQL: set the datasource provider in `server/prisma/schema.prisma` to `postgresql`, set `DATABASE_URL` accordingly (see `server/.env.example`), then `npm run db:migrate`. The schema avoids provider-specific features (no enums/arrays/native JSON) so the switch is data-safe. Local `.db` files are git-ignored.

## Tests

```bash
cd server && npm test   # 58 tests: auth, account, workflow, SRS, Phase 2 database architecture, domain/rules/risks, documents, reads
```

## API (all under `/api`, success envelope `{data}`, errors `{error:{message,code,details}}`)

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET/PATCH /auth/me`, `POST /auth/change-password` |
| Dashboard | `GET /dashboard` |
| Catalog | `GET /catalog` |
| Projects | `GET/POST /projects`, `GET/PATCH /projects/:projectId`, `POST /projects/:projectId/archive`, `POST /projects/:projectId/restore`, `GET /projects/:projectId/audit` |
| Discovery | `GET /projects/:projectId/discovery`, `POST …/discovery/run`, `PATCH …/discovery/questions/:questionId`, `POST …/discovery/suggestions/:suggestionId/accept`, `POST …/discovery/suggestions/:suggestionId/dismiss` |
| Roles | `GET/POST /projects/:projectId/roles`, `PATCH/DELETE …/roles/:roleId` |
| Requirements | `GET/POST /projects/:projectId/requirements/functional`, `PATCH/DELETE …/functional/:requirementId`; same shape under `/nonfunctional` |
| Domain | `GET/POST /projects/:projectId/domain`, `PATCH/DELETE …/domain/:entityId` |
| Rules | `GET/POST /projects/:projectId/rules`, `PATCH/DELETE …/rules/:ruleId` |
| Risks | `GET /projects/:projectId/risks`, `POST/PATCH/DELETE …/risks/risks[/:riskId]`, `POST/PATCH/DELETE …/risks/assumptions[/:assumptionId]` |
| Database (Phase 2) | `GET …/database/overview`, `GET/POST …/import`, `GET/POST …/entities`, `PATCH/DELETE …/entities/:entityId`, `POST …/entities/merge`, `GET …/diagram?level=`, `POST …/diagram/positions`, `GET/POST …/relationships`, `PATCH/DELETE …/relationships/:id`, `GET/POST …/tables`, `POST …/tables/generate`, `PATCH/DELETE …/tables/:tableId`, `GET …/analysis`, `POST …/normalization/review`, `GET …/sql`, `GET …/migration?fromVersion=&toVersion=`, `GET …/docs[/markdown|/pdf]`, `GET/POST …/versions`, `GET …/versions/compare`, `GET …/versions/:id`, `POST …/versions/:id/submit|approve|restore`, `GET …/suggestions`, `POST …/suggestions/run`, `POST …/suggestions/:id/accept|dismiss` (all under `/projects/:projectId/database`) |
| SRS | `GET /projects/:projectId/documents`, `GET …/documents/versions`, `GET …/documents/:documentId`, `POST …/documents/generate`, `PATCH …/documents/:documentId/sections/:key`, `POST …/documents/:documentId/regenerate`, `POST …/documents/:documentId/submit`, `POST …/documents/:documentId/approve`, `GET …/documents/:documentId/export/markdown`, `GET …/documents/:documentId/export/pdf` |

All project-scoped routes check ownership (404 if the project doesn't exist, 403 if it belongs to another user). The API is rate-limited, helmet-secured, CORS-restricted to the frontend origin, and every mutation is audit-logged.
