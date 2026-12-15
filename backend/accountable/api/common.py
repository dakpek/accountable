from collections.abc import Iterator
from contextlib import contextmanager

from sqlalchemy import Connection

from accountable.db import get_engine


@contextmanager
def transaction() -> Iterator[Connection]:
    """One transaction per request: everything is saved, or nothing is."""
    with get_engine().begin() as conn:
        yield conn
