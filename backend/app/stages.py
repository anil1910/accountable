"""Deal stages, their usual probability of close, and the other fixed choices."""

from typing import Literal

STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
OPEN_STAGES = ["New", "Qualified", "Proposal", "Negotiation"]
CLOSED_STAGES = ["Won", "Lost"]
FUNNEL_STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won"]

PROBABILITY = {
    "New": 5,
    "Qualified": 20,
    "Proposal": 40,
    "Negotiation": 70,
    "Won": 100,
    "Lost": 0,
}

STATUSES = ["lead", "qualified", "customer"]
ACTIVITY_TYPES = ["note", "call", "email"]

# A follow-up is upcoming when it falls between today and this many days ahead.
UPCOMING_DAYS = 7

Stage = Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES
