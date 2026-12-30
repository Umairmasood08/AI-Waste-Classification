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

## Demo mode and optional integration

**FastAPI integration is pending.** The default demos require no backend, Python installation, weights or credentials.

- Classification accepts one nonempty JPEG, PNG or WebP up to 10 MiB. Choose a standard or low-confidence example. The simulated result is independent of the uploaded photo.
- Detection accepts the same formats for local preview. Run the sample demo to inspect a separate photo with hand-placed boxes, or choose the no-detections example. Demo uploads stay in the browser.

Leave the following settings blank or unset for demos. To connect a compatible service, put its full endpoint URL in the corresponding entry in `.env.local` and restart Vite or rebuild.

```dotenv
VITE_CLASSIFICATION_URL=
VITE_DETECTION_URL=
```

Each configured page defaults to live mode. Running live inference sends the selected image to that endpoint. Vite embeds these values in browser code, so never include secrets. The client posts multipart form data with a `file` field and a 30-second timeout. See `src/services/` for client validation. No server routes are assumed.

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
