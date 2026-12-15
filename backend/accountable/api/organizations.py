from fastapi import APIRouter, Response

from accountable.api.common import transaction
from accountable.schemas import Organization, OrganizationDetail, OrganizationImpact, OrganizationIn
from accountable.services import organizations as svc

router = APIRouter(prefix="/organizations", tags=["organizations"])


@router.get("", response_model=list[Organization])
def list_organizations():
    with transaction() as conn:
        return svc.list_organizations(conn)


@router.post("", response_model=Organization, status_code=201)
def create_organization(data: OrganizationIn):
    with transaction() as conn:
        return svc.create_organization(conn, data)


@router.get("/{organization_id}", response_model=OrganizationDetail)
def get_organization(organization_id: int):
    with transaction() as conn:
        return svc.get_organization(conn, organization_id)


@router.put("/{organization_id}", response_model=Organization)
def update_organization(organization_id: int, data: OrganizationIn):
    with transaction() as conn:
        return svc.update_organization(conn, organization_id, data)


@router.get("/{organization_id}/delete-impact", response_model=OrganizationImpact)
def delete_impact(organization_id: int):
    with transaction() as conn:
        return svc.delete_impact(conn, organization_id)


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: int):
    with transaction() as conn:
        svc.delete_organization(conn, organization_id)
    return Response(status_code=204)
