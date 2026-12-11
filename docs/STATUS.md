The MVP is done: all four phases of `docs/plan.md` are built, tested and checked by hand in Chrome.

## Before you start

You need, once per computer:

- Node.js 24 or later: https://nodejs.org
- uv: https://docs.astral.sh/uv/getting-started/installation/ (it installs Python 3.12 for you)
- Google Chrome, for the end-to-end tests

Then, once, in the repo folder: `npm install`

## Run it

`npm run dev`, then open http://localhost:5173.

The first start creates the database, `backend/data/accountable.db`, and fills it with sample data built around today's date. Every change is saved straight away and is still there after a restart. Stop the app with Ctrl+C. The app needs no internet connection.

If you change backend code, stop the app and start it again. Frontend changes show up by themselves.

## Reset it

`npm run seed` puts the sample data back and throws away every change. It works while the app is running; refresh the browser afterwards.

## Test it

`npm test` runs every test and fails if any test fails:

1. 62 backend tests (pytest)
2. the frontend type check, then 73 frontend unit tests (Vitest)
3. 24 end-to-end tests in Google Chrome (Playwright). They start their own copy of the app on ports 8001 and 5174, on their own database, so they work while `npm run dev` is running and never touch your data. A test fails if the browser console shows any error or warning, or if the app asks for anything from the internet.

## What's in it

- **Dashboard:** today's date; expected revenue, open pipeline and revenue won this month; open value by stage; revenue won and deals won by month; the sales funnel; follow-ups (overdue and the next 7 days) with a box to tick each one done; and the last 10 things that happened. Each chart has a Table view.
- **Pipeline:** drag deals between stages and up and down a column. Totals change the moment a card drops. Won and Lost sit apart on the right. Each column has "+ Add deal". Late deals show a red tag.
- **Organizations, Contacts and Deals:** tables with search, sorting by any heading, add, edit and delete. Delete asks first and says what happens to linked records. Contacts filter by status.
- **Record pages:** each organization, contact and deal has a page with its linked records. Contact and deal pages have a timeline and "Log activity".
- **Search** in the top bar finds any organization, contact or deal by name.

## Good to know

- The database is in a OneDrive folder. If you see "database is locked" errors, pause OneDrive syncing or move the repo out of OneDrive.
- It runs on your computer only, for one person: there is no sign-in yet. Supabase sign-in and hosting on Render come later (see `docs/TECH_STACK.md`).
- It is built for a desktop browser, in light mode.
- The brand's stage colors are hard to tell apart for some color-blind readers (Coral and Marigold, and Sea Mist reads as grey). So stages always carry their name too, and every chart has a Table view.

## How it was built

- Planning: `docs/intent.md`, `docs/spec.md`, `docs/plan.md`. Design: mockup B (`docs/mockups/mockup-b-topbar.html`).
- Phase 1: the FastAPI backend in `backend/app/` and the sample data.
- Phase 2: the React frontend in `frontend/`: top bar, tables, record pages, activities.
- Phase 3: the pipeline board (dnd-kit) and the dashboard charts (Recharts).
- Phase 4: polish against mockup B and `docs/BRAND.md`; no console errors or warnings; works offline; checked from a fresh copy of the repo with `npm ci`, `npm test`, a full run-through of every screen and action, a restart, and `npm run seed`.
