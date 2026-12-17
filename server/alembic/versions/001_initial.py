"""initial schema

Revision ID: 001_initial
Revises:
Create Date: 2026-03-16

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "001_initial"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.String(length=64), nullable=False),
        sa.Column("logto_sub", sa.String(length=255), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_users_logto_sub", "users", ["logto_sub"], unique=True)
    op.create_index("ix_users_email", "users", ["email"], unique=False)

    def sync_table(name: str, extra: list[sa.Column]) -> None:
        cols = [
            sa.Column("id", sa.String(length=64), nullable=False),
            sa.Column("user_id", sa.String(length=64), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                server_default=sa.text("now()"),
                nullable=False,
            ),
            sa.Column(
                "updated_at",
                sa.DateTime(timezone=True),
                server_default=sa.text("now()"),
                nullable=False,
            ),
            sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
            *extra,
            sa.Column(
                "field_clocks",
                postgresql.JSONB(astext_type=sa.Text()),
                nullable=False,
                server_default=sa.text("'{}'::jsonb"),
            ),
            sa.PrimaryKeyConstraint("id"),
        ]
        op.create_table(name, *cols)
        op.create_index(f"ix_{name}_user_id", name, ["user_id"], unique=False)

    sync_table(
        "ledgers",
        [
            sa.Column("name", sa.String(length=128), nullable=False),
            sa.Column("theme_key", sa.String(length=32), nullable=False),
            sa.Column("archived", sa.Boolean(), nullable=False, server_default="false"),
        ],
    )
    sync_table(
        "records",
        [
            sa.Column("category", sa.String(length=8), nullable=False),
            sa.Column("base", sa.String(length=64), nullable=False),
            sa.Column("explore_id", sa.String(length=64), nullable=False),
            sa.Column("overlay_explore_id", sa.String(length=64), nullable=False),
            sa.Column("income_tag_id", sa.String(length=64), nullable=False),
            sa.Column("amount", sa.Numeric(precision=18, scale=2), nullable=False),
            sa.Column("note", sa.Text(), nullable=False),
            sa.Column("create_at", sa.String(length=64), nullable=False),
            sa.Column("ledger_id", sa.String(length=64), nullable=False),
            sa.Column(
                "voucher_ids",
                postgresql.JSONB(astext_type=sa.Text()),
                nullable=False,
                server_default=sa.text("'[]'::jsonb"),
            ),
        ],
    )
    op.create_index("ix_records_ledger_id", "records", ["ledger_id"], unique=False)

    sync_table(
        "main_tags",
        [sa.Column("name", sa.String(length=64), nullable=False)],
    )
    sync_table(
        "explore_tags",
        [
            sa.Column("text", sa.String(length=128), nullable=False),
            sa.Column("parent", sa.String(length=64), nullable=False),
        ],
    )
    sync_table(
        "income_tags",
        [sa.Column("text", sa.String(length=128), nullable=False)],
    )
    sync_table(
        "vouchers",
        [
            sa.Column("object_key", sa.String(length=512), nullable=False),
            sa.Column("content_type", sa.String(length=128), nullable=False),
        ],
    )

    op.create_table(
        "idempotency_keys",
        sa.Column("id", sa.String(length=64), nullable=False),
        sa.Column("user_id", sa.String(length=64), nullable=False),
        sa.Column("key", sa.String(length=128), nullable=False),
        sa.Column("response_json", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "key", name="uq_idempotency_user_key"),
    )
    op.create_index(
        "ix_idempotency_keys_user_id",
        "idempotency_keys",
        ["user_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_table("idempotency_keys")
    op.drop_table("vouchers")
    op.drop_table("income_tags")
    op.drop_table("explore_tags")
    op.drop_table("main_tags")
    op.drop_table("records")
    op.drop_table("ledgers")
    op.drop_table("users")
