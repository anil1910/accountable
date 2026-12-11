"""Request bodies the API accepts. Responses are plain dicts built from rows."""

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .stages import ActivityType, Stage, Status


class _In(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    @field_validator("*", mode="before")
    @classmethod
    def _blank_to_none(cls, value):
        if isinstance(value, str) and not value.strip():
            return None
        return value


class OrganizationIn(_In):
    name: str = Field(min_length=1, max_length=200)
    website: str | None = None
    industry: str | None = None
    notes: str | None = None


class ContactIn(_In):
    name: str = Field(min_length=1, max_length=200)
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None
    status: Status = "lead"


class DealIn(_In):
    name: str = Field(min_length=1, max_length=200)
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage = "New"
    value: float = Field(ge=0)
    probability: int | None = Field(default=None, ge=0, le=100)
    close_date: date | None = None


class MoveIn(_In):
    stage: Stage
    position: int = Field(ge=0)


class ActivityIn(_In):
    type: ActivityType
    contact_id: int | None = None
    deal_id: int | None = None
    description: str = Field(min_length=1)
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool = False

    @field_validator("occurred_at")
    @classmethod
    def _to_local_naive(cls, value: datetime | None) -> datetime | None:
        # Times are stored as local time without a zone.
        if value is not None and value.tzinfo is not None:
            return value.astimezone().replace(tzinfo=None)
        return value

    @model_validator(mode="after")
    def _exactly_one_parent(self):
        if (self.contact_id is None) == (self.deal_id is None):
            raise ValueError("An activity relates to exactly one contact or one deal")
        return self
