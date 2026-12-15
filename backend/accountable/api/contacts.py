from fastapi import APIRouter, Response

from accountable.api.common import transaction
from accountable.schemas import Contact, ContactDetail, ContactImpact, ContactIn
from accountable.services import contacts as svc

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.get("", response_model=list[Contact])
def list_contacts():
    with transaction() as conn:
        return svc.list_contacts(conn)


@router.post("", response_model=Contact, status_code=201)
def create_contact(data: ContactIn):
    with transaction() as conn:
        return svc.create_contact(conn, data)


@router.get("/{contact_id}", response_model=ContactDetail)
def get_contact(contact_id: int):
    with transaction() as conn:
        return svc.get_contact(conn, contact_id)


@router.put("/{contact_id}", response_model=Contact)
def update_contact(contact_id: int, data: ContactIn):
    with transaction() as conn:
        return svc.update_contact(conn, contact_id, data)


@router.get("/{contact_id}/delete-impact", response_model=ContactImpact)
def delete_impact(contact_id: int):
    with transaction() as conn:
        return svc.delete_impact(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int):
    with transaction() as conn:
        svc.delete_contact(conn, contact_id)
    return Response(status_code=204)
