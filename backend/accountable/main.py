"""The FastAPI app: routes under /api, plain {detail} errors, database set up on start."""

from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from accountable.api import activities, contacts, dashboard, deals, organizations
from accountable.errors import AppError

LABELS = {
    "name": "Name",
    "organization_id": "Organization",
    "contact_id": "Contact",
    "deal_id": "Deal",
    "value": "Value",
    "probability": "Probability",
    "close_date": "Close date",
    "stage": "Stage",
    "status": "Status",
    "type": "Type",
    "description": "Description",
    "occurred_at": "Date and time",
    "follow_up_date": "Follow-up date",
    "done": "Done",
    "index": "Position",
    "email": "Email",
}


def plain_message(error: dict) -> str:
    """Turn one Pydantic error into a sentence the UI can show as it is."""
    location = [str(part) for part in error.get("loc", ()) if part not in ("body", "query", "path")]
    field = location[-1] if location else ""
    label = LABELS.get(field, field.replace("_", " ").capitalize() or "This")
    kind = error.get("type", "")
    message = str(error.get("msg", ""))
    if kind == "value_error":
        return message.removeprefix("Value error, ")
    if kind == "missing":
        return f"{label} is required"
    if kind == "json_invalid" or kind == "model_attributes_type":
        return "The request couldn't be read"
    if kind.startswith("date") or kind.startswith("datetime"):
        return f"{label} must be a valid date"
    if kind.startswith("int") or kind.startswith("float"):
        return f"{label} must be a whole number"
    if kind == "literal_error":
        return f"Choose a valid {label.lower()}"
    if kind.startswith("string"):
        return f"{label} must be text"
    if kind.startswith("bool"):
        return f"{label} must be true or false"
    return f"{label}: {message}"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    from accountable.seed import prepare_database

    prepare_database()
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)


@app.exception_handler(AppError)
async def app_error(_request: Request, exc: AppError) -> JSONResponse:
    return JSONResponse({"detail": exc.detail, **exc.extra}, status_code=exc.status_code)


@app.exception_handler(RequestValidationError)
async def validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = exc.errors()
    return JSONResponse(
        {"detail": plain_message(errors[0]) if errors else "Check the form and try again", "errors": [plain_message(e) for e in errors]},
        status_code=422,
    )


@app.exception_handler(StarletteHTTPException)
async def http_error(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
    detail = "That page doesn't exist." if exc.status_code == 404 else str(exc.detail)
    return JSONResponse({"detail": detail}, status_code=exc.status_code)


api = APIRouter(prefix="/api")


@api.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


api.include_router(organizations.router)
api.include_router(contacts.router)
api.include_router(deals.router)
api.include_router(activities.router)
api.include_router(dashboard.router)
app.include_router(api)
