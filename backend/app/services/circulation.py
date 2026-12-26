from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import Book, BookIssue, Fine, FinePayment, IssueStatus, Member


def issue_book(db: Session, book_id: UUID, member_id: UUID) -> BookIssue:
    try:
        book = db.scalar(select(Book).where(Book.id == book_id).with_for_update())
        member = db.scalar(select(Member).where(Member.id == member_id).with_for_update())
        if not book:
            raise HTTPException(status_code=404, detail="Book not found")
        if not member or not member.is_active:
            raise HTTPException(status_code=400, detail="Member is unavailable or inactive")
        active_issue_count = db.scalar(
            select(func.count(BookIssue.id)).where(
                BookIssue.member_id == member_id,
                BookIssue.status == IssueStatus.active,
            )
        ) or 0
        if active_issue_count >= get_settings().max_active_issues:
            raise HTTPException(status_code=409, detail="Member has reached the active borrowing limit")
        if book.available_copies < 1:
            raise HTTPException(status_code=409, detail="No copies of this book are available")

        updated = db.execute(
            update(Book)
            .where(Book.id == book_id, Book.available_copies > 0)
            .values(available_copies=Book.available_copies - 1)
        )
        if updated.rowcount != 1:
            raise HTTPException(status_code=409, detail="No copies of this book are available")

        now = datetime.now(timezone.utc)
        issue = BookIssue(
            book_id=book_id,
            member_id=member_id,
            issue_date=now,
            due_date=now + timedelta(days=get_settings().borrowing_period_days),
            status=IssueStatus.active,
        )
        db.add(issue)
        db.commit()
        db.refresh(issue)
        return issue
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="This member already has an active issue for this book") from exc
    except Exception:
        db.rollback()
        raise


def return_book(db: Session, issue_id: UUID) -> BookIssue:
    try:
        issue = db.scalar(select(BookIssue).where(BookIssue.id == issue_id).with_for_update())
        if not issue:
            raise HTTPException(status_code=404, detail="Issue not found")
        if issue.status != IssueStatus.active:
            raise HTTPException(status_code=409, detail="This issue has already been returned")
        now = datetime.now(timezone.utc)
        issue.returned_at = now
        issue.status = IssueStatus.returned
        db.execute(update(Book).where(Book.id == issue.book_id).values(available_copies=Book.available_copies + 1))

        overdue_days = max((now.date() - issue.due_date.date()).days, 0)
        if overdue_days:
            amount = (Decimal(overdue_days) * Decimal(str(get_settings().fine_per_day))).quantize(
                Decimal("0.01"), rounding=ROUND_HALF_UP
            )
            db.add(Fine(issue_id=issue.id, overdue_days=overdue_days, amount=amount, paid_amount=Decimal("0.00")))
        db.commit()
        db.refresh(issue)
        return issue
    except Exception:
        db.rollback()
        raise


def pay_fine(db: Session, fine_id: UUID, amount: float) -> Fine:
    try:
        fine = db.scalar(select(Fine).where(Fine.id == fine_id).with_for_update())
        if not fine:
            raise HTTPException(status_code=404, detail="Fine not found")
        outstanding = Decimal(str(fine.amount)) - Decimal(str(fine.paid_amount))
        payment = Decimal(str(amount)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        if payment <= 0:
            raise HTTPException(status_code=400, detail="Payment must be at least one cent")
        if payment > outstanding:
            raise HTTPException(status_code=400, detail="Payment exceeds the outstanding fine balance")
        fine.paid_amount = Decimal(str(fine.paid_amount)) + payment
        db.add(FinePayment(fine_id=fine.id, amount=payment))
        db.commit()
        db.refresh(fine)
        return fine
    except Exception:
        db.rollback()
        raise
