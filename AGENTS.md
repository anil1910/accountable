# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: what the product is and does today. Read this first.
- `docs/TECH_STACK.md`: the stack
- `docs/BRAND.md`: the look, for UI work
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: how changes are reviewed

## Changes

Each change has its own folder, `docs/changes/<branch name>/`, holding its `intent.md` (what the change is for) and `plan.md` (how it gets built). For example, the first build is in `docs/changes/mvp/`.

Only read the current change's folder: the one named after the branch you're on. The other folders are history, and `docs/spec.md` already describes what they built.

When you finish a piece of work, update `docs/STATUS.md`, and update `docs/spec.md` if the change altered what the product does.

## Testing

Run `npm test` before calling any work done, and fix failures until it passes. It runs every test in order and stops with a failure if any test fails:

1. `npm run test:py`: backend unit tests (pytest, `backend/tests/`)
2. `npm run test:unit`: the frontend type check (`tsc`), then frontend unit tests (Vitest, `frontend/src/**/*.test.ts`)
3. `npm run test:e2e`: end-to-end tests (Playwright in Google Chrome, `e2e/`). They start their own API and frontend on ports 8001 and 5174 with their own database, so they run beside `npm run dev` and never touch your data. A test fails if the browser console logs an error or a warning.

New work comes with its tests in the matching suite.
