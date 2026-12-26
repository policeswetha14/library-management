from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import create_access_token, hash_password, verify_password
from app.dependencies import DBSession, admin_user, current_user
from app.models import Book, BookIssue, Fine, FinePayment, IssueStatus, Member, Role, User
from app.schemas import (
    BookIn, BookLookup, BookOut, BookUpdate, Credentials, FineOut, FinePaymentIn,
    IssueIn, IssueOut, MemberIn, MemberOut, Page, Registration, TokenOut, UserOut,
)
from app.services.circulation import issue_book, pay_fine, return_book

router = APIRouter()


def page(db: Session, model, statement, limit: int, offset: int):
    total = db.scalar(select(func.count()).select_from(statement.subquery())) or 0
    items = db.scalars(statement.limit(limit).offset(offset)).all()
    return {"items": items, "total": total, "limit": limit, "offset": offset}


@router.post("/auth/register", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
def register(payload: Registration, db: DBSession):
    email = payload.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=409, detail="Email is already registered")
    if db.scalar(select(Member).where(Member.email == email)):
        raise HTTPException(status_code=409, detail="Email is already registered as a member")
    user = User(email=email, password_hash=hash_password(payload.password), role=Role.member)
    member = Member(full_name=payload.full_name, email=email, user=user)
    db.add_all([user, member])
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Email is already registered") from exc
    db.refresh(user)
    return {"access_token": create_access_token(user.id), "user": user}


@router.post("/auth/login", response_model=TokenOut)
def login(payload: Credentials, db: DBSession):
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if not user or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return {"access_token": create_access_token(user.id), "user": user}


@router.get("/auth/me", response_model=UserOut)
def me(user: User = Depends(current_user)):
    return user


@router.get("/books", response_model=Page[BookOut])
def list_books(
    db: DBSession,
    q: str | None = None,
    category: str | None = None,
    available: bool | None = None,
    sort_by: Literal["title", "author", "created_at"] = "title",
    order: Literal["asc", "desc"] = "asc",
    limit: int = Query(25, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    statement = select(Book)
    if q:
        term = f"%{q.strip()}%"
        statement = statement.where(or_(Book.title.ilike(term), Book.author.ilike(term), Book.isbn.ilike(term)))
    if category:
        statement = statement.where(Book.category.ilike(f"%{category.strip()}%"))
    if available is True:
        statement = statement.where(Book.available_copies > 0)
    elif available is False:
        statement = statement.where(Book.available_copies == 0)
    sort_column = getattr(Book, sort_by)
    statement = statement.order_by(sort_column.desc() if order == "desc" else sort_column.asc())
    return page(db, Book, statement, limit, offset)


@router.get("/books/{book_id}", response_model=BookOut)
def get_book(book_id: UUID, db: DBSession):
    book = db.get(Book, book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    return book


@router.post("/books", response_model=BookOut, status_code=201)
def create_book(payload: BookIn, db: DBSession, _: User = Depends(admin_user)):
    values = payload.model_dump()
    if values["available_copies"] is None:
        values["available_copies"] = values["total_copies"]
    if values["available_copies"] > values["total_copies"]:
        raise HTTPException(status_code=422, detail="Available copies cannot exceed total copies")
    book = Book(**values)
    db.add(book)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="A book with this ISBN already exists") from exc
    db.refresh(book)
    return book


@router.put("/books/{book_id}", response_model=BookOut)
def update_book(book_id: UUID, payload: BookUpdate, db: DBSession, _: User = Depends(admin_user)):
    book = db.get(Book, book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    updates = payload.model_dump(exclude_unset=True)
    borrowed = book.total_copies - book.available_copies
    total = updates.get("total_copies", book.total_copies)
    available = updates.get("available_copies", book.available_copies)
    if available > total or total < borrowed:
        raise HTTPException(status_code=422, detail="Inventory cannot be lower than the number of copies currently issued")
    for key, value in updates.items():
        setattr(book, key, value)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="A book with this ISBN already exists") from exc
    db.refresh(book)
    return book


@router.delete("/books/{book_id}", status_code=204)
def delete_book(book_id: UUID, db: DBSession, _: User = Depends(admin_user)):
    book = db.get(Book, book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    if db.scalar(select(BookIssue.id).where(BookIssue.book_id == book_id)):
        raise HTTPException(status_code=409, detail="Books with issue history cannot be deleted")
    db.delete(book)
    db.commit()


@router.post("/books/lookup")
async def lookup_book(payload: BookLookup, _: User = Depends(admin_user)):
    settings = get_settings()
    terms = f"isbn:{payload.isbn}" if payload.isbn else payload.query
    params = {"q": terms, "maxResults": 10}
    if settings.google_books_api_key:
        params["key"] = settings.google_books_api_key
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            response = await client.get("https://www.googleapis.com/books/v1/volumes", params=params)
            response.raise_for_status()
    except httpx.HTTPStatusError as exc:
        raise HTTPException(status_code=502, detail="Book metadata provider returned an error") from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=502, detail="Book metadata provider is unavailable") from exc
    try:
        data = response.json()
    except ValueError as exc:
        raise HTTPException(status_code=502, detail="Book metadata provider returned invalid JSON") from exc
    results = []
    for item in data.get("items", []):
        info = item.get("volumeInfo", {})
        identifiers = info.get("industryIdentifiers", [])
        results.append({
            "title": info.get("title"),
            "authors": info.get("authors", []),
            "publisher": info.get("publisher"),
            "published_date": info.get("publishedDate"),
            "description": info.get("description"),
            "isbn": next((identifier["identifier"] for identifier in identifiers if identifier.get("type") == "ISBN_13"), None),
        })
    return {"items": results}


@router.get("/members", response_model=Page[MemberOut])
def list_members(
    db: DBSession,
    q: str | None = None,
    active: bool | None = None,
    sort_by: Literal["full_name", "email", "registered_at"] = "full_name",
    order: Literal["asc", "desc"] = "asc",
    limit: int = Query(25, ge=1, le=100),
    offset: int = Query(0, ge=0),
    _: User = Depends(admin_user),
):
    statement = select(Member)
    if q:
        term = f"%{q.strip()}%"
        statement = statement.where(or_(Member.full_name.ilike(term), Member.email.ilike(term)))
    if active is not None:
        statement = statement.where(Member.is_active == active)
    sort_column = getattr(Member, sort_by)
    statement = statement.order_by(sort_column.desc() if order == "desc" else sort_column.asc())
    return page(db, Member, statement, limit, offset)


@router.post("/members", response_model=MemberOut, status_code=201)
def create_member(payload: MemberIn, db: DBSession, _: User = Depends(admin_user)):
    values = payload.model_dump()
    values["email"] = payload.email.lower()
    member = Member(**values)
    db.add(member)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="A member with this email already exists") from exc
    db.refresh(member)
    return member


@router.get("/members/{member_id}", response_model=MemberOut)
def get_member(member_id: UUID, db: DBSession, _: User = Depends(admin_user)):
    member = db.get(Member, member_id)
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
    return member


@router.put("/members/{member_id}", response_model=MemberOut)
def update_member(member_id: UUID, payload: MemberIn, db: DBSession, _: User = Depends(admin_user)):
    member = db.get(Member, member_id)
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
    for key, value in payload.model_dump().items():
        setattr(member, key, value.lower() if key == "email" else value)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="A member with this email already exists") from exc
    db.refresh(member)
    return member


@router.delete("/members/{member_id}", status_code=204)
def deactivate_member(member_id: UUID, db: DBSession, _: User = Depends(admin_user)):
    member = db.get(Member, member_id)
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
    member.is_active = False
    db.commit()


@router.get("/issues", response_model=Page[IssueOut])
def list_issues(
    db: DBSession,
    status_filter: IssueStatus | None = Query(default=None, alias="status"),
    member_id: UUID | None = None,
    sort_by: Literal["issue_date", "due_date"] = "issue_date",
    order: Literal["asc", "desc"] = "desc",
    limit: int = Query(25, ge=1, le=100),
    offset: int = Query(0, ge=0),
    _: User = Depends(admin_user),
):
    statement = select(BookIssue)
    if status_filter:
        statement = statement.where(BookIssue.status == status_filter)
    if member_id:
        statement = statement.where(BookIssue.member_id == member_id)
    sort_column = getattr(BookIssue, sort_by)
    statement = statement.order_by(sort_column.desc() if order == "desc" else sort_column.asc())
    return page(db, BookIssue, statement, limit, offset)


@router.post("/issues", response_model=IssueOut, status_code=201)
def create_issue(payload: IssueIn, db: DBSession, _: User = Depends(admin_user)):
    return issue_book(db, payload.book_id, payload.member_id)


@router.get("/issues/{issue_id}", response_model=IssueOut)
def get_issue(issue_id: UUID, db: DBSession, _: User = Depends(admin_user)):
    issue = db.get(BookIssue, issue_id)
    if not issue:
        raise HTTPException(status_code=404, detail="Issue not found")
    return issue


@router.post("/issues/{issue_id}/return", response_model=IssueOut)
def return_issue(issue_id: UUID, db: DBSession, _: User = Depends(admin_user)):
    return return_book(db, issue_id)


@router.get("/fines", response_model=Page[FineOut])
def list_fines(
    db: DBSession,
    unpaid: bool | None = None,
    member_id: UUID | None = None,
    limit: int = Query(25, ge=1, le=100),
    offset: int = Query(0, ge=0),
    _: User = Depends(admin_user),
):
    statement = select(Fine).join(BookIssue)
    if unpaid is True:
        statement = statement.where(Fine.paid_amount < Fine.amount)
    elif unpaid is False:
        statement = statement.where(Fine.paid_amount >= Fine.amount)
    if member_id:
        statement = statement.where(BookIssue.member_id == member_id)
    return page(db, Fine, statement.order_by(Fine.created_at.desc()), limit, offset)


@router.get("/members/{member_id}/fines", response_model=Page[FineOut])
def member_fines(member_id: UUID, db: DBSession, user: User = Depends(current_user)):
    member = db.get(Member, member_id)
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
    if user.role != Role.admin and member.user_id != user.id:
        raise HTTPException(status_code=403, detail="You may only view your own fines")
    return page(db, Fine, select(Fine).join(BookIssue).where(BookIssue.member_id == member_id), 100, 0)


@router.post("/fines/{fine_id}/payments", response_model=FineOut, status_code=201)
def make_payment(fine_id: UUID, payload: FinePaymentIn, db: DBSession, _: User = Depends(admin_user)):
    return pay_fine(db, fine_id, payload.amount)


@router.get("/fines/{fine_id}/payments")
def fine_payments(fine_id: UUID, db: DBSession, _: User = Depends(admin_user)):
    if not db.get(Fine, fine_id):
        raise HTTPException(status_code=404, detail="Fine not found")
    payments = db.scalars(
        select(FinePayment).where(FinePayment.fine_id == fine_id).order_by(FinePayment.paid_at.desc())
    ).all()
    return {"items": payments}


@router.get("/dashboard/statistics")
def dashboard(db: DBSession, _: User = Depends(admin_user)):
    now = datetime.now(timezone.utc)
    return {
        "total_books": db.scalar(select(func.coalesce(func.sum(Book.total_copies), 0))) or 0,
        "available_books": db.scalar(select(func.coalesce(func.sum(Book.available_copies), 0))) or 0,
        "total_titles": db.scalar(select(func.count(Book.id))) or 0,
        "total_members": db.scalar(select(func.count(Member.id)).where(Member.is_active.is_(True))) or 0,
        "currently_issued": db.scalar(select(func.count(BookIssue.id)).where(BookIssue.status == IssueStatus.active)) or 0,
        "overdue_books": db.scalar(select(func.count(BookIssue.id)).where(
            BookIssue.status == IssueStatus.active, BookIssue.due_date < now
        )) or 0,
        "outstanding_fines": db.scalar(select(func.coalesce(func.sum(Fine.amount - Fine.paid_amount), 0))) or 0,
    }


@router.get("/dashboard/recent-activities")
def recent_activities(db: DBSession, limit: int = Query(10, ge=1, le=50), _: User = Depends(admin_user)):
    issues = db.scalars(select(BookIssue).order_by(BookIssue.issue_date.desc()).limit(limit)).all()
    return {"items": [
        {
            "issue_id": issue.id,
            "book": issue.book.title,
            "member": issue.member.full_name,
            "action": "returned" if issue.returned_at else "issued",
            "at": issue.returned_at or issue.issue_date,
        }
        for issue in issues
    ]}


@router.get("/dashboard/member")
def member_dashboard(db: DBSession, user: User = Depends(current_user)):
    member = db.scalar(select(Member).where(Member.user_id == user.id))
    if not member:
        raise HTTPException(status_code=404, detail="Member profile not found")
    issues = db.scalars(select(BookIssue).where(BookIssue.member_id == member.id).order_by(BookIssue.issue_date.desc())).all()
    return {
        "member": MemberOut.model_validate(member),
        "issues": [
            {
                "id": issue.id, "book": issue.book.title, "author": issue.book.author,
                "issue_date": issue.issue_date, "due_date": issue.due_date, "status": issue.status,
            }
            for issue in issues
        ],
        "outstanding_fines": db.scalar(
            select(func.coalesce(func.sum(Fine.amount - Fine.paid_amount), 0))
            .join(BookIssue).where(BookIssue.member_id == member.id)
        ) or 0,
    }


@router.get("/config/policy")
def policy(_: User = Depends(admin_user)):
    settings = get_settings()
    return {
        "borrowing_period_days": settings.borrowing_period_days,
        "max_active_issues": settings.max_active_issues,
        "fine_per_day": settings.fine_per_day,
    }
