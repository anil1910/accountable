"""The FastAPI app. Run with: uvicorn app.main:create_app --factory --app-dir backend"""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import APIRouter, FastAPI
from sqlalchemy import inspect

from .db import db_path_from_env, make_engine, metadata
from .routes import activities, contacts, dashboard, deals, organizations
from .seed import seed


def create_app(db_path: Path | None = None, *, seed_if_new: bool = True) -> FastAPI:
    """Build the app. A new database is filled with the sample data unless told not to."""
    engine = make_engine(Path(db_path) if db_path else db_path_from_env())

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        is_new = not inspect(engine).has_table("deals")
        if is_new and seed_if_new:
            seed(engine)
        else:
            metadata.create_all(engine)
        yield
        engine.dispose()

    app = FastAPI(title="Accountable", lifespan=lifespan)
    app.state.engine = engine

    api = APIRouter(prefix="/api")

    @api.get("/health")
    def health():
        return {"ok": True}

    for module in (organizations, contacts, deals, activities, dashboard):
        api.include_router(module.router)
    app.include_router(api)
    return app
