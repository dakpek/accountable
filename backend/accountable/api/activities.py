from fastapi import APIRouter, Response

from accountable.api.common import transaction
from accountable.schemas import Activity, ActivityIn, DoneIn
from accountable.services import activities as svc

router = APIRouter(prefix="/activities", tags=["activities"])


@router.get("", response_model=list[Activity])
def list_activities():
    with transaction() as conn:
        return svc.list_activities(conn)


@router.post("", response_model=Activity, status_code=201)
def create_activity(data: ActivityIn):
    with transaction() as conn:
        return svc.create_activity(conn, data)


@router.put("/{activity_id}", response_model=Activity)
def update_activity(activity_id: int, data: ActivityIn):
    with transaction() as conn:
        return svc.update_activity(conn, activity_id, data)


@router.patch("/{activity_id}/done", response_model=Activity)
def set_done(activity_id: int, data: DoneIn):
    with transaction() as conn:
        return svc.set_done(conn, activity_id, data.done)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int):
    with transaction() as conn:
        svc.delete_activity(conn, activity_id)
    return Response(status_code=204)
