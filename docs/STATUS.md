Phase 1 of `docs/plan.md` is done: the backend, the sample data and the commands. There is no screen yet; that's Phase 2.

## Prerequisites

- Node.js 24 or later: https://nodejs.org
- uv: https://docs.astral.sh/uv/getting-started/installation/ (it installs Python 3.12 for you)
- Google Chrome, for the end-to-end tests (from Phase 2)

Then, once, in the repo folder: `npm install`

## Commands

- `npm run dev` starts the API at http://localhost:8000. Try http://localhost:8000/api/dashboard. The first start creates `backend/data/accountable.db` and fills it with sample data.
- `npm run seed` resets the database to the sample data.
- `npm test` runs every test. For now that's the 60 backend tests.

The database is in a OneDrive folder. If you see "database is locked" errors, pause OneDrive syncing or move the repo out of OneDrive.

## Done so far

- Planning: `docs/intent.md` (agreed), `docs/spec.md` (concerns accepted), `docs/plan.md` (four phases). Design: mockup B (`docs/mockups/mockup-b-topbar.html`). Mockups A and C stay in `docs/mockups/` for reference.
- Phase 1: FastAPI backend in `backend/app/`, with every API route in the spec, the delete rules, stage moves with probabilities and card order, timelines, the dashboard figures and sample data built relative to today. Tests are in `backend/tests/`.
