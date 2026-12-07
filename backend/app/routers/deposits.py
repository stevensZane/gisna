from datetime import datetime, timezone
import hashlib
import secrets
import unicodedata

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.enums import (
    EnvelopeStatus,
    FoundReportStatus,
    RewardChoice,
    RoleCode,
)
from app.models.models import (
    DocumentType,
    Envelope,
    EnvelopeEvent,
    FoundReport,
    RelayPoint,
    StatusEvent,
    User,
)
from app.schemas.deposits import (
    DepositCreateIn,
    DepositOut,
    EnvelopeSecureIn,
    EnvelopeSecureOut,
)
from deps import get_current_user, get_user_role_codes

router = APIRouter()


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _normalize_text(value: str) -> str:
    lowered = value.strip().lower()
    without_accents = "".join(
        ch for ch in unicodedata.normalize("NFD", lowered) if unicodedata.category(ch) != "Mn"
    )
    tokens = sorted(part for part in without_accents.split() if part)
    return " ".join(tokens)


def _hash_tiebreak_value(raw_value: str) -> str:
    cleaned = raw_value.strip().lower()
    return hashlib.sha256(cleaned.encode("utf-8")).hexdigest()


def _generate_deposit_code(db: Session) -> str:
    for _ in range(10):
        code = f"DEP-{secrets.token_hex(3).upper()}"
        exists = db.scalar(select(FoundReport.id).where(FoundReport.deposit_code == code))
        if exists is None:
            return code
    return f"DEP-{secrets.token_hex(5).upper()}"


@router.post("", response_model=DepositOut, status_code=status.HTTP_201_CREATED)
def create_deposit(
    payload: DepositCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DepositOut:
    """Declaration d'une piece retrouvee par un citoyen avant depot au point relais."""
    doc_type = db.scalar(
        select(DocumentType).where(
            DocumentType.id == payload.document_type_id,
            DocumentType.active.is_(True),
        )
    )
    if doc_type is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Type de document introuvable ou inactif",
        )

    relay = db.scalar(select(RelayPoint).where(RelayPoint.id == payload.relay_id))
    if relay is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Point relais introuvable",
        )

    now = _utc_now()
    first_norm = _normalize_text(payload.first_name)
    last_norm = _normalize_text(payload.last_name)

    report = FoundReport(
        finder_id=current_user.id,
        relay_id=payload.relay_id,
        document_type_id=payload.document_type_id,
        zone_found_id=payload.zone_found_id,
        first_name_norm=first_norm,
        last_name_norm=last_norm,
        attributes=payload.attributes,
        tiebreak_hashes={"birth_date": _hash_tiebreak_value(payload.birth_date)},
        verrou_enc=payload.nin_last4.encode("utf-8"),
        photo_key=payload.photo_key,
        deposit_code=_generate_deposit_code(db),
        reward_choice=(
            payload.reward_choice.value
            if isinstance(payload.reward_choice, RewardChoice)
            else payload.reward_choice
        ),
        status=FoundReportStatus.EN_ATTENTE_DEPOT.value,
        deposited_at=now,
    )
    db.add(report)
    db.flush()

    db.add(
        StatusEvent(
            entity_type="found_report",
            entity_id=report.id,
            from_status=None,
            to_status=FoundReportStatus.EN_ATTENTE_DEPOT.value,
            actor_user_id=current_user.id,
            reason="Declaration initiale par le trouveur",
            occurred_at=now,
        )
    )

    db.commit()
    db.refresh(report)
    return DepositOut.model_validate(report)


@router.get("/mine", response_model=list[DepositOut])
def list_my_deposits(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DepositOut]:
    reports = db.scalars(
        select(FoundReport)
        .where(FoundReport.finder_id == current_user.id)
        .order_by(FoundReport.created_at.desc())
    ).all()
    return [DepositOut.model_validate(report) for report in reports]


@router.post("/secure-envelope", response_model=EnvelopeSecureOut)
def secure_envelope(
    payload: EnvelopeSecureIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EnvelopeSecureOut:
    """Prise en charge du pli scelle par le responsable de relais (sans saisie d'identite)."""
    roles = get_user_role_codes(current_user)
    if RoleCode.RELAY_MANAGER.value not in roles and RoleCode.ADMIN_SUPPORT.value not in roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Seul un responsable de point relais peut securiser une enveloppe",
        )

    report = db.scalar(
        select(FoundReport).where(FoundReport.deposit_code == payload.deposit_code.strip())
    )
    if report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Code de depot introuvable",
        )

    if report.status != FoundReportStatus.EN_ATTENTE_DEPOT.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ce depot ne peut plus etre securise dans son etat actuel",
        )

    relay = db.scalar(select(RelayPoint).where(RelayPoint.id == report.relay_id))
    if relay is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Point relais associe introuvable",
        )

    if relay.status != "actif":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Le point relais n'est pas encore actif",
        )

    if RoleCode.RELAY_MANAGER.value in roles and relay.manager_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Vous n'etes pas le responsable de ce point relais",
        )

    envelope_num = payload.envelope_number.strip()
    envelope = db.scalar(select(Envelope).where(Envelope.number == envelope_num))
    if envelope is not None and envelope.found_report_id is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ce numero d'enveloppe est deja rattache a un depot",
        )

    now = _utc_now()
    prev_status = report.status

    if envelope is None:
        envelope = Envelope(
            number=envelope_num,
            relay_id=report.relay_id,
            found_report_id=report.id,
            status=EnvelopeStatus.EN_STOCK.value,
            seal_photo_key=payload.seal_photo_key,
        )
        db.add(envelope)
        db.flush()
    else:
        envelope.relay_id = report.relay_id
        envelope.found_report_id = report.id
        envelope.status = EnvelopeStatus.EN_STOCK.value
        if payload.seal_photo_key:
            envelope.seal_photo_key = payload.seal_photo_key

    report.status = FoundReportStatus.SECURISE.value
    report.secured_at = now

    db.add(
        EnvelopeEvent(
            envelope_id=envelope.id,
            event_type="secured_in_relay",
            actor_user_id=current_user.id,
            relay_id=report.relay_id,
            payload={"found_report_id": str(report.id), "deposit_code": report.deposit_code},
            occurred_at=now,
        )
    )
    db.add(
        StatusEvent(
            entity_type="found_report",
            entity_id=report.id,
            from_status=prev_status,
            to_status=FoundReportStatus.SECURISE.value,
            actor_user_id=current_user.id,
            reason=f"Enveloppe {envelope_num} securisee",
            occurred_at=now,
        )
    )

    db.commit()
    db.refresh(envelope)
    db.refresh(report)

    return EnvelopeSecureOut(
        envelope_id=envelope.id,
        envelope_number=envelope.number,
        envelope_status=EnvelopeStatus(envelope.status),
        found_report_id=report.id,
        found_report_status=FoundReportStatus(report.status),
        secured_at=now,
    )