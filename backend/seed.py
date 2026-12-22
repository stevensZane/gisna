from datetime import datetime, timedelta, timezone
import hashlib
import unicodedata
import uuid

from geoalchemy2.elements import WKTElement
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.security import hash_secret
from app.services.document_locks import ensure_default_nin_locks
from app.models.enums import (
    EnvelopeStatus,
    FoundReportStatus,
    RelayStatus,
    RewardChoice,
    RoleCode,
    ScopeType,
    UserStatus,
    ZoneLevel,
)
from app.models.models import (
    DocumentType,
    Envelope,
    FeeConfig,
    FoundReport,
    RelayPoint,
    Role,
    User,
    UserRole,
    Zone,
)

DEFAULT_SEED_PASSWORD = "GisnaTestPassword123!"


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _norm(value: str) -> str:
    lowered = value.strip().lower()
    no_accents = "".join(
        ch for ch in unicodedata.normalize("NFD", lowered) if unicodedata.category(ch) != "Mn"
    )
    return " ".join(sorted(part for part in no_accents.split() if part))


def _hash_val(value: str) -> str:
    return hashlib.sha256(value.strip().lower().encode("utf-8")).hexdigest()


def _get_or_create_role(db: Session, code: RoleCode, label: str) -> Role:
    role = db.scalar(select(Role).where(Role.code == code.value))
    if role is None:
        role = Role(code=code.value, label=label)
        db.add(role)
        db.flush()
    return role


def _get_or_create_user(
    db: Session,
    phone_e164: str,
    first_name: str,
    last_name: str,
    now: datetime,
    password: str = DEFAULT_SEED_PASSWORD,
) -> User:
    user = db.scalar(select(User).where(User.phone_e164 == phone_e164))
    if user is None:
        user = User(
            phone_e164=phone_e164,
            password_hash=hash_secret(password),
            password_updated_at=now,
            first_name=first_name,
            last_name=last_name,
            name_norm=_norm(f"{first_name} {last_name}"),
            locale="fr",
            status=UserStatus.ACTIVE.value,
            country_code="SN",
            phone_verified_at=now,
        )
        db.add(user)
        db.flush()
    elif user.password_hash is None:
        user.password_hash = hash_secret(password)
        user.password_updated_at = now
    return user


def _assign_role_if_missing(
    db: Session,
    user_id: uuid.UUID,
    role_id: uuid.UUID,
    scope_type: ScopeType = ScopeType.GLOBAL,
    scope_id: uuid.UUID | None = None,
    now: datetime | None = None,
) -> None:
    stmt = select(UserRole).where(
        UserRole.user_id == user_id,
        UserRole.role_id == role_id,
        UserRole.scope_type == scope_type.value,
    )
    if scope_id is None:
        stmt = stmt.where(UserRole.scope_id.is_(None))
    else:
        stmt = stmt.where(UserRole.scope_id == scope_id)

    if db.scalar(stmt) is None:
        db.add(
            UserRole(
                user_id=user_id,
                role_id=role_id,
                scope_type=scope_type.value,
                scope_id=scope_id,
                granted_at=now or _utc_now(),
            )
        )


def _get_or_create_zone(
    db: Session,
    name: str,
    level: ZoneLevel,
    parent_id: uuid.UUID | None,
) -> Zone:
    zone = db.scalar(
        select(Zone).where(
            Zone.name_norm == _norm(name),
            Zone.level == level.value,
        )
    )
    if zone is None:
        zone = Zone(
            parent_id=parent_id,
            level=level.value,
            name=name,
            name_norm=_norm(name),
            country_code="SN",
        )
        db.add(zone)
        db.flush()
    return zone


def _get_or_create_doc_type(
    db: Session,
    code: str,
    label_fr: str,
    label_wo: str,
) -> DocumentType:
    doc = db.scalar(select(DocumentType).where(DocumentType.code == code))
    if doc is None:
        doc = DocumentType(
            code=code,
            label_fr=label_fr,
            label_wo=label_wo,
            active=True,
            country_code="SN",
        )
        db.add(doc)
        db.flush()
    return doc


def run_seed() -> None:
    now = _utc_now()
    db = SessionLocal()
    try:
        # 1. Roles
        r_citizen = _get_or_create_role(db, RoleCode.CITIZEN, "Citoyen")
        r_relay = _get_or_create_role(db, RoleCode.RELAY_MANAGER, "Responsable Point Relais")
        _get_or_create_role(db, RoleCode.RELAY_STAFF, "Agent Point Relais")
        r_finance = _get_or_create_role(db, RoleCode.ADMIN_FINANCE, "Administrateur Finance")
        r_support = _get_or_create_role(db, RoleCode.ADMIN_SUPPORT, "Administrateur Support")
        _get_or_create_role(db, RoleCode.ADMIN_VIEWER, "Lecteur Audit")

        # 2. Utilisateurs de test
        u_support = _get_or_create_user(db, "+221770000001", "Awa", "Support", now)
        u_finance = _get_or_create_user(db, "+221770000002", "Moussa", "Finance", now)
        u_manager = _get_or_create_user(db, "+221770000003", "Fatou", "Relais", now)
        u_finder = _get_or_create_user(db, "+221770000004", "Ibrahima", "Trouveur", now)
        u_seeker = _get_or_create_user(db, "+221770000005", "Cheikh", "Diop", now)

        _assign_role_if_missing(db, u_support.id, r_support.id, ScopeType.GLOBAL, None, now)
        _assign_role_if_missing(db, u_finance.id, r_finance.id, ScopeType.GLOBAL, None, now)
        _assign_role_if_missing(db, u_manager.id, r_citizen.id, ScopeType.GLOBAL, None, now)
        _assign_role_if_missing(db, u_finder.id, r_citizen.id, ScopeType.GLOBAL, None, now)
        _assign_role_if_missing(db, u_seeker.id, r_citizen.id, ScopeType.GLOBAL, None, now)

        # 3. Zones (Dakar -> Plateau)
        z_region = _get_or_create_zone(db, "Dakar", ZoneLevel.REGION, None)
        z_dept = _get_or_create_zone(db, "Dakar", ZoneLevel.DEPARTEMENT, z_region.id)
        z_commune = _get_or_create_zone(db, "Plateau", ZoneLevel.COMMUNE, z_dept.id)
        z_quartier = _get_or_create_zone(db, "Plateau Centre", ZoneLevel.QUARTIER, z_commune.id)

        # 4. Types de documents
        doc_cni = _get_or_create_doc_type(
            db, "CNI", "Carte Nationale d'Identite (CNI)", "Kartu Identite"
        )
        doc_passport = _get_or_create_doc_type(
            db, "PASSEPORT", "Passeport", "Passepor"
        )
        _get_or_create_doc_type(
            db, "PERMIS", "Permis de conduire", "Permi"
        )

        # 5. Configuration tarifaire (2500 FCFA : 40% trouveur, 20% relais, 40% plateforme)
        existing_fee = db.scalar(select(FeeConfig).limit(1))
        if existing_fee is None:
            db.add(
                FeeConfig(
                    effective_from=now - timedelta(days=30),
                    price_total_xof=2500,
                    relay_share_xof=500,
                    finder_share_xof=1000,
                    platform_share_xof=1000,
                    relay_share_pct=20,
                    finder_share_pct=40,
                    platform_share_pct=40,
                    transfer_fee_xof=1000,
                )
            )

        # 6. Point relais actif
        relay_name = "Relais GISNA Plateau"
        relay = db.scalar(select(RelayPoint).where(RelayPoint.name == relay_name))
        if relay is None:
            relay = RelayPoint(
                name=relay_name,
                zone_id=z_quartier.id,
                address="Avenue Georges Pompidou, Dakar",
                landmark="Face Marche Sandaga",
                geom=WKTElement("POINT(-17.4380 14.6690)", srid=4326),
                hours={"lun_sam": "08:30-19:00"},
                status=RelayStatus.ACTIF.value,
                manager_user_id=u_manager.id,
                approved_by=u_support.id,
                approved_at=now,
            )
            db.add(relay)
            db.flush()

        _assign_role_if_missing(
            db, u_manager.id, r_relay.id, ScopeType.RELAY, relay.id, now
        )

        # 7. Deux pieces declarees pour tester la recherche et le depot
        seed_reports = [
            {
                "deposit_code": "DEP-SEED01",
                "envelope_number": "ENV-SEED01",
                "document_type_id": doc_cni.id,
                "first_name": "Cheikh",
                "last_name": "Diop",
                "birth_date": "1996-05-14",
                "expiration_date": "2031-05-14",
                "nin_last4": "4821",
                "document_suffix": "4821",
                "reward_choice": RewardChoice.PRIME.value,
                "status": FoundReportStatus.SECURISE.value,
                "env_status": EnvelopeStatus.EN_STOCK.value,
                "secured_at": now - timedelta(days=1),
            },
            {
                "deposit_code": "DEP-SEED02",
                "envelope_number": "ENV-SEED02",
                "document_type_id": doc_passport.id,
                "first_name": "Aminata",
                "last_name": "Ndiaye",
                "birth_date": "1999-11-02",
                "expiration_date": "2030-11-02",
                "nin_last4": None,
                "document_suffix": "9B2K",
                "reward_choice": RewardChoice.DON.value,
                "status": FoundReportStatus.EN_ATTENTE_DEPOT.value,
                "env_status": None,
                "secured_at": None,
            },
        ]

        for item in seed_reports:
            report = db.scalar(
                select(FoundReport).where(FoundReport.deposit_code == item["deposit_code"])
            )
            if report is None:
                report = FoundReport(
                    finder_id=u_finder.id,
                    relay_id=relay.id,
                    document_type_id=item["document_type_id"],
                    zone_found_id=z_quartier.id,
                    first_name_norm=_norm(item["first_name"]),
                    last_name_norm=_norm(item["last_name"]),
                    attributes={"lieu_approx": "Plateau", "expiration_date": item["expiration_date"]},
                    tiebreak_hashes={
                        "birth_date": _hash_val(item["birth_date"]),
                        "expiration_date": _hash_val(item["expiration_date"]),
                        "document_suffix": _hash_val(item["document_suffix"]),
                    },
                    verrou_enc=item["document_suffix"].encode("utf-8"),
                    photo_key="seed/blurred_doc.jpg",
                    deposit_code=item["deposit_code"],
                    reward_choice=item["reward_choice"],
                    status=item["status"],
                    deposited_at=now - timedelta(days=2),
                    secured_at=item["secured_at"],
                )
                db.add(report)
                db.flush()

            if item["env_status"] is not None:
                env = db.scalar(
                    select(Envelope).where(Envelope.number == item["envelope_number"])
                )
                if env is None:
                    db.add(
                        Envelope(
                            number=item["envelope_number"],
                            relay_id=relay.id,
                            found_report_id=report.id,
                            status=item["env_status"],
                            seal_photo_key="seed/seal.jpg",
                        )
                    )

        ensure_default_nin_locks(db)
        db.commit()
        print("[SEED] Donnees initiales GISNA pretes.")
        print(
            "Comptes de test : +221770000001 (support), +221770000002 (finance), "
            "+221770000003 (relais), +221770000004 (trouveur), +221770000005 (demandeur)"
        )
        print(f"Mot de passe de test : {DEFAULT_SEED_PASSWORD}")
        print(
            "Piece securisee de test : Cheikh Diop | naissance: 1996-05-14 | "
            "nin_last4: 4821 | expiration: 2031-05-14 | code depot: DEP-SEED01"
        )
    finally:
        db.close()


if __name__ == "__main__":
    run_seed()