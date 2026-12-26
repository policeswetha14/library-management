from datetime import datetime, timedelta, timezone
from concurrent.futures import ThreadPoolExecutor
from sqlalchemy import create_engine, text
from uuid import UUID

from app.models import BookIssue, Fine, IssueStatus
from conftest import TestingSession
from app.database import upgrade_sqlite_schema
from app.core.config import Settings


def headers(token):
    return {"Authorization": f"Bearer {token}"}


def test_registration_login_and_admin_protection(client):
    registered = client.post(
        "/api/v1/auth/register",
        json={"email": "reader@example.com", "password": "reader-password", "full_name": "Reader One"},
    )
    assert registered.status_code == 201
    token = registered.json()["access_token"]
    assert client.get("/api/v1/auth/me", headers=headers(token)).json()["role"] == "member"
    assert client.post("/api/v1/books", json={"title": "Blocked", "author": "Nobody", "total_copies": 1},
                       headers=headers(token)).status_code == 403
    assert client.post("/api/v1/auth/login", json={"email": "reader@example.com", "password": "bad-password"}).status_code == 401


def test_book_member_issue_return_and_inventory(client, admin_token):
    auth = headers(admin_token)
    book_response = client.post("/api/v1/books", headers=auth, json={
        "isbn": "9780000000001", "title": "Test Book", "author": "A. Writer", "total_copies": 1,
    })
    assert book_response.status_code == 201
    book_id = book_response.json()["id"]
    duplicate = client.post("/api/v1/books", headers=auth, json={
        "isbn": "9780000000001", "title": "Duplicate", "author": "Writer", "total_copies": 1,
    })
    assert duplicate.status_code == 409
    member = client.post("/api/v1/members", headers=auth, json={
        "full_name": "Reader One", "email": "reader@example.com",
    })
    assert member.status_code == 201

    issue = client.post("/api/v1/issues", headers=auth, json={
        "book_id": book_id, "member_id": member.json()["id"],
    })
    assert issue.status_code == 201
    assert client.get("/api/v1/books/" + book_id).json()["available_copies"] == 0
    assert client.post("/api/v1/issues", headers=auth, json={
        "book_id": book_id, "member_id": member.json()["id"],
    }).status_code == 409

    response = client.post(f"/api/v1/issues/{issue.json()['id']}/return", headers=auth)
    assert response.status_code == 200
    assert client.get("/api/v1/books/" + book_id).json()["available_copies"] == 1
    assert client.post(f"/api/v1/issues/{issue.json()['id']}/return", headers=auth).status_code == 409


def test_overdue_fine_and_payment(client, admin_token):
    auth = headers(admin_token)
    book = client.post("/api/v1/books", headers=auth, json={
        "title": "Overdue Book", "author": "A. Writer", "total_copies": 1,
    }).json()
    member = client.post("/api/v1/members", headers=auth, json={
        "full_name": "Reader Two", "email": "reader2@example.com",
    }).json()
    issue = client.post("/api/v1/issues", headers=auth, json={
        "book_id": book["id"], "member_id": member["id"],
    }).json()
    db = TestingSession()
    record = db.get(BookIssue, UUID(issue["id"]))
    record.due_date = datetime.now(timezone.utc) - timedelta(days=3)
    db.commit()
    db.close()

    assert client.post(f"/api/v1/issues/{issue['id']}/return", headers=auth).status_code == 200
    fines = client.get("/api/v1/fines?unpaid=true", headers=auth).json()["items"]
    assert len(fines) == 1
    assert fines[0]["amount"] == 1.5
    assert client.post(f"/api/v1/fines/{fines[0]['id']}/payments", headers=auth, json={"amount": 0.001}).status_code == 400
    assert client.post(f"/api/v1/fines/{fines[0]['id']}/payments", headers=auth, json={"amount": 2}).status_code == 400
    payment = client.post(f"/api/v1/fines/{fines[0]['id']}/payments", headers=auth, json={"amount": 1.5})
    assert payment.status_code == 201
    assert payment.json()["paid_amount"] == 1.5
    assert len(client.get(f"/api/v1/fines/{fines[0]['id']}/payments", headers=auth).json()["items"]) == 1


def test_member_borrowing_limit_and_on_time_return_has_no_fine(client, admin_token):
    auth = headers(admin_token)
    member = client.post("/api/v1/members", headers=auth, json={
        "full_name": "Limit Reader", "email": "limit@example.com",
    }).json()
    book_ids = []
    for index in range(6):
        book = client.post("/api/v1/books", headers=auth, json={
            "title": f"Limit Book {index}", "author": "A. Writer", "total_copies": 1,
        }).json()
        book_ids.append(book["id"])
    issues = []
    for book_id in book_ids[:5]:
        response = client.post("/api/v1/issues", headers=auth, json={
            "book_id": book_id, "member_id": member["id"],
        })
        assert response.status_code == 201
        issues.append(response.json())
    assert client.post("/api/v1/issues", headers=auth, json={
        "book_id": book_ids[5], "member_id": member["id"],
    }).status_code == 409
    assert client.post(f"/api/v1/issues/{issues[0]['id']}/return", headers=auth).status_code == 200
    assert client.get("/api/v1/fines?unpaid=true", headers=auth).json()["items"] == []


def test_concurrent_issue_attempts_do_not_overdraw_inventory(client, admin_token):
    auth = headers(admin_token)
    book = client.post("/api/v1/books", headers=auth, json={
        "title": "Single Copy", "author": "A. Writer", "total_copies": 1,
    }).json()
    members = [
        client.post("/api/v1/members", headers=auth, json={
            "full_name": f"Concurrent Reader {index}", "email": f"concurrent{index}@example.com",
        }).json()
        for index in range(2)
    ]

    def try_issue(member_id):
        return client.post("/api/v1/issues", headers=auth, json={
            "book_id": book["id"], "member_id": member_id,
        })

    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda member: try_issue(member["id"]), members))
    assert sorted(response.status_code for response in responses) == [201, 409]
    assert client.get(f"/api/v1/books/{book['id']}").json()["available_copies"] == 0


def test_book_and_member_updates_respect_issued_inventory(client, admin_token):
    auth = headers(admin_token)
    book = client.post("/api/v1/books", headers=auth, json={
        "title": "Editable Book", "author": "A. Writer", "total_copies": 2,
    }).json()
    changed = client.put(f"/api/v1/books/{book['id']}", headers=auth, json={
        "title": "Updated Book", "author": "A. Writer", "total_copies": 3, "available_copies": 3,
    })
    assert changed.status_code == 200
    assert changed.json()["title"] == "Updated Book"
    member = client.post("/api/v1/members", headers=auth, json={
        "full_name": "Before Update", "email": "profile@example.com",
    }).json()
    profile = client.put(f"/api/v1/members/{member['id']}", headers=auth, json={
        "full_name": "After Update", "email": "profile@example.com", "membership_type": "student",
        "is_active": True,
    })
    assert profile.status_code == 200
    assert profile.json()["full_name"] == "After Update"

    issue = client.post("/api/v1/issues", headers=auth, json={
        "book_id": book["id"], "member_id": member["id"],
    }).json()
    invalid_inventory = client.put(f"/api/v1/books/{book['id']}", headers=auth, json={
        "total_copies": 0, "available_copies": 0,
    })
    assert invalid_inventory.status_code == 422
    assert client.delete(f"/api/v1/books/{book['id']}", headers=auth).status_code == 409
    assert client.post(f"/api/v1/issues/{issue['id']}/return", headers=auth).status_code == 200


def test_admin_dashboard_uses_persisted_counts_and_policy(client, admin_token):
    auth = headers(admin_token)
    client.post("/api/v1/books", headers=auth, json={
        "title": "Dashboard Book", "author": "A. Writer", "total_copies": 3,
    })
    client.post("/api/v1/members", headers=auth, json={
        "full_name": "Dashboard Reader", "email": "dashboard@example.com",
    })
    stats = client.get("/api/v1/dashboard/statistics", headers=auth)
    assert stats.status_code == 200
    assert stats.json()["total_books"] == 3
    assert stats.json()["available_books"] == 3
    assert stats.json()["total_members"] == 1
    assert client.get("/api/v1/config/policy", headers=auth).json() == {
        "borrowing_period_days": 14,
        "max_active_issues": 5,
        "fine_per_day": 0.5,
    }


def test_local_frontend_private_network_preflight(client):
    response = client.options(
        "/api/v1/auth/register",
        headers={
            "Origin": "http://127.0.0.1:3000",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
            "Access-Control-Request-Private-Network": "true",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://127.0.0.1:3000"
    assert response.headers["access-control-allow-private-network"] == "true"


def test_existing_sqlite_schema_adds_missing_timestamps():
    legacy_engine = create_engine("sqlite://")
    with legacy_engine.begin() as connection:
        for table in ("users", "books", "members"):
            connection.execute(text(f'CREATE TABLE "{table}" (id INTEGER PRIMARY KEY, created_at DATETIME)'))
            connection.execute(text(f'INSERT INTO "{table}" (id) VALUES (1)'))

    upgrade_sqlite_schema(legacy_engine)
    with legacy_engine.connect() as connection:
        for table in ("users", "books", "members"):
            row = connection.execute(text(f'SELECT updated_at FROM "{table}" WHERE id = 1')).one()
            assert row.updated_at is not None
    legacy_engine.dispose()


def test_private_network_access_is_restricted_to_loopback_origins():
    assert Settings(cors_origins="http://localhost:3000,http://127.0.0.1:3000").allow_private_network
    assert not Settings(
        cors_origins="http://localhost:3000,https://library.example.com"
    ).allow_private_network
