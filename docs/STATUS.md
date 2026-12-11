The MVP is done: all four phases of `docs/changes/mvp/plan.md` are built, tested and checked by hand in Chrome.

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

1. 66 backend tests (pytest)
2. the frontend type check, then 75 frontend unit tests (Vitest)
3. 28 end-to-end tests in Google Chrome (Playwright). They start their own copy of the app on ports 8001 and 5174, on their own database, so they work while `npm run dev` is running and never touch your data. A test fails if the browser console shows any error or warning, or if the app asks for anything from the internet.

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

## Review of the `mvp` branch (Dec 11, 2026)

The branch was reviewed against `main` for bugs, security, and a match to `docs/spec.md` and `docs/changes/mvp/plan.md`. No security issues were found. These issues were found, and all of them are now fixed:

- **Important: clearing a Won deal's close date dropped its revenue from the dashboard.** An edit could save a Won or Lost deal with no close date, and the dashboard only counts won deals that have one. Now a Won or Lost deal always keeps a close date: a blank one keeps the date it had, or takes today's. When you edit a Won or Lost deal, the form asks for a close date. A new Won or Lost deal can leave it blank to take today's.
- **Nit: a reopened deal showed as Late at once.** Moving a deal out of Won or Lost kept the date it closed on, which is usually in the past. Now reopening clears the close date, on the pipeline and in the form, unless the same edit types a new one.
- **Nit: a blank probability in the edit form kept the old figure.** The field's placeholder showed the stage's probability, but saving kept the deal's old one. Now a blank probability saves the stage's probability, as the placeholder says.
- **Nit: two code paths for a stage change.** The plan asks for one `change_stage()` used by both the edit form and the pipeline. Both now go through `change_stage()` in `backend/app/deals_logic.py`.
- **Nit: a bad id in a record's address showed an error.** An address such as `/deals/abc` asked the API anyway, got an error back and retried twice. Now it shows "Not found" straight away.

A second review of the branch with those fixes found no Important issues and two nits, both now fixed:

- **Nit: this file said the form always asks for a close date on Won and Lost deals.** It only does when editing one; the wording above is corrected.
- **Nit: a probability typed while changing stage was lost if it equalled the old one.** The backend guessed whether the probability had been typed by comparing it with the old one, so changing a 55% Proposal deal to Negotiation and typing 55 saved 70%. The close date was guessed the same way. Now the edit form's probability and close date are saved as sent, since the form already shows the new stage's figures unless you type your own. A blank probability still takes the stage's, Won and Lost still take 100% and 0%, and the pipeline still sets them by itself.

## Docs layout (Dec 11, 2026)

`docs/spec.md` now describes the whole product as it stands and is the first thing to read. Each change keeps its `intent.md` and `plan.md` in `docs/changes/<branch name>/`; the MVP's are in `docs/changes/mvp/`. No code changed.

## How it was built

- Planning: `docs/changes/mvp/intent.md`, `docs/spec.md`, `docs/changes/mvp/plan.md`. Design: mockup B (`docs/mockups/mockup-b-topbar.html`).
- Phase 1: the FastAPI backend in `backend/app/` and the sample data.
- Phase 2: the React frontend in `frontend/`: top bar, tables, record pages, activities.
- Phase 3: the pipeline board (dnd-kit) and the dashboard charts (Recharts).
- Phase 4: polish against mockup B and `docs/BRAND.md`; no console errors or warnings; works offline; checked from a fresh copy of the repo with `npm ci`, `npm test`, a full run-through of every screen and action, a restart, and `npm run seed`.
