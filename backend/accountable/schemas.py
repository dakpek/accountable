"""Request and response models. Validation messages are plain English, shown as they are."""

from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, field_validator, model_validator

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]
AnyActivityType = Literal["note", "call", "email", "stage_change"]


def _required_text(value: Any, message: str) -> Any:
    value = _clean(value)
    if value == "":
        raise ValueError(message)
    return value


def _clean(value: Any) -> Any:
    """Trim text. Anything else is left for Pydantic to refuse with a plain message."""
    if value is None:
        return ""
    return value.strip() if isinstance(value, str) else value


class Input(BaseModel):
    model_config = ConfigDict(extra="ignore")


# Requests ------------------------------------------------------------------


class OrganizationIn(Input):
    name: str
    website: str | None = ""
    industry: str | None = ""
    notes: str | None = ""

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, v):
        return _required_text(v, "Enter a name")

    @field_validator("website", "industry", "notes", mode="before")
    @classmethod
    def _text(cls, v):
        return _clean(v)


class ContactIn(Input):
    name: str
    email: str | None = ""
    phone: str | None = ""
    job_title: str | None = ""
    organization_id: int | None = None
    status: Status = "lead"

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, v):
        return _required_text(v, "Enter a name")

    @field_validator("email", "phone", "job_title", mode="before")
    @classmethod
    def _text(cls, v):
        return _clean(v)

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        if v and ("@" not in v or v.startswith("@") or v.endswith("@") or " " in v):
            raise ValueError("Enter an email address like name@example.com")
        return v

    @field_validator("status", mode="before")
    @classmethod
    def _status(cls, v):
        if v is None or v == "":
            return "lead"
        if v not in ("lead", "qualified", "customer"):
            raise ValueError("Choose a status: Lead, Qualified or Customer")
        return v


# Far above any real deal, and small enough for the database and the browser to add up exactly.
MAX_VALUE = 1_000_000_000_000


class DealIn(Input):
    name: str
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage = "new"
    value: int
    probability: int | None = None
    probability_edited: bool | None = None
    close_date: date | None = None
    close_date_edited: bool | None = None
    lost_reason: str | None = ""

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, v):
        return _required_text(v, "Enter a name")

    @field_validator("stage", mode="before")
    @classmethod
    def _stage(cls, v):
        if v is None or v == "":
            return "new"
        if v not in ("new", "qualified", "proposal", "negotiation", "won", "lost"):
            raise ValueError("Choose a stage")
        return v

    @field_validator("value", mode="before")
    @classmethod
    def _value(cls, v):
        if v is None or v == "":
            raise ValueError("Enter a value")
        if isinstance(v, bool) or not _is_whole(v) or int(float(v)) < 0:
            raise ValueError("Enter a value in whole dollars, 0 or more")
        if int(float(v)) > MAX_VALUE:
            raise ValueError("Enter a value of $1,000,000,000,000 USD or less")
        return int(float(v))

    @field_validator("probability", mode="before")
    @classmethod
    def _probability(cls, v):
        if v is None or v == "":
            return None
        if isinstance(v, bool) or not _is_whole(v) or not 0 <= int(float(v)) <= 100:
            raise ValueError("Enter a probability from 0 to 100")
        return int(float(v))

    @field_validator("lost_reason", mode="before")
    @classmethod
    def _text(cls, v):
        return _clean(v)

    @model_validator(mode="after")
    def _required_links(self):
        if self.organization_id is None:
            raise ValueError("Choose an organization")
        if self.close_date is None:
            raise ValueError("Choose a close date")
        return self


def _is_whole(v) -> bool:
    try:
        f = float(v)
        return f == int(f)
    except (TypeError, ValueError, OverflowError):
        return False


class DealMove(Input):
    stage: Stage
    index: int
    lost_reason: str | None = None

    @field_validator("index")
    @classmethod
    def _index(cls, v: int) -> int:
        if v < 0:
            raise ValueError("Choose a position of 0 or more")
        return v


class ActivityIn(Input):
    type: ActivityType
    contact_id: int | None = None
    deal_id: int | None = None
    description: str
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool = False

    @field_validator("type", mode="before")
    @classmethod
    def _type(cls, v):
        if v not in ("note", "call", "email"):
            raise ValueError("Choose a type: Note, Call or Email")
        return v

    @field_validator("description", mode="before")
    @classmethod
    def _description(cls, v):
        return _required_text(v, "Enter a description")

    @field_validator("occurred_at")
    @classmethod
    def _naive(cls, v: datetime | None) -> datetime | None:
        # Times are kept as the local time the user entered.
        return v.replace(tzinfo=None, microsecond=0) if v else v

    @model_validator(mode="after")
    def _links(self):
        if self.contact_id is None and self.deal_id is None:
            raise ValueError("Choose a contact or a deal")
        if self.done and self.follow_up_date is None:
            raise ValueError("Only a follow-up can be marked done")
        return self


class DoneIn(Input):
    done: bool


# Responses -----------------------------------------------------------------


class Organization(BaseModel):
    id: int
    name: str
    website: str
    industry: str
    notes: str
    contact_count: int = 0
    open_deal_count: int = 0
    open_value: int = 0


class Contact(BaseModel):
    id: int
    name: str
    email: str
    phone: str
    job_title: str
    organization_id: int | None
    organization_name: str | None = None
    status: Status


class Deal(BaseModel):
    id: int
    name: str
    organization_id: int
    organization_name: str
    contact_id: int | None
    contact_name: str | None = None
    stage: Stage
    value: int
    probability: int
    close_date: date
    lost_reason: str
    position: int


class Activity(BaseModel):
    id: int
    type: AnyActivityType
    contact_id: int | None
    contact_name: str | None = None
    deal_id: int | None
    deal_name: str | None = None
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    from_stage: Stage | None
    to_stage: Stage | None


class OrganizationDetail(Organization):
    contacts: list[Contact]
    deals: list[Deal]


class ContactDetail(Contact):
    organization: Organization | None
    deals: list[Deal]
    timeline: list[Activity]


class DealDetail(Deal):
    timeline: list[Activity]


class OrganizationImpact(BaseModel):
    contacts: int
    deals: int
    activities: int


class DealRef(BaseModel):
    id: int
    name: str


class ContactImpact(BaseModel):
    blocking_deals: list[DealRef]
    activities: int


class Summary(BaseModel):
    won_count: int
    won_value: int
    open_count: int
    open_value: int
    expected_revenue: int
    overdue_follow_ups: int


class Facts(BaseModel):
    win_rate: int | None
    won_12_months: int
    lost_12_months: int
    change_on_last_month: int | None
    last_month_label: str
    late_deals: int


class Month(BaseModel):
    month: str
    label: str
    revenue: int
    won: int
    lost: int
    current: bool


class FunnelStep(BaseModel):
    stage: Stage
    value: int
    count: int


class PipelineStage(BaseModel):
    stage: Stage
    count: int
    value: int
    expected_revenue: int


class FollowUps(BaseModel):
    overdue: list[Activity]
    today: list[Activity]
    upcoming: list[Activity]


class Dashboard(BaseModel):
    today: date
    summary: Summary
    facts: Facts
    months: list[Month]
    funnel: list[FunnelStep]
    pipeline: list[PipelineStage]
    follow_ups: FollowUps
    recent: list[Activity]
