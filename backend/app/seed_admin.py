import os
import sys

from sqlalchemy import select

from app.core.security import hash_password
from app.core.config import get_settings
from app.database import Base, SessionLocal, engine
from app.models import Role, User
from app import models  # noqa: F401

email = os.getenv("ADMIN_EMAIL", "").strip().lower()
password = os.getenv("ADMIN_PASSWORD", "")
if not email or len(password) < 12:
    sys.exit("Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters) before running this command.")

if get_settings().database_url.startswith("sqlite"):
    Base.metadata.create_all(bind=engine)
with SessionLocal() as db:
    if db.scalar(select(User).where(User.email == email)):
        sys.exit("An account already exists for ADMIN_EMAIL.")
    db.add(User(email=email, password_hash=hash_password(password), role=Role.admin))
    db.commit()
print(f"Administrator account created for {email}")
