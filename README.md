# The Book of My Life

A digital, year-by-year reflection and goal-planning workbook. The book-inspired interface is designed for comfortable writing on a phone or desktop, with reusable annual volumes and a reading view that compiles completed reflections.

**[Try the live workbook](https://lifeinreview.vercel.app)** · [Report an issue](https://github.com/ichekefaithie/Goalsettingworkbook/issues) · [Contributing](CONTRIBUTING.md)

## Features

- A library of yearly volumes with personal titles, cover colours and saved reading positions.
- Reflection, life planning, goals, milestones, weekly reviews and monthly resets.
- Device-local autosave, reading and writing views, and backup/export tools.
- Browser-based PDF and editable Word document generation.
- Optional account sync, revision recovery and private stored downloads on the supported authenticated hosting backend.

## Run the device-local edition

Use Node.js 22.13 or newer.

```bash
git clone https://github.com/ichekefaithie/Goalsettingworkbook.git
cd Goalsettingworkbook
node scripts/build-vercel.mjs
python3 -m http.server 8000 --directory .vercel/output/static
```

Visit http://localhost:8000. The packaging script creates static browser assets and requires no dependency installation for this edition. The simple local HTTP server does not implement the account API.

For Vercel deployment, use the included `vercel.json`. The account API intentionally reports that the backend is unavailable in the Vercel edition. Account sync, saved-version history and server-stored downloads require the authenticated Sites environment with D1 and R2 bindings. Do not expose the backend directly or trust client-supplied identity headers.

## Development checks

```bash
node --experimental-strip-types tests/workbook-api.mjs
node tests/sync.mjs
node tests/story.mjs
node scripts/build-vercel.mjs
```

The full hosted application uses the existing Sites build workflow; its package manifest specifies pnpm and Vinext. Local preview does not mock authenticated identity.

| Area | Location |
| --- | --- |
| HTML shell | `app/index-document.ts` |
| Workbook and book UI | `public/app.js`, `public/book.js`, `public/library.js`, `public/story.js` |
| Styles and exports | `public/style.css`, `public/exports.js` |
| Account synchronization | `public/sync.js`, `server/workbook-api.ts` |
| Database schema | `db/schema.ts`, `drizzle/` |

## Privacy

The device-local edition stores answers in the browser. Keep backups and avoid using a shared browser for private reflections. Account functionality must be deployed behind trusted authentication and ownership checks. See [CONTRIBUTING.md](CONTRIBUTING.md) before modifying storage or identity handling.

## Credits and license

The workbook is adapted from *365-Day Goal System*, credited in the project to Dr. Faith Mba. The MIT license covers only original software owned by the repository author, not the source workbook, adapted prompts or third-party written content (even where embedded in code), illustrations, branding, fonts or other third-party assets. Those retain their existing rights and licenses. See [LICENSE](LICENSE) and the bundled font and vendor notices. No permission to redistribute the underlying workbook is implied.

Contributions to software, accessibility, tests and documentation are welcome.
