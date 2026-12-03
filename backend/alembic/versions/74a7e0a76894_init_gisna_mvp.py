"""init_gisna_mvp

Revision ID: 74a7e0a76894
Revises: 
Create Date: 2026-12-03 22:35:13.449706

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
import geoalchemy2

# revision identifiers, used by Alembic.
revision: str = '74a7e0a76894'
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # 1. Tables de base sans dependance vers les tables metier principales
    op.create_table(
        'document_types',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('code', sa.Text(), nullable=False),
        sa.Column('label_fr', sa.Text(), nullable=False),
        sa.Column('label_wo', sa.Text(), nullable=True),
        sa.Column('active', sa.Boolean(), nullable=False),
        sa.Column('country_code', sa.Text(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('code'),
    )
    op.create_table(
        'fee_configs',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('effective_from', sa.DateTime(timezone=True), nullable=False),
        sa.Column('price_total_xof', sa.Integer(), nullable=False),
        sa.Column('relay_share_xof', sa.Integer(), nullable=False),
        sa.Column('finder_share_xof', sa.Integer(), nullable=False),
        sa.Column('platform_share_xof', sa.Integer(), nullable=False),
        sa.Column('relay_share_pct', sa.Integer(), nullable=False),
        sa.Column('finder_share_pct', sa.Integer(), nullable=False),
        sa.Column('platform_share_pct', sa.Integer(), nullable=False),
        sa.Column('transfer_fee_xof', sa.Integer(), nullable=True),
        sa.CheckConstraint(
            'relay_share_pct + finder_share_pct + platform_share_pct = 100',
            name='ck_fee_configs_pct_sum',
        ),
        sa.CheckConstraint(
            'relay_share_xof + finder_share_xof + platform_share_xof = price_total_xof',
            name='ck_fee_configs_shares_sum',
        ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_table(
        'ledger_accounts',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('owner_type', sa.Text(), nullable=False),
        sa.Column('owner_id', sa.UUID(), nullable=True),
        sa.Column('currency', sa.Text(), nullable=False),
        sa.Column('kind', sa.Text(), nullable=False),
        sa.CheckConstraint(
            "owner_type IN ('user', 'relay', 'platform', 'escrow', 'refund')",
            name='ck_ledger_accounts_owner_type',
        ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint(
            'owner_type', 'owner_id', 'kind', name='uq_ledger_accounts_owner_kind'
        ),
    )
    op.create_table(
        'ledger_transactions',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('kind', sa.Text(), nullable=False),
        sa.Column('ref_type', sa.Text(), nullable=True),
        sa.Column('ref_id', sa.UUID(), nullable=True),
        sa.Column('idempotency_key', sa.Text(), nullable=True),
        sa.Column('occurred_at', sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "kind IN ('payment_in', 'escrow_split', 'refund', 'payout', 'reward')",
            name='ck_ledger_transactions_kind',
        ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('idempotency_key'),
    )
    op.create_table(
        'otp_challenges',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('phone_e164', sa.Text(), nullable=False),
        sa.Column('code_hash', sa.Text(), nullable=False),
        sa.Column('channel', sa.Text(), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('attempts', sa.Integer(), nullable=False),
        sa.Column('consumed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('ip', postgresql.CIDR(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "channel IN ('whatsapp', 'sms')", name='ck_otp_challenges_channel'
        ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        'ix_otp_challenges_phone_created',
        'otp_challenges',
        ['phone_e164', 'created_at'],
        unique=False,
    )
    op.create_table(
        'outbox_events',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('topic', sa.Text(), nullable=False),
        sa.Column('payload', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column('published_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_table(
        'payouts',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('week_start', sa.Date(), nullable=False),
        sa.Column('status', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "status IN ('brouillon', 'pret', 'paye')", name='ck_payouts_status'
        ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('week_start'),
    )
    op.create_table(
        'permissions',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('code', sa.Text(), nullable=False),
        sa.Column('label', sa.Text(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('code'),
    )
    op.create_table(
        'roles',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('code', sa.Text(), nullable=False),
        sa.Column('label', sa.Text(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('code'),
    )
    op.create_table(
        'users',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('phone_e164', sa.Text(), nullable=False),
        sa.Column('first_name', sa.Text(), nullable=False),
        sa.Column('last_name', sa.Text(), nullable=False),
        sa.Column('name_norm', sa.Text(), nullable=False),
        sa.Column('locale', sa.Text(), nullable=False),
        sa.Column('status', sa.Text(), nullable=False),
        sa.Column('country_code', sa.Text(), nullable=False),
        sa.Column('phone_verified_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("locale IN ('fr', 'wo')", name='ck_users_locale'),
        sa.CheckConstraint(
            "status IN ('active', 'suspended', 'deleted')", name='ck_users_status'
        ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('phone_e164'),
    )
    op.create_index(
        'users_name_trgm',
        'users',
        ['name_norm'],
        unique=False,
        postgresql_using='gin',
        postgresql_ops={'name_norm': 'gin_trgm_ops'},
    )
    op.create_table(
        'zones',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('parent_id', sa.UUID(), nullable=True),
        sa.Column('level', sa.Text(), nullable=False),
        sa.Column('name', sa.Text(), nullable=False),
        sa.Column('name_norm', sa.Text(), nullable=False),
        sa.Column('country_code', sa.Text(), nullable=False),
        sa.CheckConstraint(
            "level IN ('region', 'departement', 'commune', 'quartier')",
            name='ck_zones_level',
        ),
        sa.ForeignKeyConstraint(['parent_id'], ['zones.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )

    # 2. Tables dependant de users / zones / ledger / roles / document_types
    op.create_table(
        'audit_logs',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('actor_user_id', sa.UUID(), nullable=True),
        sa.Column('action', sa.Text(), nullable=False),
        sa.Column('entity_type', sa.Text(), nullable=True),
        sa.Column('entity_id', sa.UUID(), nullable=True),
        sa.Column('diff', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('ip', postgresql.CIDR(), nullable=True),
        sa.Column('occurred_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['actor_user_id'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        'ix_audit_logs_actor_occurred',
        'audit_logs',
        ['actor_user_id', 'occurred_at'],
        unique=False,
    )
    op.create_table(
        'blocklist',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('kind', sa.Text(), nullable=False),
        sa.Column('value_hash', sa.Text(), nullable=False),
        sa.Column('reason', sa.Text(), nullable=True),
        sa.Column('created_by', sa.UUID(), nullable=True),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("kind IN ('phone', 'device')", name='ck_blocklist_kind'),
        sa.ForeignKeyConstraint(['created_by'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('kind', 'value_hash', name='uq_blocklist_kind_value'),
    )
    op.create_table(
        'devices',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('fingerprint_hash', sa.Text(), nullable=False),
        sa.Column('platform', sa.Text(), nullable=True),
        sa.Column('push_token', sa.Text(), nullable=True),
        sa.Column('last_seen_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('blocked', sa.Boolean(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint(
            'user_id', 'fingerprint_hash', name='uq_devices_user_fingerprint'
        ),
    )
    op.create_index(
        'ix_devices_fingerprint_hash',
        'devices',
        ['fingerprint_hash'],
        unique=False,
    )
    op.create_table(
        'document_type_fields',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('document_type_id', sa.UUID(), nullable=False),
        sa.Column('key', sa.Text(), nullable=False),
        sa.Column('label', sa.Text(), nullable=False),
        sa.Column('data_type', sa.Text(), nullable=False),
        sa.Column('role', sa.Text(), nullable=False),
        sa.Column('required', sa.Boolean(), nullable=False),
        sa.Column('normalizer', sa.Text(), nullable=True),
        sa.Column('position', sa.Integer(), nullable=False),
        sa.CheckConstraint(
            "data_type IN ('text', 'date', 'number')", name='ck_doc_type_fields_type'
        ),
        sa.CheckConstraint(
            "role IN ('affiche', 'recherche', 'departage', 'verrou')",
            name='ck_doc_type_fields_role',
        ),
        sa.ForeignKeyConstraint(
            ['document_type_id'], ['document_types.id'], ondelete='CASCADE'
        ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint(
            'document_type_id', 'key', name='uq_doc_type_fields_type_key'
        ),
    )
    op.create_table(
        'ledger_entries',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('transaction_id', sa.UUID(), nullable=False),
        sa.Column('account_id', sa.UUID(), nullable=False),
        sa.Column('amount_xof', sa.Integer(), nullable=False),
        sa.Column('occurred_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['account_id'], ['ledger_accounts.id']),
        sa.ForeignKeyConstraint(['transaction_id'], ['ledger_transactions.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        'ix_ledger_entries_account_occurred',
        'ledger_entries',
        ['account_id', 'occurred_at'],
        unique=False,
    )
    op.create_index(
        'ix_ledger_entries_transaction_id',
        'ledger_entries',
        ['transaction_id'],
        unique=False,
    )
    op.create_table(
        'lost_searches',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('seeker_id', sa.UUID(), nullable=False),
        sa.Column('document_type_id', sa.UUID(), nullable=False),
        sa.Column('first_name_norm', sa.Text(), nullable=False),
        sa.Column('last_name_norm', sa.Text(), nullable=False),
        sa.Column(
            'attributes',
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.Column('zone_id', sa.UUID(), nullable=True),
        sa.Column('lost_on', sa.Date(), nullable=True),
        sa.Column('result', sa.Text(), nullable=True),
        sa.Column('tiebreak_attempts', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "result IS NULL OR result IN ('none', 'one', 'several')",
            name='ck_lost_searches_result',
        ),
        sa.ForeignKeyConstraint(['document_type_id'], ['document_types.id']),
        sa.ForeignKeyConstraint(['seeker_id'], ['users.id']),
        sa.ForeignKeyConstraint(['zone_id'], ['zones.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        'ix_lost_searches_seeker_created',
        'lost_searches',
        ['seeker_id', 'created_at'],
        unique=False,
    )
    op.create_table(
        'notifications',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('channel', sa.Text(), nullable=False),
        sa.Column('template', sa.Text(), nullable=False),
        sa.Column('payload', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('sent_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('read_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "channel IN ('push', 'sms', 'whatsapp')", name='ck_notifications_channel'
        ),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_table(
        'payout_items',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('payout_id', sa.UUID(), nullable=False),
        sa.Column('account_id', sa.UUID(), nullable=False),
        sa.Column('amount_xof', sa.Integer(), nullable=False),
        sa.Column('provider', sa.Text(), nullable=False),
        sa.Column('destination_hash', sa.Text(), nullable=True),
        sa.Column('status', sa.Text(), nullable=False),
        sa.Column('paid_by', sa.UUID(), nullable=True),
        sa.Column('paid_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('provider_ref', sa.Text(), nullable=True),
        sa.CheckConstraint(
            "status IN ('a_payer', 'paye')", name='ck_payout_items_status'
        ),
        sa.ForeignKeyConstraint(['account_id'], ['ledger_accounts.id']),
        sa.ForeignKeyConstraint(['paid_by'], ['users.id']),
        sa.ForeignKeyConstraint(['payout_id'], ['payouts.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_table(
        'points_ledger',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('delta', sa.Integer(), nullable=False),
        sa.Column('reason', sa.Text(), nullable=False),
        sa.Column('ref_type', sa.Text(), nullable=True),
        sa.Column('ref_id', sa.UUID(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        'ix_points_ledger_user_created',
        'points_ledger',
        ['user_id', 'created_at'],
        unique=False,
    )
    op.create_table(
        'relay_points',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('name', sa.Text(), nullable=False),
        sa.Column('zone_id', sa.UUID(), nullable=False),
        sa.Column('address', sa.Text(), nullable=False),
        sa.Column('landmark', sa.Text(), nullable=True),
        sa.Column(
            'geom',
            geoalchemy2.types.Geography(
                geometry_type='POINT',
                srid=4326,
                dimension=2,
                from_text='ST_GeogFromText',
                name='geography',
                nullable=False,
            ),
            nullable=False,
        ),
        sa.Column('hours', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('status', sa.Text(), nullable=False),
        sa.Column('manager_user_id', sa.UUID(), nullable=False),
        sa.Column('approved_by', sa.UUID(), nullable=True),
        sa.Column('approved_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "status IN ('en_validation', 'actif', 'suspendu', 'ferme')",
            name='ck_relay_points_status',
        ),
        sa.ForeignKeyConstraint(['approved_by'], ['users.id']),
        sa.ForeignKeyConstraint(['manager_user_id'], ['users.id']),
        sa.ForeignKeyConstraint(['zone_id'], ['zones.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        'ix_relay_points_geom',
        'relay_points',
        ['geom'],
        unique=False,
        postgresql_using='gist',
    )
    op.create_index(
        'ix_relay_points_zone_status',
        'relay_points',
        ['zone_id', 'status'],
        unique=False,
    )
    op.create_table(
        'role_permissions',
        sa.Column('role_id', sa.UUID(), nullable=False),
        sa.Column('permission_id', sa.UUID(), nullable=False),
        sa.ForeignKeyConstraint(['permission_id'], ['permissions.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['role_id'], ['roles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('role_id', 'permission_id'),
    )
    op.create_table(
        'settings',
        sa.Column('key', sa.Text(), nullable=False),
        sa.Column('value', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column('updated_by', sa.UUID(), nullable=True),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['updated_by'], ['users.id']),
        sa.PrimaryKeyConstraint('key'),
    )
    op.create_table(
        'status_events',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('entity_type', sa.Text(), nullable=False),
        sa.Column('entity_id', sa.UUID(), nullable=False),
        sa.Column('from_status', sa.Text(), nullable=True),
        sa.Column('to_status', sa.Text(), nullable=False),
        sa.Column('actor_user_id', sa.UUID(), nullable=True),
        sa.Column('reason', sa.Text(), nullable=True),
        sa.Column('occurred_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['actor_user_id'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        'ix_status_events_entity_occurred',
        'status_events',
        ['entity_type', 'entity_id', 'occurred_at'],
        unique=False,
    )
    op.create_table(
        'user_roles',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('role_id', sa.UUID(), nullable=False),
        sa.Column('scope_type', sa.Text(), nullable=False),
        sa.Column('scope_id', sa.UUID(), nullable=True),
        sa.Column('granted_by', sa.UUID(), nullable=True),
        sa.Column('granted_at', sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "scope_type IN ('global', 'relay')", name='ck_user_roles_scope_type'
        ),
        sa.ForeignKeyConstraint(['granted_by'], ['users.id']),
        sa.ForeignKeyConstraint(['role_id'], ['roles.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint(
            'user_id', 'role_id', 'scope_type', 'scope_id', name='uq_user_roles_scope'
        ),
    )

    # 3. found_reports, relay_agreements, relay_staff, search_alerts, sessions
    op.create_table(
        'found_reports',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('finder_id', sa.UUID(), nullable=False),
        sa.Column('relay_id', sa.UUID(), nullable=False),
        sa.Column('document_type_id', sa.UUID(), nullable=False),
        sa.Column('zone_found_id', sa.UUID(), nullable=True),
        sa.Column('first_name_norm', sa.Text(), nullable=False),
        sa.Column('last_name_norm', sa.Text(), nullable=False),
        sa.Column(
            'attributes',
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.Column(
            'tiebreak_hashes',
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.Column('verrou_enc', sa.LargeBinary(), nullable=True),
        sa.Column('photo_key', sa.Text(), nullable=True),
        sa.Column('deposit_code', sa.Text(), nullable=False),
        sa.Column('reward_choice', sa.Text(), nullable=True),
        sa.Column('status', sa.Text(), nullable=False),
        sa.Column('authority_name', sa.Text(), nullable=True),
        sa.Column('authority_ref', sa.Text(), nullable=True),
        sa.Column('deposited_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('secured_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('a_risque_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('closed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('closed_reason', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "reward_choice IS NULL OR reward_choice IN ('prime', 'don')",
            name='ck_found_reports_reward_choice',
        ),
        sa.CheckConstraint(
            "status IN ('en_attente_depot', 'securise', 'a_risque', 'reserve', 'restitue', 'expire', 'remis_aux_autorites')",
            name='ck_found_reports_status',
        ),
        sa.ForeignKeyConstraint(['document_type_id'], ['document_types.id']),
        sa.ForeignKeyConstraint(['finder_id'], ['users.id']),
        sa.ForeignKeyConstraint(['relay_id'], ['relay_points.id']),
        sa.ForeignKeyConstraint(['zone_found_id'], ['zones.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('deposit_code'),
    )
    op.create_index(
        'fr_first_trgm',
        'found_reports',
        ['first_name_norm'],
        unique=False,
        postgresql_using='gin',
        postgresql_ops={'first_name_norm': 'gin_trgm_ops'},
    )
    op.create_index(
        'fr_last_trgm',
        'found_reports',
        ['last_name_norm'],
        unique=False,
        postgresql_using='gin',
        postgresql_ops={'last_name_norm': 'gin_trgm_ops'},
    )
    op.create_index(
        'ix_found_reports_doc_status',
        'found_reports',
        ['document_type_id', 'status'],
        unique=False,
    )
    op.create_index(
        'ix_found_reports_relay_status',
        'found_reports',
        ['relay_id', 'status'],
        unique=False,
    )
    op.create_table(
        'relay_agreements',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('relay_id', sa.UUID(), nullable=False),
        sa.Column('version', sa.Text(), nullable=False),
        sa.Column('signed_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('file_key', sa.Text(), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(['relay_id'], ['relay_points.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_table(
        'relay_staff',
        sa.Column('relay_id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('role', sa.Text(), nullable=False),
        sa.Column('active', sa.Boolean(), nullable=False),
        sa.CheckConstraint("role IN ('manager', 'staff')", name='ck_relay_staff_role'),
        sa.ForeignKeyConstraint(['relay_id'], ['relay_points.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('relay_id', 'user_id'),
    )
    op.create_table(
        'search_alerts',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('lost_search_id', sa.UUID(), nullable=False),
        sa.Column('zone_id', sa.UUID(), nullable=True),
        sa.Column('active', sa.Boolean(), nullable=False),
        sa.Column('notified_at', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ['lost_search_id'], ['lost_searches.id'], ondelete='CASCADE'
        ),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['zone_id'], ['zones.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_table(
        'sessions',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('device_id', sa.UUID(), nullable=True),
        sa.Column('refresh_hash', sa.Text(), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('revoked_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['device_id'], ['devices.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )

    # 4. claims, envelopes, image_jobs, search_matches
    op.create_table(
        'claims',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('claimant_id', sa.UUID(), nullable=False),
        sa.Column('lost_search_id', sa.UUID(), nullable=False),
        sa.Column('found_report_id', sa.UUID(), nullable=False),
        sa.Column('status', sa.Text(), nullable=False),
        sa.Column('nin_attempts', sa.Integer(), nullable=False),
        sa.Column('nin_locked_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('risk_score', sa.Integer(), nullable=False),
        sa.Column(
            'risk_flags',
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column('pass_code_hash', sa.Text(), nullable=True),
        sa.Column('pass_expires_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('collected_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('cancelled_reason', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "status IN ('cree', 'verrous_valides', 'paiement_en_attente', 'paiement_verifie', 'pass_emis', 'retiree', 'expiree', 'annulee', 'refusee')",
            name='ck_claims_status',
        ),
        sa.ForeignKeyConstraint(['claimant_id'], ['users.id']),
        sa.ForeignKeyConstraint(['found_report_id'], ['found_reports.id']),
        sa.ForeignKeyConstraint(['lost_search_id'], ['lost_searches.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        'ix_claims_claimant_status',
        'claims',
        ['claimant_id', 'status'],
        unique=False,
    )
    op.create_index(
        'uq_claims_active_found_report',
        'claims',
        ['found_report_id'],
        unique=True,
        postgresql_where=sa.text("status NOT IN ('expiree', 'annulee', 'refusee')"),
    )
    op.create_table(
        'envelopes',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('number', sa.Text(), nullable=False),
        sa.Column('relay_id', sa.UUID(), nullable=False),
        sa.Column('found_report_id', sa.UUID(), nullable=True),
        sa.Column('status', sa.Text(), nullable=False),
        sa.Column('seal_photo_key', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "status IN ('vide', 'en_stock', 'reservee', 'remise', 'en_transit', 'perdue')",
            name='ck_envelopes_status',
        ),
        sa.ForeignKeyConstraint(['found_report_id'], ['found_reports.id']),
        sa.ForeignKeyConstraint(['relay_id'], ['relay_points.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('number'),
    )
    op.create_table(
        'image_jobs',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('found_report_id', sa.UUID(), nullable=False),
        sa.Column('object_key', sa.Text(), nullable=False),
        sa.Column('status', sa.Text(), nullable=False),
        sa.Column('result', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('confidence', sa.Float(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "status IN ('pending', 'done', 'failed')", name='ck_image_jobs_status'
        ),
        sa.ForeignKeyConstraint(
            ['found_report_id'], ['found_reports.id'], ondelete='CASCADE'
        ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_table(
        'search_matches',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('lost_search_id', sa.UUID(), nullable=False),
        sa.Column('found_report_id', sa.UUID(), nullable=False),
        sa.Column('score', sa.Float(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ['found_report_id'], ['found_reports.id'], ondelete='CASCADE'
        ),
        sa.ForeignKeyConstraint(
            ['lost_search_id'], ['lost_searches.id'], ondelete='CASCADE'
        ),
        sa.PrimaryKeyConstraint('id'),
    )

    # 5. claim_proofs, envelope_events, handovers, incidents
    op.create_table(
        'claim_proofs',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('claim_id', sa.UUID(), nullable=False),
        sa.Column('type', sa.Text(), nullable=False),
        sa.Column('file_key', sa.Text(), nullable=True),
        sa.Column('status', sa.Text(), nullable=False),
        sa.Column('reviewed_by', sa.UUID(), nullable=True),
        sa.Column('reviewed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('purge_at', sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint(
            "status IN ('pending', 'ok', 'ko')", name='ck_claim_proofs_status'
        ),
        sa.ForeignKeyConstraint(['claim_id'], ['claims.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['reviewed_by'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_table(
        'envelope_events',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('envelope_id', sa.UUID(), nullable=False),
        sa.Column('event_type', sa.Text(), nullable=False),
        sa.Column('actor_user_id', sa.UUID(), nullable=True),
        sa.Column('relay_id', sa.UUID(), nullable=True),
        sa.Column('payload', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('occurred_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['actor_user_id'], ['users.id']),
        sa.ForeignKeyConstraint(['envelope_id'], ['envelopes.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['relay_id'], ['relay_points.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        'ix_envelope_events_env_occurred',
        'envelope_events',
        ['envelope_id', 'occurred_at'],
        unique=False,
    )
    op.create_table(
        'handovers',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('claim_id', sa.UUID(), nullable=False),
        sa.Column('relay_id', sa.UUID(), nullable=False),
        sa.Column('handed_by_user_id', sa.UUID(), nullable=False),
        sa.Column('face_check', sa.Text(), nullable=False),
        sa.Column('proof_photo_key', sa.Text(), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('handed_at', sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "face_check IN ('ok', 'ko')", name='ck_handovers_face_check'
        ),
        sa.ForeignKeyConstraint(['claim_id'], ['claims.id']),
        sa.ForeignKeyConstraint(['handed_by_user_id'], ['users.id']),
        sa.ForeignKeyConstraint(['relay_id'], ['relay_points.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('claim_id'),
    )
    op.create_table(
        'incidents',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('kind', sa.Text(), nullable=False),
        sa.Column('claim_id', sa.UUID(), nullable=True),
        sa.Column('found_report_id', sa.UUID(), nullable=True),
        sa.Column('reporter_id', sa.UUID(), nullable=True),
        sa.Column('status', sa.Text(), nullable=False),
        sa.Column('assigned_to', sa.UUID(), nullable=True),
        sa.Column('resolution', sa.Text(), nullable=True),
        sa.Column('opened_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('closed_at', sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint(
            "kind IN ('fraude', 'non_conforme', 'litige', 'autre')",
            name='ck_incidents_kind',
        ),
        sa.CheckConstraint(
            "status IN ('ouvert', 'en_cours', 'clos')", name='ck_incidents_status'
        ),
        sa.ForeignKeyConstraint(['assigned_to'], ['users.id']),
        sa.ForeignKeyConstraint(['claim_id'], ['claims.id']),
        sa.ForeignKeyConstraint(['found_report_id'], ['found_reports.id']),
        sa.ForeignKeyConstraint(['reporter_id'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
    )

    # 6. payments et transfers (avec liaison FK circulaire ajoutee apres creation)
    op.create_table(
        'payments',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('claim_id', sa.UUID(), nullable=True),
        sa.Column('transfer_id', sa.UUID(), nullable=True),
        sa.Column('payer_id', sa.UUID(), nullable=False),
        sa.Column('amount_xof', sa.Integer(), nullable=False),
        sa.Column('provider', sa.Text(), nullable=False),
        sa.Column('reference', sa.Text(), nullable=False),
        sa.Column('purpose', sa.Text(), nullable=False),
        sa.Column('status', sa.Text(), nullable=False),
        sa.Column('submitted_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('verified_by', sa.UUID(), nullable=True),
        sa.Column('verified_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('reject_reason', sa.Text(), nullable=True),
        sa.Column('idempotency_key', sa.Text(), nullable=True),
        sa.CheckConstraint(
            "provider IN ('wave', 'orange_money')", name='ck_payments_provider'
        ),
        sa.CheckConstraint(
            "purpose IN ('claim', 'transfer')", name='ck_payments_purpose'
        ),
        sa.CheckConstraint(
            "status IN ('en_verification', 'valide', 'rejete', 'rembourse')",
            name='ck_payments_status',
        ),
        sa.ForeignKeyConstraint(['claim_id'], ['claims.id']),
        sa.ForeignKeyConstraint(['payer_id'], ['users.id']),
        sa.ForeignKeyConstraint(['verified_by'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('idempotency_key'),
        sa.UniqueConstraint('provider', 'reference', name='uq_payments_provider_ref'),
    )
    op.create_index(
        'ix_payments_status_submitted',
        'payments',
        ['status', 'submitted_at'],
        unique=False,
    )
    op.create_table(
        'transfers',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('found_report_id', sa.UUID(), nullable=False),
        sa.Column('from_relay_id', sa.UUID(), nullable=False),
        sa.Column('to_relay_id', sa.UUID(), nullable=False),
        sa.Column('requested_by', sa.UUID(), nullable=False),
        sa.Column('fee_payment_id', sa.UUID(), nullable=True),
        sa.Column('status', sa.Text(), nullable=False),
        sa.Column('in_transit_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('received_at', sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint(
            "status IN ('demande', 'paye', 'en_transit', 'recu', 'annule')",
            name='ck_transfers_status',
        ),
        sa.ForeignKeyConstraint(['fee_payment_id'], ['payments.id']),
        sa.ForeignKeyConstraint(['found_report_id'], ['found_reports.id']),
        sa.ForeignKeyConstraint(['from_relay_id'], ['relay_points.id']),
        sa.ForeignKeyConstraint(['requested_by'], ['users.id']),
        sa.ForeignKeyConstraint(['to_relay_id'], ['relay_points.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_foreign_key(
        'fk_payments_transfer_id_transfers',
        'payments',
        'transfers',
        ['transfer_id'],
        ['id'],
    )

    # 7. payment_proofs et refunds
    op.create_table(
        'payment_proofs',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('payment_id', sa.UUID(), nullable=False),
        sa.Column('file_key', sa.Text(), nullable=True),
        sa.Column('uploaded_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('purge_at', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(['payment_id'], ['payments.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_table(
        'refunds',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('payment_id', sa.UUID(), nullable=False),
        sa.Column('amount_xof', sa.Integer(), nullable=False),
        sa.Column('reason', sa.Text(), nullable=False),
        sa.Column('fee_borne_xof', sa.Integer(), nullable=False),
        sa.Column('status', sa.Text(), nullable=False),
        sa.Column('processed_by', sa.UUID(), nullable=True),
        sa.Column('processed_at', sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint(
            "status IN ('a_faire', 'effectue')", name='ck_refunds_status'
        ),
        sa.ForeignKeyConstraint(['payment_id'], ['payments.id']),
        sa.ForeignKeyConstraint(['processed_by'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('refunds')
    op.drop_table('payment_proofs')
    op.drop_constraint(
        'fk_payments_transfer_id_transfers', 'payments', type_='foreignkey'
    )
    op.drop_table('transfers')
    op.drop_index('ix_payments_status_submitted', table_name='payments')
    op.drop_table('payments')
    op.drop_table('incidents')
    op.drop_table('handovers')
    op.drop_index('ix_envelope_events_env_occurred', table_name='envelope_events')
    op.drop_table('envelope_events')
    op.drop_table('claim_proofs')
    op.drop_table('search_matches')
    op.drop_table('image_jobs')
    op.drop_table('envelopes')
    op.drop_index(
        'uq_claims_active_found_report',
        table_name='claims',
        postgresql_where=sa.text("status NOT IN ('expiree', 'annulee', 'refusee')"),
    )
    op.drop_index('ix_claims_claimant_status', table_name='claims')
    op.drop_table('claims')
    op.drop_table('sessions')
    op.drop_table('search_alerts')
    op.drop_table('relay_staff')
    op.drop_table('relay_agreements')
    op.drop_index('ix_found_reports_relay_status', table_name='found_reports')
    op.drop_index('ix_found_reports_doc_status', table_name='found_reports')
    op.drop_index(
        'fr_last_trgm',
        table_name='found_reports',
        postgresql_using='gin',
        postgresql_ops={'last_name_norm': 'gin_trgm_ops'},
    )
    op.drop_index(
        'fr_first_trgm',
        table_name='found_reports',
        postgresql_using='gin',
        postgresql_ops={'first_name_norm': 'gin_trgm_ops'},
    )
    op.drop_table('found_reports')
    op.drop_table('user_roles')
    op.drop_index('ix_status_events_entity_occurred', table_name='status_events')
    op.drop_table('status_events')
    op.drop_table('settings')
    op.drop_table('role_permissions')
    op.drop_index('ix_relay_points_zone_status', table_name='relay_points')
    op.drop_index('ix_relay_points_geom', table_name='relay_points', postgresql_using='gist')
    op.drop_table('relay_points')
    op.drop_index('ix_points_ledger_user_created', table_name='points_ledger')
    op.drop_table('points_ledger')
    op.drop_table('payout_items')
    op.drop_table('notifications')
    op.drop_index('ix_lost_searches_seeker_created', table_name='lost_searches')
    op.drop_table('lost_searches')
    op.drop_index('ix_ledger_entries_transaction_id', table_name='ledger_entries')
    op.drop_index('ix_ledger_entries_account_occurred', table_name='ledger_entries')
    op.drop_table('ledger_entries')
    op.drop_table('document_type_fields')
    op.drop_index('ix_devices_fingerprint_hash', table_name='devices')
    op.drop_table('devices')
    op.drop_table('blocklist')
    op.drop_index('ix_audit_logs_actor_occurred', table_name='audit_logs')
    op.drop_table('audit_logs')
    op.drop_table('zones')
    op.drop_index(
        'users_name_trgm',
        table_name='users',
        postgresql_using='gin',
        postgresql_ops={'name_norm': 'gin_trgm_ops'},
    )
    op.drop_table('users')
    op.drop_table('roles')
    op.drop_table('permissions')
    op.drop_table('payouts')
    op.drop_index('ix_otp_challenges_phone_created', table_name='otp_challenges')
    op.drop_table('otp_challenges')
    op.drop_table('ledger_transactions')
    op.drop_table('ledger_accounts')
    op.drop_table('fee_configs')
    op.drop_table('document_types')