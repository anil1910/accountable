"""Sample data, built relative to the day it is seeded so it always looks current.

Run with `npm run seed` to reset the database to this data.
"""

import calendar
import random
from datetime import date, datetime, time, timedelta

from sqlalchemy import Engine, insert

from .db import (
    activities,
    contacts,
    db_path_from_env,
    deals,
    make_engine,
    metadata,
    organizations,
    stage_changes,
)
from .stages import OPEN_STAGES, PROBABILITY

ORGANIZATIONS = [
    ("Brightline Analytics", "brightlineanalytics.com", "Software",
     "Mid-size analytics vendor. Buys through annual contracts."),
    ("Quillstack", "quillstack.io", "Software", "Fast-growing startup, Series B."),
    ("Harbor Steelworks", "harborsteelworks.com", "Manufacturing",
     "Three plants in the Midwest. Procurement is slow but loyal."),
    ("Fenwick Precision Parts", "fenwickprecision.com", "Manufacturing", None),
    ("Cedar Valley Clinics", "cedarvalleyclinics.org", "Healthcare",
     "Network of 14 outpatient clinics."),
    ("Meridian Health Partners", "meridianhp.com", "Healthcare", "Compliance review on every deal."),
    ("Juniper & Rowe", "juniperandrowe.com", "Retail", "Boutique chain, 22 stores."),
    ("Copperleaf Home Goods", "copperleafhome.com", "Retail", None),
    ("Bluewater Freight", "bluewaterfreight.com", "Logistics", "Ocean and rail freight forwarder."),
    ("Tallgrass Logistics", "tallgrasslogistics.com", "Logistics", "Regional trucking, 300 vehicles."),
    ("Granite Peak Capital", "granitepeakcapital.com", "Financial services",
     "Private equity firm. Decisions made by the partners' committee."),
    ("Oakmont Credit Union", "oakmontcu.org", "Financial services", None),
]

FIRST_NAMES = [
    "Maya", "Daniel", "Priya", "Marcus", "Elena", "James", "Aisha", "Tomás", "Grace", "Oliver",
    "Nadia", "Samuel", "Hannah", "Kenji", "Laura", "Victor", "Chloe", "Ibrahim", "Sofia", "Ethan",
    "Rachel", "Mateo", "Leah", "Owen", "Zara", "Nathan", "Ines", "Caleb", "Mei", "Lucas",
    "Amara", "Felix", "Rosa", "Julian", "Yara", "Adrian", "Naomi", "Hugo", "Clara", "Theo",
]
LAST_NAMES = [
    "Patel", "Okafor", "Nguyen", "Bennett", "Rossi", "Kim", "Hassan", "García", "Walsh", "Fischer",
    "Haddad", "Brooks", "Lindqvist", "Tanaka", "Moreau", "Silva", "Dubois", "Mensah", "Costa",
    "Reid", "Cohen", "Alvarez", "Novak", "Sullivan", "Ahmed", "Price", "Ferreira", "Doyle", "Chen",
    "Larsen", "Eze", "Wagner", "Romero", "Hayes", "Saleh", "Kowalski", "Park", "Laurent", "Vega",
    "Grant",
]
JOB_TITLES = [
    "Head of Operations", "VP of Sales", "Procurement Manager", "CFO", "IT Director",
    "Operations Manager", "Chief Executive Officer", "Finance Director", "Office Manager",
    "Head of Engineering", "Purchasing Lead", "COO",
]
PRODUCTS = [
    "annual license renewal", "platform rollout", "pilot program", "support contract",
    "expansion licenses", "data migration", "training package", "integration project",
    "fleet tracking upgrade", "reporting suite", "multi-site deployment", "onboarding services",
    "premium support upgrade", "analytics add-on", "security review", "hardware refresh",
]
DESCRIPTIONS = {
    "call": [
        "Intro call to understand their current setup and pain points.",
        "Discussed pricing and the rollout timeline.",
        "Walked through the proposal. They want a revised quote with fewer seats.",
        "Checked in on the pilot. Feedback has been positive so far.",
        "Call with the decision maker about contract terms.",
        "Quick call to confirm the budget for next quarter.",
    ],
    "email": [
        "Sent the proposal and pricing sheet.",
        "Followed up on the contract redlines.",
        "Shared a case study from a similar customer.",
        "Sent the security questionnaire answers.",
        "Emailed a recap of the meeting and next steps.",
        "Sent the renewal paperwork for signature.",
    ],
    "note": [
        "Budget is approved for the next quarter.",
        "The CFO signs off on anything above $50,000 USD.",
        "A competitor is also bidding. Price will matter.",
        "They prefer to start with a single site, then expand.",
        "Procurement needs three weeks to process a new vendor.",
        "Champion is moving teams next month. Find a second contact.",
    ],
}
FOLLOW_UP_DESCRIPTIONS = [
    "Send the revised quote.",
    "Call to check on the decision.",
    "Book a demo with their team.",
    "Chase the signed contract.",
    "Check in after the pilot review.",
    "Confirm the start date.",
]

# Deals won, by how many months ago they closed (0 = this month).
WON_MONTHS_AGO = [0, 0, 1, 2, 3, 3, 4, 5, 6, 7, 8, 8, 9, 10, 11]
LOST_MONTHS_AGO = [1, 2, 4, 5, 7, 9, 10]
OPEN_COUNTS = {"New": 6, "Qualified": 6, "Proposal": 6, "Negotiation": 5}
LATE_STAGES = ["Qualified", "Proposal", "Proposal", "Negotiation", "Negotiation"]
HAND_SET_PROBABILITY = {"Qualified": 30, "Proposal": 55, "Negotiation": 85}


def _at(day: date, rng: random.Random, now: datetime) -> datetime:
    """A time during the working day, never later than now."""
    moment = datetime.combine(day, time(rng.randint(8, 17), rng.choice([0, 15, 30, 45])))
    return min(moment, now.replace(second=0, microsecond=0))


def _months_ago(today: date, months: int) -> tuple[int, int]:
    year, month = today.year, today.month - months
    while month < 1:
        month += 12
        year -= 1
    return year, month


def _day_in_month(today: date, months_ago: int, rng: random.Random) -> date:
    year, month = _months_ago(today, months_ago)
    last_day = today.day if months_ago == 0 else calendar.monthrange(year, month)[1]
    return date(year, month, rng.randint(1, last_day))


def _path_to(stage: str, rng: random.Random) -> list[str]:
    """The open stages a deal passed through on its way to `stage`, starting at New."""
    path = OPEN_STAGES[: OPEN_STAGES.index(stage) + 1]
    if len(path) > 2 and rng.random() < 0.2:
        path = [s for s in path if s != "Qualified"]
    return path


def _spread(start: datetime, end: datetime, count: int) -> list[datetime]:
    """`count` moments spread evenly between start and end, ending at end."""
    if count == 0:
        return []
    step = (end - start) / count
    moments = []
    for i in range(count):
        moment = _in_working_hours(start + step * (i + 1))
        # Mapping into working hours keeps the order within a day; these keep
        # it across the start, the end and the moment before.
        moment = max(moment, start, moments[-1] if moments else start)
        moments.append(min(moment, end))
    return moments


def _in_working_hours(moment: datetime) -> datetime:
    """The same day, with the time of day squeezed into 8:00 to 17:55, in order."""
    minutes = moment.hour * 60 + moment.minute
    squeezed = 8 * 60 + minutes * (10 * 60) // (24 * 60)
    squeezed -= squeezed % 5
    return moment.replace(hour=squeezed // 60, minute=squeezed % 60, second=0, microsecond=0)


def build(today: date, now: datetime, rng: random.Random) -> dict[str, list[dict]]:
    data: dict[str, list[dict]] = {k: [] for k in ("organizations", "contacts", "deals", "stage_changes", "activities")}
    created = now - timedelta(days=400)

    for i, (name, website, industry, notes) in enumerate(ORGANIZATIONS, start=1):
        data["organizations"].append(
            {"id": i, "name": name, "website": f"https://{website}", "industry": industry,
             "notes": notes, "created_at": created}
        )

    org_contacts: dict[int, list[int]] = {}
    for i, (first, last) in enumerate(zip(FIRST_NAMES, LAST_NAMES), start=1):
        # The last two contacts are independent leads with no organization.
        org_id = None if i > 38 else (i - 1) % 12 + 1
        domain = ORGANIZATIONS[org_id - 1][1] if org_id else "gmail.com"
        email_name = f"{first}.{last}".lower().replace("á", "a").replace("í", "i").replace("é", "e")
        data["contacts"].append(
            {"id": i, "name": f"{first} {last}", "email": f"{email_name}@{domain}",
             "phone": f"(555) 01{i % 10}-{rng.randint(1000, 9999)}",
             "job_title": JOB_TITLES[i % len(JOB_TITLES)], "organization_id": org_id,
             "status": "lead", "created_at": created}
        )
        if org_id:
            org_contacts.setdefault(org_id, []).append(i)

    # Each deal plan: (stage, close_date, path of stages, lost_from)
    plans = []
    for months in WON_MONTHS_AGO:
        plans.append(("Won", _day_in_month(today, months, rng), _path_to("Negotiation", rng)))
    for months in LOST_MONTHS_AGO:
        lost_from = rng.choice(["Qualified", "Proposal", "Negotiation"])
        plans.append(("Lost", _day_in_month(today, months, rng), _path_to(lost_from, rng)))
    late = list(LATE_STAGES)
    for stage, count in OPEN_COUNTS.items():
        for _ in range(count):
            if stage in late:
                late.remove(stage)
                close = today - timedelta(days=rng.randint(3, 25))
            else:
                close = today + timedelta(days=rng.randint(5, 90))
            plans.append((stage, close, _path_to(stage, rng)))

    hand_set = dict(HAND_SET_PROBABILITY)
    products = list(PRODUCTS)
    for deal_id, (stage, close, path) in enumerate(plans, start=1):
        org_id = (deal_id * 5) % 12 + 1
        contact_id = rng.choice(org_contacts[org_id])
        product = products[deal_id % len(products)]
        value = rng.randrange(5_000, 150_000, 500)

        closed = stage in ("Won", "Lost")
        if closed:
            created_at = _at(close - timedelta(days=rng.randint(25, 90)), rng, now)
            end = _at(close, rng, now)
        else:
            created_at = _at(today - timedelta(days=rng.randint(10, 80)), rng, now)
            if close < today:
                created_at = min(created_at, _at(close - timedelta(days=20), rng, now))
            end = _at(today - timedelta(days=rng.randint(1, 5)), rng, now)
            end = max(end, created_at + timedelta(hours=1))

        probability = PROBABILITY[stage]
        if stage in hand_set:
            probability = hand_set.pop(stage)

        data["deals"].append(
            {"id": deal_id, "name": f"{ORGANIZATIONS[org_id - 1][0].split()[0]} {product}",
             "organization_id": org_id, "contact_id": contact_id, "stage": stage,
             "value": float(value), "probability": probability, "close_date": close,
             "position": 0, "created_at": created_at}
        )

        stages_walked = path + ([stage] if closed else [])
        moves = list(zip(stages_walked, stages_walked[1:]))
        for (from_stage, to_stage), at in zip(moves, _spread(created_at, end, len(moves))):
            data["stage_changes"].append(
                {"deal_id": deal_id, "from_stage": from_stage, "to_stage": to_stage,
                 "changed_at": at.replace(second=0, microsecond=0)}
            )

    # Positions: each column ordered by close date.
    for stage in ("New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"):
        column = sorted((d for d in data["deals"] if d["stage"] == stage), key=lambda d: d["close_date"])
        for position, deal in enumerate(column):
            deal["position"] = position

    # Contact status follows their deals: won deal -> customer, deal in progress -> qualified.
    status = {c["id"]: "lead" for c in data["contacts"]}
    for deal in data["deals"]:
        if deal["stage"] == "Won":
            status[deal["contact_id"]] = "customer"
        elif deal["stage"] in ("Proposal", "Negotiation") and status[deal["contact_id"]] != "customer":
            status[deal["contact_id"]] = "qualified"
    for contact in data["contacts"]:
        contact["status"] = status[contact["id"]]

    _build_activities(data, today, now, rng)
    return data


def _build_activities(data: dict, today: date, now: datetime, rng: random.Random) -> None:
    def add(kind: str, contact_id, deal_id, occurred: datetime, follow_up=None, done=False, text=None):
        data["activities"].append(
            {"type": kind, "contact_id": contact_id, "deal_id": deal_id,
             "description": text or rng.choice(DESCRIPTIONS[kind]), "occurred_at": occurred,
             "follow_up_date": follow_up, "done": done}
        )

    def moment_between(start: datetime, end: datetime) -> datetime:
        if end <= start:
            return end
        seconds = int((end - start).total_seconds())
        moment = start + timedelta(seconds=rng.randint(0, seconds))
        # Keep it in working hours, and never in the future or before the start.
        moment = moment.replace(hour=rng.randint(8, 17), minute=rng.choice([0, 10, 20, 30, 40, 50]),
                                second=0, microsecond=0)
        return max(start, min(moment, end))

    # Two activities on every deal, during its life.
    for deal in data["deals"]:
        start = deal["created_at"]
        end = min(now, datetime.combine(deal["close_date"], time(17)))
        end = max(end, start)
        for _ in range(2):
            add(rng.choice(["call", "email", "note"]), None, deal["id"], moment_between(start, end))

    # Fifteen activities on contacts.
    for _ in range(15):
        contact = rng.choice(data["contacts"])
        add(rng.choice(["call", "email", "note"]), contact["id"], None,
            moment_between(now - timedelta(days=120), now))

    # Follow-ups on open deals: overdue, due this week, later, and some already done.
    open_deals = [d for d in data["deals"] if d["stage"] in OPEN_STAGES]
    rng.shuffle(open_deals)
    picks = iter(open_deals)
    for days in (-1, -3, -6, -9, -14):  # overdue
        deal = next(picks)
        add("call", None, deal["id"], moment_between(now - timedelta(days=30), now + timedelta(days=days - 2)),
            follow_up=today + timedelta(days=days), text=rng.choice(FOLLOW_UP_DESCRIPTIONS))
    for days in (0, 1, 2, 4, 6):  # this week
        deal = next(picks)
        add("email", None, deal["id"], moment_between(now - timedelta(days=10), now),
            follow_up=today + timedelta(days=days), text=rng.choice(FOLLOW_UP_DESCRIPTIONS))
    for days in (12, 20):  # later
        deal = next(picks)
        add("note", None, deal["id"], moment_between(now - timedelta(days=10), now),
            follow_up=today + timedelta(days=days), text=rng.choice(FOLLOW_UP_DESCRIPTIONS))
    for days in (-2, -5, -11, -20, -35):  # done
        contact = rng.choice(data["contacts"])
        add("call", contact["id"], None, moment_between(now - timedelta(days=60), now + timedelta(days=days - 3)),
            follow_up=today + timedelta(days=days), done=True, text=rng.choice(FOLLOW_UP_DESCRIPTIONS))
    # One upcoming follow-up on a contact rather than a deal.
    lead = next(c for c in data["contacts"] if c["status"] == "lead")
    add("email", lead["id"], None, moment_between(now - timedelta(days=5), now),
        follow_up=today + timedelta(days=3), text="Send an intro deck and suggest a call.")


def seed(engine: Engine, today: date | None = None, now: datetime | None = None) -> dict[str, int]:
    """Drop everything and fill the database with sample data. Returns the counts."""
    now = now or datetime.now()
    today = today or now.date()
    data = build(today, now, random.Random(42))

    metadata.drop_all(engine)
    metadata.create_all(engine)
    tables = {
        "organizations": organizations,
        "contacts": contacts,
        "deals": deals,
        "stage_changes": stage_changes,
        "activities": activities,
    }
    with engine.begin() as conn:
        for name, table in tables.items():
            conn.execute(insert(table), data[name])
    return {name: len(rows) for name, rows in data.items()}


def main() -> None:
    path = db_path_from_env()
    engine = make_engine(path)
    counts = seed(engine)
    engine.dispose()
    summary = ", ".join(f"{n} {name.replace('_', ' ')}" for name, n in counts.items())
    print(f"Reset {path} to the sample data: {summary}.")


if __name__ == "__main__":
    main()
