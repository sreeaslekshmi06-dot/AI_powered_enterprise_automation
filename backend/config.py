import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent

class Config:
    # Flask config
    SECRET_KEY = os.getenv("JWT_SECRET", "super-secret-jwt-key-change-in-production")
    
    # Absolute path to SQLite DB file to ensure consistent access
    DB_PATH = BASE_DIR / "instance" / "nlp_sales_db.db"
    
    SQLALCHEMY_DATABASE_URI = os.getenv(
        "DATABASE_URL", 
        f"sqlite:///{DB_PATH.as_posix()}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    # Gemini API key
    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
    
    # Query settings
    QUERY_TIMEOUT_SECONDS = 5
