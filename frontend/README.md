# Gioverse — AI GIS Platform (frontend)

React + TypeScript + Vite + Tailwind CSS 4 + MapLibre GL + Recharts + Lucide.

Professional UI for an AI-powered natural language GIS and remote sensing
platform: upload geographic datasets, ask spatial questions, review the
proposed workflow, execute it on the backend, explore results on an
interactive map, and export reports.

## Run

```bash
npm install
npm run dev      # http://localhost:5173 (proxies /api to http://localhost:8000)
npm run build    # type-check + production bundle
npm run lint
```

## Backend integration

All API calls go through `src/services/`. When `VITE_API_BASE_URL` is unset,
services serve clearly labelled mock data from `src/services/mock/` so the UI
can be developed without the FastAPI backend.

| Endpoint | Service |
| --- | --- |
| `POST /api/projects` | `services/projects.ts` |
| `POST /api/datasets/upload` (XHR progress) | `services/projects.ts` |
| `GET /api/datasets` | `services/projects.ts` |
| `POST /api/assistant/query` | `services/assistant.ts` |
| `GET /api/analysis/{id}` · `/results` | `services/analysis.ts` |
| `GET /api/maps/{id}` | `services/maps.ts` |
| `GET /api/reports/{id}` | `services/analysis.ts` |
| `POST /api/satellite/search` | `services/satellite.ts` |

Set `VITE_API_BASE_URL=/api` (dev proxy) or a full URL to talk to the real
API. Auth uses a bearer token from `localStorage` (`gioverse.token`).

## Structure

```
src/
  components/  layout · dashboard · datasets · maps · chat · analysis · reports · charts · common
  pages/       Dashboard, Projects, ProjectDetail, DataExplorer, Assistant,
               MapWorkspace, Satellite, Analysis, Reports, Settings, NotFound
  context/     active project provider
  services/    API client, per-resource services, mock backend
  data/        sample GeoJSON fixtures (clearly marked as sample in the UI)
  hooks/       useAsync, useTheme
  types/       shared domain types
  utils/       formatting, dataset helpers, cn()
```

## Notes

- No GIS computation runs in the frontend — the UI only renders results and
  workflow plans produced by the backend.
- Sample fixtures on the map and in analysis results are labelled as sample
  data; they are never presented as backend output.
- Heavy screens (map, satellite, analysis) are code-split with `React.lazy`.
