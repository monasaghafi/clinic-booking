"""in-person or online visit on each appointment

Revision ID: 0004
Revises: 0003
Create Date: 2026-12-20

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0004"
down_revision: Union[str, None] = "0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("appointments", schema=None) as batch_op:
        batch_op.add_column(
            sa.Column(
                "visit_type",
                sa.Enum("in_person", "online", name="visittype"),
                nullable=False,
                server_default="in_person",
            )
        )


def downgrade() -> None:
    with op.batch_alter_table("appointments", schema=None) as batch_op:
        batch_op.drop_column("visit_type")
