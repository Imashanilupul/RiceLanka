import os
from dotenv import load_dotenv

load_dotenv()


class Settings:
    FRONTEND_URL = os.getenv("FRONTEND_URL")


settings = Settings()
