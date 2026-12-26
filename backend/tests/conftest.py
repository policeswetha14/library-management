import os
import tempfile

os.environ["DATABASE_URL"] = "sqlite://"
os.environ["SECRET_KEY"] = "test-secret-key-for-library-tests"
os.environ["BORROWING_PERIOD_DAYS"] = "14"
os.environ["FINE_PER_DAY"] = "0.50"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app
from app import models  # noqa: F401

test_database_path = os.path.join(tempfile.gettempdir(), "library-management-tests.sqlite3")
test_engine = create_engine(
    f"sqlite:///{test_database_path}",
    connect_args={"check_same_thread": False, "timeout": 30},
)
TestingSession = sessionmaker(bind=test_engine, autoflush=False, expire_on_commit=False)


@pytest.fixture
def client():
    Base.metadata.create_all(bind=test_engine)

    def override_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)


@pytest.fixture(scope="session", autouse=True)
def remove_test_database():
    yield
    test_engine.dispose()
    if os.path.exists(test_database_path):
        os.remove(test_database_path)


@pytest.fixture
def admin_token(client):
    from app.core.security import hash_password
    from app.models import Role, User

    db = TestingSession()
    db.add(User(email="admin@example.com", password_hash=hash_password("test-password-123"), role=Role.admin))
    db.commit()
    db.close()
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@example.com", "password": "test-password-123"},
    )
    assert response.status_code == 200
    return response.json()["access_token"]
