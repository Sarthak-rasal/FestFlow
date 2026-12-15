from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from sqlalchemy.pool import NullPool

from app.config import settings

engine = create_engine(
    settings.database_url,
    # let FastAPI's worker threads share SQLite; wait up to 30s if the file is busy
    connect_args={"check_same_thread": False, "timeout": 30},
    # Opening a SQLite connection is cheap, so each request just opens its own.
    # (A fixed-size pool can run out when many requests arrive at once.)
    poolclass=NullPool,
)
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    """Give each request its own database session and close it afterwards."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
