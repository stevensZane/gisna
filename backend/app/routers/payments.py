from datetime import date, datetime, timedelta, timezone
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import hash_secret
from app.models.enums import (
    ClaimStatus,
    EnvelopeStatus,
    FoundReportStatus,
    LedgerOwnerType,
    LedgerTransactionKind,
    PaymentProvider,
    PaymentPurpose,
    PaymentStatus,
    PayoutItemStatus,
    PayoutStatus,
    RefundStatus,
    RoleCode,
)
from app.models.models import (
    Claim,
    Envelope,
    FoundReport,
    LedgerAccount,
    LedgerEntry,
    LedgerTransaction,
    Payment,
    PaymentProof,
    Payout,
    PayoutItem,
    PointsLedger,
    Refund,
    StatusEvent,
    User,
)
from app.schemas.payments import (
    PaymentDecisionIn,
    PaymentOut,
    PaymentSubmitIn,
    RefundRequestIn,
    WalletSummaryOut,
)
from deps import get_current_user, require_roles

router = APIRouter()


class WithdrawalRequestIn(BaseModel):
    amount_xof: int = Field(gt=0)
    provider: PaymentProvider
    destination_phone: str | None = None
    idempotency_key: str | None = None


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _get_or_create_ledger_account(
    db: Session,
    owner_type: LedgerOwnerType,
    owner_id: uuid.UUID | None,
    kind: str,
    currency: str = "XOF",
) -> LedgerAccount:
    stmt = select(LedgerAccount).where(
        LedgerAccount.owner_type == owner_type.value,
        LedgerAccount.kind == kind,
    )
    if owner_id is None:
        stmt = stmt.where(LedgerAccount.owner_id.is_(None))
    else:
        stmt = stmt.where(LedgerAccount.owner_id == owner_id)

    account = db.scalar(stmt)
    if account is None:
        account = LedgerAccount(
            owner_type=owner_type.value,
            owner_id=owner_id,
            currency=currency,
            kind=kind,
        )
        db.add(account)
        db.flush()
    return account


def _compute_teranga_level(points: int) -> str:
    if points >= 1000:
        return "Ambassadeur Teranga"
    if points >= 300:
        return "Citoyen Solidaire"
    return "Contributeur"


@router.post("/submit", response_model=PaymentOut, status_code=status.HTTP_201_CREATED)
def submit_payment(
    payload: PaymentSubmitIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaymentOut:
    """Enregistre la soumission d'une reference de paiement Wave ou Orange Money."""
    if payload.idempotency_key:
        existing_idem = db.scalar(
            select(Payment).where(Payment.idempotency_key == payload.idempotency_key)
        )
        if existing_idem is not None:
            return PaymentOut.model_validate(existing_idem)

    provider_val = (
        payload.provider.value
        if isinstance(payload.provider, PaymentProvider)
        else payload.provider
    )
    ref_clean = payload.reference.strip()

    existing_ref = db.scalar(
        select(Payment).where(
            Payment.provider == provider_val,
            Payment.reference == ref_clean,
        )
    )
    if existing_ref is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cette reference de paiement a deja ete utilisee",
        )

    claim = db.scalar(
        select(Claim).where(
            Claim.id == payload.claim_id,
            Claim.claimant_id == current_user.id,
        )
    )
    if claim is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reclamation introuvable",
        )

    now = _utc_now()
    payment = Payment(
        claim_id=claim.id,
        payer_id=current_user.id,
        amount_xof=payload.amount_xof,
        provider=provider_val,
        reference=ref_clean,
        purpose=PaymentPurpose.CLAIM.value,
        status=PaymentStatus.EN_VERIFICATION.value,
        submitted_at=now,
        idempotency_key=payload.idempotency_key,
    )
    db.add(payment)
    db.flush()

    if payload.proof_key:
        db.add(
            PaymentProof(
                payment_id=payment.id,
                file_key=payload.proof_key,
                uploaded_at=now,
                purge_at=now + timedelta(days=settings.PURGE_AFTER_DAYS),
            )
        )

    if claim.status != ClaimStatus.PAIEMENT_EN_ATTENTE.value:
        prev_claim_status = claim.status
        claim.status = ClaimStatus.PAIEMENT_EN_ATTENTE.value
        db.add(
            StatusEvent(
                entity_type="claim",
                entity_id=claim.id,
                from_status=prev_claim_status,
                to_status=ClaimStatus.PAIEMENT_EN_ATTENTE.value,
                actor_user_id=current_user.id,
                reason="Paiement soumis en attente de verification",
                occurred_at=now,
            )
        )

    db.commit()
    db.refresh(payment)
    return PaymentOut.model_validate(payment)


@router.post("/{payment_id}/verify", response_model=PaymentOut)
def verify_payment(
    payment_id: uuid.UUID,
    payload: PaymentDecisionIn,
    current_user: User = Depends(require_roles(RoleCode.ADMIN_FINANCE.value)),
    db: Session = Depends(get_db),
) -> PaymentOut:
    """Valide ou rejette un paiement et credite le compte sequestre en cas de validation."""
    payment = db.scalar(select(Payment).where(Payment.id == payment_id))
    if payment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Paiement introuvable",
        )

    if payment.status != PaymentStatus.EN_VERIFICATION.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ce paiement n'est plus en attente de verification",
        )

    now = _utc_now()
    prev_payment_status = payment.status
    payment.verified_by = current_user.id
    payment.verified_at = now

    if not payload.approved:
        payment.status = PaymentStatus.REJETE.value
        payment.reject_reason = payload.reject_reason or "Paiement non confirme"
        db.add(
            StatusEvent(
                entity_type="payment",
                entity_id=payment.id,
                from_status=prev_payment_status,
                to_status=PaymentStatus.REJETE.value,
                actor_user_id=current_user.id,
                reason=payment.reject_reason,
                occurred_at=now,
            )
        )
        db.commit()
        db.refresh(payment)
        return PaymentOut.model_validate(payment)

    payment.status = PaymentStatus.VALIDE.value
    escrow_account = _get_or_create_ledger_account(
        db, LedgerOwnerType.ESCROW, None, "escrow_main"
    )
    tx = LedgerTransaction(
        kind=LedgerTransactionKind.PAYMENT_IN.value,
        ref_type="payment",
        ref_id=payment.id,
        idempotency_key=f"payment_in:{payment.id}",
        occurred_at=now,
    )
    db.add(tx)
    db.flush()

    db.add(
        LedgerEntry(
            transaction_id=tx.id,
            account_id=escrow_account.id,
            amount_xof=payment.amount_xof,
            occurred_at=now,
        )
    )

    if payment.claim_id is not None:
        claim = db.scalar(select(Claim).where(Claim.id == payment.claim_id))
        if claim is not None:
            prev_claim_status = claim.status
            claim.status = ClaimStatus.PASS_EMIS.value
            claim.pass_expires_at = now + timedelta(days=settings.PASS_VALIDITY_DAYS)
            db.add(
                StatusEvent(
                    entity_type="claim",
                    entity_id=claim.id,
                    from_status=prev_claim_status,
                    to_status=ClaimStatus.PASS_EMIS.value,
                    actor_user_id=current_user.id,
                    reason="Paiement valide : Pass emis",
                    occurred_at=now,
                )
            )

            report = db.scalar(
                select(FoundReport).where(FoundReport.id == claim.found_report_id)
            )
            if report is not None:
                prev_report_status = report.status
                report.status = FoundReportStatus.RESERVE.value
                db.add(
                    StatusEvent(
                        entity_type="found_report",
                        entity_id=report.id,
                        from_status=prev_report_status,
                        to_status=FoundReportStatus.RESERVE.value,
                        actor_user_id=current_user.id,
                        reason="Piece reservee suite au paiement valide",
                        occurred_at=now,
                    )
                )

            envelope = db.scalar(
                select(Envelope).where(Envelope.found_report_id == claim.found_report_id)
            )
            if envelope is not None:
                envelope.status = EnvelopeStatus.RESERVEE.value

    db.add(
        StatusEvent(
            entity_type="payment",
            entity_id=payment.id,
            from_status=prev_payment_status,
            to_status=PaymentStatus.VALIDE.value,
            actor_user_id=current_user.id,
            reason="Paiement valide et mis en sequestre",
            occurred_at=now,
        )
    )

    db.commit()
    db.refresh(payment)
    return PaymentOut.model_validate(payment)


@router.post("/refunds/request", response_model=PaymentOut)
def request_refund_validation(
    payload: RefundRequestIn,
    current_user: User = Depends(
        require_roles(RoleCode.ADMIN_FINANCE.value, RoleCode.ADMIN_SUPPORT.value)
    ),
    db: Session = Depends(get_db),
) -> PaymentOut:
    """Enregistre un remboursement soumis a validation et passe l'ecriture inverse du sequestre."""
    payment = db.scalar(select(Payment).where(Payment.id == payload.payment_id))
    if payment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Paiement introuvable",
        )

    if payment.status != PaymentStatus.VALIDE.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Seul un paiement valide peut faire l'objet d'un remboursement",
        )

    now = _utc_now()
    escrow_account = _get_or_create_ledger_account(
        db, LedgerOwnerType.ESCROW, None, "escrow_main"
    )
    refund_account = _get_or_create_ledger_account(
        db, LedgerOwnerType.REFUND, None, "refund_pool"
    )

    tx = LedgerTransaction(
        kind=LedgerTransactionKind.REFUND.value,
        ref_type="payment",
        ref_id=payment.id,
        idempotency_key=f"refund:{payment.id}",
        occurred_at=now,
    )
    db.add(tx)
    db.flush()

    db.add_all(
        [
            LedgerEntry(
                transaction_id=tx.id,
                account_id=escrow_account.id,
                amount_xof=-payment.amount_xof,
                occurred_at=now,
            ),
            LedgerEntry(
                transaction_id=tx.id,
                account_id=refund_account.id,
                amount_xof=payment.amount_xof,
                occurred_at=now,
            ),
        ]
    )

    db.add(
        Refund(
            payment_id=payment.id,
            amount_xof=payment.amount_xof,
            reason=payload.reason.strip(),
            fee_borne_xof=payload.fee_borne_xof,
            status=RefundStatus.A_FAIRE.value,
            processed_by=current_user.id,
            processed_at=now,
        )
    )

    prev_status = payment.status
    payment.status = PaymentStatus.REMBOURSE.value
    db.add(
        StatusEvent(
            entity_type="payment",
            entity_id=payment.id,
            from_status=prev_status,
            to_status=PaymentStatus.REMBOURSE.value,
            actor_user_id=current_user.id,
            reason=payload.reason.strip(),
            occurred_at=now,
        )
    )

    db.commit()
    db.refresh(payment)
    return PaymentOut.model_validate(payment)


@router.get("/wallet", response_model=WalletSummaryOut)
def get_wallet_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WalletSummaryOut:
    """Retourne le solde interne calcule depuis le ledger et le solde de Points Teranga."""
    account = db.scalar(
        select(LedgerAccount).where(
            LedgerAccount.owner_type == LedgerOwnerType.USER.value,
            LedgerAccount.owner_id == current_user.id,
            LedgerAccount.kind == "finder_reward",
        )
    )
    balance_xof = 0
    if account is not None:
        balance_xof = int(
            db.scalar(
                select(func.coalesce(func.sum(LedgerEntry.amount_xof), 0)).where(
                    LedgerEntry.account_id == account.id
                )
            )
            or 0
        )

    points_balance = int(
        db.scalar(
            select(func.coalesce(func.sum(PointsLedger.delta), 0)).where(
                PointsLedger.user_id == current_user.id
            )
        )
        or 0
    )

    return WalletSummaryOut(
        owner_type=LedgerOwnerType.USER.value,
        owner_id=current_user.id,
        balance_xof=balance_xof,
        points_balance=points_balance,
    )


@router.get("/me/transactions", response_model=list[dict])
def list_my_transactions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    """Retourne l'historique des transactions financieres du citoyen connecte."""
    account = db.scalar(
        select(LedgerAccount).where(
            LedgerAccount.owner_type == LedgerOwnerType.USER.value,
            LedgerAccount.owner_id == current_user.id,
            LedgerAccount.kind == "finder_reward",
        )
    )
    if account is None:
        return []

    rows = db.execute(
        select(LedgerEntry, LedgerTransaction)
        .join(LedgerTransaction, LedgerEntry.transaction_id == LedgerTransaction.id)
        .where(LedgerEntry.account_id == account.id)
        .order_by(desc(LedgerEntry.occurred_at))
    ).all()

    return [
        {
            "entry_id": str(entry.id),
            "transaction_id": str(tx.id),
            "kind": tx.kind,
            "amount_xof": entry.amount_xof,
            "ref_type": tx.ref_type,
            "ref_id": str(tx.ref_id) if tx.ref_id else None,
            "occurred_at": entry.occurred_at.isoformat(),
        }
        for entry, tx in rows
    ]


@router.post("/me/withdrawals", status_code=status.HTTP_201_CREATED, response_model=dict)
def request_my_withdrawal(
    payload: WithdrawalRequestIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Cree une demande de retrait de prime vers Wave ou Orange Money."""
    account = db.scalar(
        select(LedgerAccount).where(
            LedgerAccount.owner_type == LedgerOwnerType.USER.value,
            LedgerAccount.owner_id == current_user.id,
            LedgerAccount.kind == "finder_reward",
        )
    )
    balance_xof = 0
    if account is not None:
        balance_xof = int(
            db.scalar(
                select(func.coalesce(func.sum(LedgerEntry.amount_xof), 0)).where(
                    LedgerEntry.account_id == account.id
                )
            )
            or 0
        )

    if account is None or balance_xof < payload.amount_xof:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Solde insuffisant pour ce retrait",
        )

    now = _utc_now()
    week_monday = date.fromordinal(now.date().toordinal() - now.date().weekday())
    payout_batch = db.scalar(select(Payout).where(Payout.week_start == week_monday))
    if payout_batch is None:
        payout_batch = Payout(
            week_start=week_monday,
            status=PayoutStatus.PRET.value,
            created_at=now,
        )
        db.add(payout_batch)
        db.flush()

    dest_phone = (payload.destination_phone or current_user.phone_e164).strip()
    item = PayoutItem(
        payout_id=payout_batch.id,
        account_id=account.id,
        amount_xof=payload.amount_xof,
        provider=payload.provider.value,
        destination_hash=hash_secret(dest_phone),
        status=PayoutItemStatus.A_PAYER.value,
    )
    db.add(item)
    db.flush()

    tx = LedgerTransaction(
        kind=LedgerTransactionKind.PAYOUT.value,
        ref_type="payout_item",
        ref_id=item.id,
        idempotency_key=payload.idempotency_key or f"payout_req:{item.id}",
        occurred_at=now,
    )
    db.add(tx)
    db.flush()

    db.add(
        LedgerEntry(
            transaction_id=tx.id,
            account_id=account.id,
            amount_xof=-payload.amount_xof,
            occurred_at=now,
        )
    )
    db.commit()
    db.refresh(item)

    return {
        "payout_item_id": str(item.id),
        "amount_xof": item.amount_xof,
        "provider": item.provider,
        "status": item.status,
    }


@router.get("/me/rewards", response_model=dict)
def get_my_rewards(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Retourne les Points Teranga, le niveau citoyen et l'historique des points."""
    entries = db.scalars(
        select(PointsLedger)
        .where(PointsLedger.user_id == current_user.id)
        .order_by(desc(PointsLedger.created_at))
    ).all()
    total_points = sum(e.delta for e in entries)

    return {
        "user_id": str(current_user.id),
        "points_balance": total_points,
        "level": _compute_teranga_level(total_points),
        "history": [
            {
                "id": str(e.id),
                "delta": e.delta,
                "reason": e.reason,
                "created_at": e.created_at.isoformat(),
            }
            for e in entries
        ],
    }