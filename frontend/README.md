# EcoVision AI frontend

A React and TypeScript application for exploring waste classification, object detection and the project's research. The seven pages include interactive examples, documentation and results from research snapshot `7087a78`.

## Run locally

Install Node.js 24 or newer with npm. The research validation script uses native TypeScript imports. From the repository root on a branch containing this frontend, run

```sh
cd frontend
npm ci
npm run dev
```

Open the local URL printed by Vite. Stop the server with Ctrl+C. On Windows, use `npm.cmd` if PowerShell blocks the npm script. Run the remaining commands from `frontend/`.

## Live inference

Follow the [backend setup](../README.md#run-ecovision-locally) first. Vite proxies /api to FastAPI on 127.0.0.1:8000 during development and preview. Classification and detection send the selected JPEG, PNG or WebP as multipart field file with a 30-second timeout. In production route /api to FastAPI before the SPA fallback. Set VITE_CLASSIFICATION_URL or VITE_DETECTION_URL before building only to override these routes. Values are public.

## Check and preview

```sh
npm run typecheck
npm run lint
npm run validate:research
npm run build
npm run preview
```

The build also runs typecheck. Open the preview URL printed by Vite to check the production bundle. For deployment, serve `dist/` at the site root and route unknown application paths to `index.html` so direct visits and refreshes work. Serve static assets, including `/reports/`, as files.

## Research sources

The typed datasets live in `src/data/research.ts` and `src/data/detectionResearch.ts`. Check updates against the [pinned research reports](https://github.com/Umairmasood08/AI-Waste-Classification/tree/7087a78/reports). Keep standalone test scores, fixed detection tests and validation-only optimization separate. The validation command checks metric consistency, split counts and figure availability.
