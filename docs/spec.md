# Spec: Accountable

This is what Accountable is and does today. It is the authority on the product: when a change alters the product, it updates this file. The stack is in `docs/TECH_STACK.md` and the look is in `docs/BRAND.md`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

- **Users:** one salesperson, using it on their own computer every day. No other systems are involved.
- **Not in the product yet:** sign-in, user accounts or several users; a record of who did what; hosting beyond the computer it runs on; dark mode or a phone layout; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Records

| Record | Fields | Rules |
|---|---|---|
| Organization | name*, website, industry, notes | Has many contacts and many deals |
| Contact | name*, email, phone, job title, organization, status* (lead, qualified, customer) | New contacts start as lead. A lead is a contact with the lead status; there is no separate list of leads |
| Deal | name*, organization, main contact, stage*, value* (USD), probability (0–100), close date, position | A new deal starts with its stage's probability |
| Activity | type* (note, call, email), contact **or** deal*, description*, occurred at*, follow-up date, done | Exactly one of contact or deal |
| Stage change | deal, from stage, to stage, changed at | Created by the app, never by hand |

\* required

### Stages and probability

The six stages, in order, with their usual probability of close: New 5%, Qualified 20%, Proposal 40%, Negotiation 70%, Won 100%, Lost 0%. The stages are fixed.

- When a deal changes stage, it takes the new stage's probability. A probability set by hand stays until the next stage change. Leaving the probability blank in the deal form saves the stage's probability.
- In the deal form, a probability or close date typed while changing stage is saved as typed.
- Won and Lost deals are closed. Their probability is fixed at 100% or 0%, and they always have a close date (the day they closed).
- Moving a deal into Won or Lost on the pipeline sets its close date to today. In the form, a new Won or Lost deal can leave the close date blank to take today's; editing a Won or Lost deal asks for one, and a blank one keeps the date it had.
- Dragging a deal out of Won or Lost reopens it with that stage's probability and clears its close date. In the form, reopening clears it too, unless the same edit types a new one.
- Every stage change, from the form or the pipeline, is logged as a stage change.

### Status rules

- A deal is **late** when it is open and its close date is before today.
- A follow-up is **overdue** when it is not done and its date is before today. It is **upcoming** when it falls within the next 7 days.
- **Expected revenue** is the sum of each open deal's value times its probability.
- **Value reaching a stage:** a deal counts at every stage it has reached, according to its stage history. A Lost deal counts at each stage up to the one it was lost from.
- **A contact's timeline** shows its own activities, plus the activities and stage changes of the deals where it is the main contact.

### Deleting

Delete always asks first, and the dialog names what will happen. For example: "Delete Acme Corp? Its 4 contacts and 2 deals will be kept and unlinked."

- Deleting an organization keeps its contacts and deals, and clears their organization.
- Deleting a contact keeps the deals where it is the main contact, and clears that link.
- Deleting a contact or a deal also deletes its activities. Deleting a deal also deletes its stage changes.

## Screens

- **Top bar**, on every screen: the wordmark, tabs for the five sections, a search box that finds any organization, contact or deal by name (up to 8 results), a "+ New deal" button and the user's initials.
- **Dashboard**, the landing page, has four parts:
  - A header panel with today's date, three big figures (expected revenue, open pipeline value and revenue won this month), and a bar showing open value split by stage.
  - A line chart of revenue won per month, and a bar chart of deals won per month, both for the last 12 months.
  - A funnel of value by stage, drawn as one column per stage, with the share of value kept from one stage to the next.
  - A right-hand column with follow-ups, split into Overdue and Next 7 days with a count and a Done checkbox on each, and recent activity (the last 10 entries) shown as a timeline.
  - Each chart has a Table switch that shows the same figures as a table, for anyone who can't tell the colors apart.
- **Organizations, Contacts, Deals** are tables. Each has search across its text columns, sorting by clicking a heading, an Add button, and edit and delete on every row. Contacts can also be filtered by status. Late deals show a "Late" tag.
- **Record pages** show:
  - Organization: its details, its contacts and its deals.
  - Contact: its details, its organization, its deals and its timeline.
  - Deal: its details, its organization and main contact, and its timeline.
  - Every contact and deal page has a "Log activity" button. An activity can have a follow-up date, and shows on the dashboard as a follow-up until it is marked done.
  - An address with an id that doesn't exist, such as `/deals/abc`, shows "Not found".
- **Timeline:** activities and stage changes ("Moved from Proposal to Negotiation"), newest first. Activities can be edited, deleted and marked done. Stage changes also appear in the dashboard's recent activity.
- **Pipeline:**
  - One column per stage, and cards can be dragged between columns and within a column. A card stays where it is dropped, including after a refresh.
  - Each column has a "+" that adds a deal at that stage.
  - The board shows the total value and expected revenue of open deals, and each column shows its own figures. They update as soon as a card is dropped.
  - A strip above the board shows the open value split by stage.
  - Each card shows its probability, value, expected value, main contact and close date. A late card shows a "Late" tag.
  - Won and Lost sit to the right of the open stages, with a gap between them, and their cards are smaller.
  - While a card is dragged, the place it will land is marked.

## Running

- `npm run dev` starts both servers. Then open http://localhost:5173. It works on Mac, Linux and Windows.
- Prerequisites, listed in `docs/STATUS.md`: Node.js, uv, and Google Chrome for the end-to-end tests.
- `npm run seed` resets the data to the sample data.
- `npm test` runs every test.
- The app needs no internet connection, fonts included. Every change is saved to SQLite straight away and is still there after a refresh or a restart.
- The database file is `backend/data/accountable.db`, which git ignores. The repo sits in a OneDrive folder, and OneDrive can lock a SQLite file while it syncs. If you see "database is locked" errors, pause syncing or move the repo out of OneDrive.

## Sample data

The sample data is built relative to the day it is seeded, from a fixed random seed, so it always looks current and every screen looks alive on first start:

- About 12 organizations across 6 industries.
- About 40 contacts across all three statuses.
- About 45 deals in every stage:
  - deals won and lost over the past 12 months, each with a realistic stage history
  - open deals expected to close over the next 3 months
  - 4 or 5 late deals
- About 120 activities, including some follow-ups due this week and some overdue.

## Design

### Architecture

```
frontend/  React + Vite + TS  ──/api (Vite proxy)──▶  backend/  FastAPI :8000  ──▶  SQLite (backend/data/accountable.db)
```

- **Backend:** FastAPI, Pydantic models, SQLAlchemy Core tables and queries. Foreign keys are enforced: `ON DELETE SET NULL` for unlinking and `ON DELETE CASCADE` for activities and stage changes. The database is created and seeded on first start if the file is missing. Every stage change, from the form or the pipeline, goes through one `change_stage()` in `backend/app/deals_logic.py`. Tests use a temporary database.
- **Frontend libraries:**
  - React Router for pages, and TanStack Query for loading and saving data.
  - TanStack Table for tables, Recharts for charts and dnd-kit for the pipeline.
  - date-fns for dates, and @fontsource for the fonts, bundled so they work offline.
- **Root scripts:** `concurrently` runs `uv run uvicorn ...` and `vite` together.

### API

All routes start with `/api`:

| Route | Purpose |
|---|---|
| `GET/POST /organizations`, `GET/PUT/DELETE /organizations/{id}` | `GET {id}` includes contacts and deals |
| `GET/POST /contacts`, `GET/PUT/DELETE /contacts/{id}` | `GET {id}` includes organization, deals, timeline |
| `GET/POST /deals`, `GET/PUT/DELETE /deals/{id}` | `GET {id}` includes organization, contact, timeline |
| `POST /deals/{id}/move` `{stage, position}` | Changes stage and order; logs the stage change and resets probability |
| `GET /{kind}/{id}/delete-impact` | Counts for the delete dialog |
| `POST /activities`, `GET/PUT/DELETE /activities/{id}` | |
| `GET /dashboard` | Every dashboard figure in one response |

The API returns whole lists, and the tables search and sort in the browser. That is fine at one person's scale.

### Look

The look follows the brand guidelines in `docs/BRAND.md`, which take priority over any general design guidance. The design is mockup B: [docs/mockups/mockup-b-topbar.html](mockups/mockup-b-topbar.html), with a screenshot in [mockup-b-topbar.png](mockups/mockup-b-topbar.png). Mockups A and C are kept only for reference.

- **Surfaces:** the page is `#F0F4F5`, and panels and cards are white with rounded corners (18px for panels, 12px for cards), a soft shadow and no outline.
- **Navigation:** a white bar across the top has the wordmark, then round tabs for the five sections, with the current tab in Midnight `#073B4C` and white text. On the right are search, a Sea Green "+ New deal" button and the user's initials.
- **Type:** Instrument Sans for everything. Instrument Serif only for the dashboard's date heading and the one-line summary under a page title. JetBrains Mono for every number, amount and date in tables, cards and figures.
- **Stage colors:** there are six stages but five brand colors, and Raspberry is kept for alerts, so:
  - New: Sea Mist
  - Qualified: Cerulean
  - Proposal: Marigold
  - Negotiation: Coral
  - Won: Sea Green
  - Lost: Midnight at 40%
- Some stage colors are hard to tell apart for color-blind readers, so a stage always carries its name, and every chart has a Table view.
- **Chart series** use Sea Green, Marigold, Coral, then Cerulean.
- **Alerts:** Raspberry is only for "Late" tags, overdue follow-ups and delete buttons. A late card gets a Raspberry tag and date. It never gets a colored edge.
- **Small text:** Sea Green and Marigold are too bright for it, so a darker shade is used for text and the full color is kept for fills.
- **Money** always shows its currency: `$12,500 USD`. Charts put "USD" in the axis title once and use short values such as `$1.2M`.
- **Dates** look like `Dec 10, 2026`.
- **Tone:** plain short labels, no exclamation marks. Empty states say what to do: "No deals yet. Add one to start your pipeline."
- **Layout:** desktop only, light mode only. No gradients except, at most, a faint one on the funnel.

### Testing

- **pytest:**
  - the API for each record, including the delete rules
  - stage moves and their probabilities and close dates
  - the dashboard figures against known data
  - the sample data
- **Vitest:** formatting of money, dates and late/overdue status, and the pipeline totals.
- **Playwright,** in Chrome, failing on any console error or warning or any request to the internet:
  - add, search, sort, edit and delete in each table
  - dragging between columns and within a column, then refreshing
  - logging and completing a follow-up
  - the dashboard updating after a deal is won
- **Done also means** someone has used it end to end in a real browser, the way a salesperson would: every section and every action, each screen checked by eye, with no errors in the console. Passing tests is necessary, but it isn't enough.
