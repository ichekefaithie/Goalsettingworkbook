# Contributing to The Book of My Life

This repository is a book-inspired planning and reflection app. Contributions to the original software are welcome; the underlying workbook content is credited to Dr. Faith Mba and is not offered under the software license.

## Development

Fork the repository and create a branch for one focused change. Use Node.js 22.13 or newer. For the device-local edition run `node scripts/build-vercel.mjs` and serve `.vercel/output/static` with a local HTTP server, as explained in the README.

Before opening a pull request, run:

```bash
node --experimental-strip-types tests/workbook-api.mjs
node tests/sync.mjs
node tests/story.mjs
node scripts/build-vercel.mjs
```

For UI changes, check mobile and desktop, keyboard interaction, and reduced motion. Changes to persistence must preserve existing answer paths and year-specific data. Add tests for sync conflicts, ownership checks or export behavior when relevant. The account backend relies on trusted hosting authentication; do not add a bypass or accept identity headers from arbitrary clients.

## Pull requests

Open an issue first for substantial changes. Describe the problem, solution and verification steps. Use invented example answers rather than real personal reflections. Do not commit credentials or private files. Report vulnerabilities privately rather than publishing exploit details in an issue.

Only submit material you have the right to share. Original code contributions are offered under MIT; do not add or relicense third-party prompts, fonts or illustrations without permission. Be constructive and respectful in discussion.
