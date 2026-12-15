from datetime import date
from typing import Optional

from fastapi import APIRouter

from accountable import clock
from accountable.api.common import transaction
from accountable.schemas import Dashboard
from accountable.services import dashboard as svc

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard", response_model=Dashboard)
def get_dashboard(today: Optional[date] = None):
    """`today` is the browser's local date, so "overdue" and "late" match what the user sees (R3)."""
    with transaction() as conn:
        return svc.get_dashboard(conn, today or clock.today())
