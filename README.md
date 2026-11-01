# 365 Goal Workbook

A guided planning workbook with device autosave, authenticated account sync, saved-version recovery and private PDF/Word downloads.

The existing Sites project and access policy are retained in `.openai/hosting.json`. Browser source is under `public/`; `app/route.ts` serves its HTML shell. `server/workbook-api.ts` enforces user ownership for D1 records and R2 files. The immutable schema migration is under `drizzle/`.

Checks: `node --experimental-strip-types tests/workbook-api.mjs` and `node tests/sync.mjs`. Build and publish through the Sites workflow. Local preview authentication is deliberately not mocked on managed Linux; unauthenticated preview API requests return 401.

Vercel uses `vercel.json` and `node scripts/build-vercel.mjs` to package the existing HTML document and browser assets with the Build Output API. It needs no dependency installation. This deployment supports device-local writing; account sync, saved history and server-stored downloads still require the Sites authentication, D1 and R2 backend. The Vercel API returns an explicit unavailable response rather than accepting unverified identity headers.
