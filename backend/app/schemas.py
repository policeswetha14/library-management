from datetime import datetime
from typing import Generic, TypeVar
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Credentials(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class Registration(Credentials):
    full_name: str = Field(min_length=1, max_length=200)


class UserOut(ORMModel):
    id: UUID
    email: EmailStr
    role: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class BookIn(BaseModel):
    isbn: str | None = Field(default=None, max_length=20)
    title: str = Field(min_length=1, max_length=300)
    author: str = Field(min_length=1, max_length=200)
    publisher: str | None = Field(default=None, max_length=200)
    category: str | None = Field(default=None, max_length=100)
    publication_year: int | None = Field(default=None, ge=0, le=2100)
    total_copies: int = Field(ge=0)
    available_copies: int | None = Field(default=None, ge=0)
    shelf_location: str | None = Field(default=None, max_length=100)
    description: str | None = None


class BookUpdate(BaseModel):
    isbn: str | None = Field(default=None, max_length=20)
    title: str | None = Field(default=None, min_length=1, max_length=300)
    author: str | None = Field(default=None, min_length=1, max_length=200)
    publisher: str | None = Field(default=None, max_length=200)
    category: str | None = Field(default=None, max_length=100)
    publication_year: int | None = Field(default=None, ge=0, le=2100)
    total_copies: int | None = Field(default=None, ge=0)
    available_copies: int | None = Field(default=None, ge=0)
    shelf_location: str | None = Field(default=None, max_length=100)
    description: str | None = None


class BookOut(ORMModel):
    id: UUID
    isbn: str | None
    title: str
    author: str
    publisher: str | None
    category: str | None
    publication_year: int | None
    total_copies: int
    available_copies: int
    shelf_location: str | None
    description: str | None


class MemberIn(BaseModel):
    full_name: str = Field(min_length=1, max_length=200)
    email: EmailStr
    phone: str | None = Field(default=None, max_length=40)
    address: str | None = None
    membership_type: str = Field(default="standard", max_length=50)
    is_active: bool = True


class MemberOut(ORMModel):
    id: UUID
    full_name: str
    email: EmailStr
    phone: str | None
    address: str | None
    membership_type: str
    registered_at: datetime
    is_active: bool


class IssueIn(BaseModel):
    book_id: UUID
    member_id: UUID


class IssueOut(ORMModel):
    id: UUID
    book_id: UUID
    member_id: UUID
    issue_date: datetime
    due_date: datetime
    returned_at: datetime | None
    status: str


class FinePaymentIn(BaseModel):
    amount: float = Field(gt=0)


class FineOut(ORMModel):
    id: UUID
    issue_id: UUID
    overdue_days: int
    amount: float
    paid_amount: float
    created_at: datetime


T = TypeVar("T")


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    limit: int
    offset: int


class BookLookup(BaseModel):
    isbn: str | None = Field(default=None, max_length=20)
    query: str | None = Field(default=None, max_length=300)

    @model_validator(mode="after")
    def require_search_term(self):
        if not self.isbn and not self.query:
            raise ValueError("Provide an ISBN or title query")
        return self
