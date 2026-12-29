import os
from dotenv import load_dotenv

load_dotenv()


class Settings:
    FRONTEND_URL = os.getenv("FRONTEND_URL")
    FUSEKI_BASE_URL = os.getenv("FUSEKI_BASE_URL")
    FUSEKI_DATASET = os.getenv("FUSEKI_DATASET")
    FUSEKI_QUERY_URL = os.getenv("FUSEKI_QUERY_URL")
    FUSEKI_UPDATE_URL = os.getenv("FUSEKI_UPDATE_URL")


settings = Settings()
