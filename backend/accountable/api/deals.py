from fastapi import APIRouter, Response

from accountable.api.common import transaction
from accountable.schemas import Deal, DealDetail, DealIn, DealMove
from accountable.services import deals as svc

router = APIRouter(prefix="/deals", tags=["deals"])


@router.get("", response_model=list[Deal])
def list_deals():
    with transaction() as conn:
        return svc.list_deals(conn)


@router.post("", response_model=Deal, status_code=201)
def create_deal(data: DealIn):
    with transaction() as conn:
        return svc.create_deal(conn, data)


@router.get("/{deal_id}", response_model=DealDetail)
def get_deal(deal_id: int):
    with transaction() as conn:
        return svc.get_deal(conn, deal_id)


@router.put("/{deal_id}", response_model=Deal)
def update_deal(deal_id: int, data: DealIn):
    with transaction() as conn:
        return svc.update_deal(conn, deal_id, data)


@router.post("/{deal_id}/move", response_model=Deal)
def move_deal(deal_id: int, data: DealMove):
    with transaction() as conn:
        return svc.move_deal(conn, deal_id, data)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int):
    with transaction() as conn:
        svc.delete_deal(conn, deal_id)
    return Response(status_code=204)
