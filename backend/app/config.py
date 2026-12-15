from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Settings can be overridden with environment variables or a .env file."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./festflow.db"

    jwt_secret: str = "dev-only-secret-change-me-before-going-live"
    jwt_expire_minutes: int = 60 * 24

    # used to sign QR codes so they can't be faked
    ticket_secret: str = "dev-only-ticket-secret-change-me-too"

    max_tickets_per_booking: int = 10

    # create demo users and events the first time the app starts
    seed_demo_data: bool = True


settings = Settings()
