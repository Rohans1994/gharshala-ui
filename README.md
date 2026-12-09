# gharshala-ui

React 19 + Vite + Tailwind web app for GharShala. It contains **no secrets and no database access** — every
data operation is an HTTP call to `gharshala-backend`.

## Quick start

```bash
cp .env.example .env.local   # defaults work for local dev
npm install
npm run dev                  # http://localhost:3000, /api proxied to http://localhost:4000
```

Start the backend first (`../gharshala-backend`, `npm run dev`).

| Script | Purpose |
|---|---|
| `npm run dev` | Vite dev server with `/api` proxy |
| `npm run build` / `npm run preview` | Production build to `dist/` / preview it |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Timetable engine tests |

## Environment

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `/api/v1` | Backend base URL. Use a full URL (e.g. `https://api.gharshala.in/api/v1`) when deployed separately; add the UI origin to the backend's `CORS_ORIGINS`. |
| `VITE_API_TIMEOUT_MS` | `30000` | Request timeout |
| `VITE_DEV_API_PROXY_TARGET` | `http://localhost:4000` | Dev proxy target |

Anything prefixed `VITE_` ships to the browser — never put keys here.

## Structure

```
src/
  App.tsx, main.tsx
  components/            screens & UI components
  config/env.ts          runtime config (API base URL)
  lib/api/               API layer — the only place that performs network calls to the backend
    client.ts            fetch wrapper: base URL, bearer token, { data } / { error } envelopes, ApiError, timeouts
    tokenStore.ts        per-role access tokens (parent: localStorage; portals: memory) + auth-expired event
    types.ts, constants.ts
    auth.ts parents.ts content.ts lessons.ts tutors.ts activities.ts admin.ts notifications.ts
    index.ts             barrel — components import from 'lib/api/index.ts'
  lib/pincodeApi.ts      PIN code lookup (via backend proxy)
  engine/                pure timetable / lesson-test logic (runs client-side)
  data/, i18n/           static catalogs and translations
```

## URLs & routing

Every screen has a real URL (`src/lib/router.ts`, History API): navigation updates the address bar,
browser Back/Forward work, and links can be shared or reloaded.

| Path | Page |
|---|---|
| `/` | Landing |
| `/why-homeschooling`, `/which-board`, `/homeschooling-challenges`, `/curriculum-map`, `/nios-centres`, `/faqs` | Public content |
| `/readiness-check`, `/readiness-check/results` | 10-Q readiness check and report |
| `/parent/login` · `/parent/account` · `/parent/consent` · `/parent/children` | Parent auth & onboarding |
| `/dashboard` · `/dashboard/{tests,courses,community,exchange,workshops,activities,tutors,progress}` | Family dashboard tabs |
| `/tutor/{login,dashboard,account}` | Tutor portal |
| `/activity-provider/{login,dashboard,account}` | Activity provider portal |
| `/admin/{login,dashboard}` | Admin portal |

Protected pages redirect to the matching login when signed out; pages a signed-in role cannot see
redirect to that role's dashboard; unknown paths go to `/`. Redirects replace the history entry.

**Hosting:** configure the web server/CDN to serve `index.html` for any path that is not a file
(SPA fallback), e.g. Netlify `/* /index.html 200`, Vercel `rewrites`, nginx `try_files $uri /index.html`.
The Vite dev server and `vite preview` already do this.

When the backend rejects a token (expired / revoked), `client.ts` clears it and dispatches
`gharshala:auth-expired`; `App.tsx` listens via `onAuthExpired` and returns the user to sign-in.
