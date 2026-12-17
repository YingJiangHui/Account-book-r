from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.idempotency import IdempotencyKey


class IdempotencyRepository:
    def __init__(self, db: Session):
        self.db = db

    def get(self, user_id: str, key: str) -> IdempotencyKey | None:
        return self.db.scalar(
            select(IdempotencyKey).where(
                IdempotencyKey.user_id == user_id,
                IdempotencyKey.key == key,
            )
        )

    def save(self, row: IdempotencyKey) -> IdempotencyKey:
        self.db.add(row)
        self.db.commit()
        self.db.refresh(row)
        return row
