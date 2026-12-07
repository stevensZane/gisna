import uuid

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.enums import PaymentProvider, RoleCode
from app.models.models import User
from app.routers import admin, auth, claims, deposits, payments, relays
from app.schemas.auth import UserMeOut, UserMeUpdateIn
from app.schemas.claims import ClaimOut
from app.schemas.deposits import (
    DepositCreateIn,
    DepositLookupIn,
    DepositOut,
    DepositReceiveIn,
    EnvelopeSecureOut,
    MyPiecesOut,
)
from app.schemas.payments import PaymentDecisionIn, PaymentOut, PaymentSubmitIn, WalletSummaryOut
from app.schemas.relays import HandoverOut, RelayOut
from deps import get_current_user, require_roles

router = APIRouter()


class ClaimPaymentIn(BaseModel):
    amount_xof: int
    provider: PaymentProvider
    reference: str
    proof_key: str | None = None
    idempotency_key: str | None = None


class AdminPaymentDecisionCompatIn(BaseModel):
    approved: bool
    reason: str | None = None


# --- 1. Profil & compte (/api/me) ---
@router.get("/me", response_model=UserMeOut)
def compat_get_me(current_user: User = Depends(get_current_user)) -> UserMeOut:
    return auth.get_me(current_user=current_user)


@router.patch("/me", response_model=UserMeOut)
def compat_patch_me(
    payload: UserMeUpdateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserMeOut:
    return auth.update_me(payload=payload, current_user=current_user, db=db)


# --- 2. Candidatures relais & espace relais ---
@router.post("/relay-applications", response_model=RelayOut, status_code=201)
def compat_create_relay_app(
    payload: relays.RelayApplicationCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RelayOut:
    return relays.create_relay_application(payload=payload, current_user=current_user, db=db)


@router.get("/relay-applications/me", response_model=RelayOut)
def compat_get_my_relay_app(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RelayOut:
    return relays.get_my_relay_application(current_user=current_user, db=db)


@router.patch("/relay-applications/me", response_model=RelayOut)
def compat_patch_my_relay_app(
    payload: relays.RelayApplicationUpdateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RelayOut:
    return relays.update_my_relay_application(payload=payload, current_user=current_user, db=db)


@router.post("/relay-applications/me/submit", response_model=RelayOut)
def compat_submit_my_relay_app(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RelayOut:
    return relays.resubmit_my_relay_application(current_user=current_user, db=db)


@router.get("/relay/me", response_model=RelayOut)
def compat_get_relay_me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RelayOut:
    return relays.get_my_relay(current_user=current_user, db=db)


@router.get("/relay/me/inventory", response_model=dict)
def compat_get_relay_inventory(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    return relays.get_my_relay_inventory(current_user=current_user, db=db)


@router.get("/relay/me/wallet", response_model=dict)
def compat_get_relay_wallet(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    return relays.get_my_relay_wallet(current_user=current_user, db=db)


@router.get("/relay/me/transactions", response_model=list[dict])
def compat_get_relay_transactions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    return relays.get_my_relay_transactions(current_user=current_user, db=db)


# --- 3. Declarations & reception au relais ---
@router.post("/found-reports", response_model=DepositOut, status_code=201)
def compat_create_found_report(
    payload: DepositCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DepositOut:
    return deposits.create_deposit(payload=payload, current_user=current_user, db=db)


@router.get("/found-reports/{report_id}", response_model=DepositOut)
def compat_get_found_report(
    report_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DepositOut:
    return deposits.get_found_report(report_id=report_id, current_user=current_user, db=db)


@router.get("/me/pieces", response_model=MyPiecesOut)
def compat_get_my_pieces(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MyPiecesOut:
    return deposits.list_my_pieces(current_user=current_user, db=db)


@router.post("/relay/deposits/lookup", response_model=DepositOut)
def compat_relay_deposit_lookup(
    payload: DepositLookupIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DepositOut:
    return deposits.lookup_relay_deposit(payload=payload, current_user=current_user, db=db)


@router.post("/relay/deposits/{deposit_id}/receive", response_model=EnvelopeSecureOut)
def compat_relay_deposit_receive(
    deposit_id: uuid.UUID,
    payload: DepositReceiveIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EnvelopeSecureOut:
    return deposits.receive_relay_deposit(
        deposit_id=deposit_id, payload=payload, current_user=current_user, db=db
    )


@router.post("/relay/deposits/{deposit_id}/handover", response_model=HandoverOut)
def compat_relay_deposit_handover(
    deposit_id: uuid.UUID,
    payload: relays.RelayHandoverByDepositIn,
    current_user: User = Depends(
        require_roles(RoleCode.RELAY_MANAGER.value, RoleCode.ADMIN_SUPPORT.value)
    ),
    db: Session = Depends(get_db),
) -> HandoverOut:
    return relays.complete_handover_by_deposit(
        deposit_id=deposit_id, payload=payload, current_user=current_user, db=db
    )


# --- 4 & 5. Reclamations & paiements par claim ---
@router.get("/me/claims", response_model=list[ClaimOut])
def compat_get_my_claims(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ClaimOut]:
    return claims.list_my_claims(current_user=current_user, db=db)


@router.post("/claims/{claim_id}/payments", response_model=PaymentOut, status_code=201)
def compat_submit_claim_payment(
    claim_id: uuid.UUID,
    payload: ClaimPaymentIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaymentOut:
    full_payload = PaymentSubmitIn(
        claim_id=claim_id,
        amount_xof=payload.amount_xof,
        provider=payload.provider,
        reference=payload.reference,
        proof_key=payload.proof_key,
        idempotency_key=payload.idempotency_key,
    )
    return payments.submit_payment(payload=full_payload, current_user=current_user, db=db)


@router.post("/admin/payments/{payment_id}/decision", response_model=PaymentOut)
def compat_admin_payment_decision(
    payment_id: uuid.UUID,
    payload: AdminPaymentDecisionCompatIn,
    current_user: User = Depends(require_roles(RoleCode.ADMIN_FINANCE.value)),
    db: Session = Depends(get_db),
) -> PaymentOut:
    decision = PaymentDecisionIn(approved=payload.approved, reject_reason=payload.reason)
    return payments.verify_payment(
        payment_id=payment_id, payload=decision, current_user=current_user, db=db
    )


# --- 7. Wallet, transactions, retraits et recompenses citoyen ---
@router.get("/me/wallet", response_model=WalletSummaryOut)
def compat_get_me_wallet(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WalletSummaryOut:
    return payments.get_wallet_summary(current_user=current_user, db=db)


@router.get("/me/transactions", response_model=list[dict])
def compat_get_me_transactions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    return payments.list_my_transactions(current_user=current_user, db=db)


@router.post("/me/withdrawals", status_code=201, response_model=dict)
def compat_post_me_withdrawals(
    payload: payments.WithdrawalRequestIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    return payments.request_my_withdrawal(payload=payload, current_user=current_user, db=db)


@router.get("/me/rewards", response_model=dict)
def compat_get_me_rewards(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    return payments.get_my_rewards(current_user=current_user, db=db)