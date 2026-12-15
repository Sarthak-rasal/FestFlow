from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.config import settings
from app.db import Base, SessionLocal, engine
from app.routers import auth, challenges, events, feed, tickets
from app.seed import seed, seed_extras


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(engine)  # creates festflow.db and its tables if missing
    if settings.seed_demo_data:
        with SessionLocal() as db:
            seed(db)
            seed_extras(db)  # also adds the newer demo content to an existing database
    yield


app = FastAPI(
    title="FestFlow API",
    description="Events, ticket booking, QR check-in, a live feed and challenges. Interactive docs are on this page.",
    lifespan=lifespan,
)

app.include_router(auth.router)
app.include_router(events.router)
app.include_router(tickets.router)
app.include_router(feed.router)
app.include_router(challenges.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
