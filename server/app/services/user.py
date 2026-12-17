from __future__ import annotations

from typing import Any

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.user import User
from app.repositories.user import UserRepository
from app.services.auth import extract_email
from app.utils.ulid import new_ulid


class UserService:
    def __init__(self, db: Session):
        self.repo = UserRepository(db)

    def resolve_or_create(self, claims: dict[str, Any]) -> User:
        sub = claims.get("sub")
        if not isinstance(sub, str) or not sub:
            raise ValueError("token missing sub")
        email = extract_email(claims)

        user = self.repo.get_by_logto_sub(sub)
        if user:
            if email and user.email != email:
                user.email = email
                self.repo.save(user)
            return user

        if email:
            by_email = self.repo.get_by_email(email)
            if by_email:
                by_email.logto_sub = sub
                self.repo.save(by_email)
                return by_email

        user = User(id=new_ulid(), logto_sub=sub, email=email)
        try:
            return self.repo.create(user)
        except IntegrityError:
            # 并发 /me 与 /sync/push 可能同时建档，回滚后按 logto_sub / email 再取
            self.repo.db.rollback()
            existing = self.repo.get_by_logto_sub(sub)
            if existing:
                return existing
            if email:
                by_email = self.repo.get_by_email(email)
                if by_email:
                    by_email.logto_sub = sub
                    return self.repo.save(by_email)
            raise
