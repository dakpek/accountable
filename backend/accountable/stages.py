"""Pipeline stages: order, open or closed, default probabilities (R16)."""

STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"]
CLOSED_STAGES = ["won", "lost"]
FUNNEL_STAGES = ["new", "qualified", "proposal", "negotiation", "won"]

LABELS = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}

DEFAULT_PROBABILITY = {
    "new": 10,
    "qualified": 20,
    "proposal": 40,
    "negotiation": 60,
    "won": 100,
    "lost": 0,
}


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def funnel_rank(stage: str) -> int:
    """Rank on the funnel; Lost has no rank of its own (-1)."""
    return FUNNEL_STAGES.index(stage) if stage in FUNNEL_STAGES else -1


def stage_change_text(from_stage: str | None, to_stage: str) -> str:
    if from_stage is None:
        return f"Added at {LABELS[to_stage]}"
    return f"Moved from {LABELS[from_stage]} to {LABELS[to_stage]}"
