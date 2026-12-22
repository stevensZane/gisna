"""Jeu de donnees de demonstration GISNA (additif et relancable).

Depuis le dossier backend : ``python seed_full.py``.
Les comptes utilisent des numeros fictifs reserves a la demonstration.
Tous les comptes de ce jeu partagent le mot de passe de test de seed.py.
"""

from datetime import date, datetime, timedelta, timezone
import hashlib
import unicodedata

from geoalchemy2.elements import WKTElement
from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.security import hash_secret
from seed import DEFAULT_SEED_PASSWORD
from app.services.document_locks import ensure_default_nin_locks
from app.models.enums import (
    ClaimStatus,
    EnvelopeStatus,
    FoundReportStatus,
    LedgerOwnerType,
    LedgerTransactionKind,
    PaymentPurpose,
    PaymentProvider,
    PaymentStatus,
    RelayStatus,
    RewardChoice,
    RoleCode,
    ScopeType,
    TransferStatus,
    ZoneLevel,
)
from app.models.models import (
    Claim,
    DocumentType,
    Envelope,
    EnvelopeEvent,
    FeeConfig,
    FoundReport,
    Handover,
    LedgerAccount,
    LedgerEntry,
    LedgerTransaction,
    LostSearch,
    Notification,
    Payment,
    PaymentProof,
    PointsLedger,
    RelayPoint,
    RelayStaff,
    Role,
    SearchAlert,
    SearchMatch,
    StatusEvent,
    Transfer,
    User,
    UserRole,
    Zone,
)


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def norm(value: str) -> str:
    value = unicodedata.normalize("NFD", value.strip().lower())
    value = "".join(ch for ch in value if unicodedata.category(ch) != "Mn")
    return " ".join(sorted(value.split()))


def hashed(value: str) -> str:
    return hashlib.sha256(value.strip().lower().encode("utf-8")).hexdigest()


def by_code(db, model, code: str):
    return db.scalar(select(model).where(model.code == code))


def get_user(db, number: str, first: str, last: str, now: datetime) -> User:
    user = db.scalar(select(User).where(User.phone_e164 == number))
    if user is None:
        user = User(
            phone_e164=number,
            password_hash=hash_secret(DEFAULT_SEED_PASSWORD),
            password_updated_at=now,
            first_name=first,
            last_name=last,
            name_norm=norm(f"{first} {last}"),
            locale="fr",
            status="active",
            country_code="SN",
            phone_verified_at=now,
        )
        db.add(user)
        db.flush()
    elif user.password_hash is None:
        user.password_hash = hash_secret(DEFAULT_SEED_PASSWORD)
        user.password_updated_at = now
    return user


def get_zone(db, name: str, level: ZoneLevel, parent_id=None) -> Zone:
    zone = db.scalar(
        select(Zone).where(Zone.name_norm == norm(name), Zone.level == level.value)
    )
    if zone is None:
        zone = Zone(
            name=name,
            name_norm=norm(name),
            level=level.value,
            parent_id=parent_id,
            country_code="SN",
        )
        db.add(zone)
        db.flush()
    return zone


def get_or_create_account(db, owner_type: str, owner_id, kind: str) -> LedgerAccount:
    query = select(LedgerAccount).where(
        LedgerAccount.owner_type == owner_type, LedgerAccount.kind == kind
    )
    query = query.where(
        LedgerAccount.owner_id.is_(None)
        if owner_id is None
        else LedgerAccount.owner_id == owner_id
    )
    account = db.scalar(query)
    if account is None:
        account = LedgerAccount(
            owner_type=owner_type, owner_id=owner_id, kind=kind, currency="XOF"
        )
        db.add(account)
        db.flush()
    return account


def run_seed_full() -> None:
    # Reuse the compact seed for the canonical roles, document types and first relay.
    from seed import run_seed

    run_seed()
    db = SessionLocal()
    now = now_utc()
    try:
        roles = {
            code: db.scalar(select(Role).where(Role.code == code.value))
            for code in RoleCode
        }
        support = db.scalar(select(User).where(User.phone_e164 == "+221770000001"))
        finance = db.scalar(select(User).where(User.phone_e164 == "+221770000002"))
        manager = db.scalar(select(User).where(User.phone_e164 == "+221770000003"))
        plateau = db.scalar(select(Zone).where(Zone.name_norm == "centre plateau", Zone.level == "quartier"))
        if plateau is None:
            plateau = db.scalar(select(Zone).where(Zone.level == "quartier"))
        if not all((support, finance, manager, plateau)):
            raise RuntimeError("Le seed de base n'a pas cree les donnees GISNA attendues")
        for account in (support, finance, manager):
            if account.password_hash is None:
                account.password_hash = hash_secret(DEFAULT_SEED_PASSWORD)
                account.password_updated_at = now

        people = [
            ("006", "Mariama", "Ndiaye"), ("007", "Ousmane", "Fall"),
            ("008", "Aminata", "Sow"), ("009", "Mamadou", "Ba"),
            ("010", "Khady", "Diallo"), ("011", "Abdou", "Diouf"),
            ("012", "Ndeye", "Gueye"), ("013", "Ibrahima", "Sarr"),
            ("014", "Aissatou", "Kane"), ("015", "Babacar", "Faye"),
            ("016", "Rokhaya", "Seck"), ("017", "Modou", "Cisse"),
            ("018", "Fatou", "Sy"), ("019", "Cheikh", "Dieng"),
            ("020", "Astou", "Camara"), ("021", "Pape", "Ndao"),
        ]
        users = {
            first: get_user(db, f"+221770000{suffix}", first, last, now)
            for suffix, first, last in people
        }
        citizen_role = roles[RoleCode.CITIZEN]
        for user in users.values():
            if db.scalar(select(UserRole).where(
                UserRole.user_id == user.id,
                UserRole.role_id == citizen_role.id,
                UserRole.scope_type == ScopeType.GLOBAL.value,
                UserRole.scope_id.is_(None),
            )) is None:
                db.add(UserRole(user_id=user.id, role_id=citizen_role.id,
                                scope_type=ScopeType.GLOBAL.value, granted_at=now))

        # Arbre territorial de demonstration dans la region de Dakar.
        region = db.scalar(select(Zone).where(Zone.name_norm == "dakar", Zone.level == "region"))
        dept = db.scalar(select(Zone).where(Zone.name_norm == "dakar", Zone.level == "departement"))
        if region is None:
            region = get_zone(db, "Dakar", ZoneLevel.REGION)
        if dept is None:
            dept = get_zone(db, "Dakar", ZoneLevel.DEPARTEMENT, region.id)
        plateau_commune = get_zone(db, "Plateau", ZoneLevel.COMMUNE, dept.id)
        medina = get_zone(db, "Medina", ZoneLevel.COMMUNE, dept.id)
        almadies = get_zone(db, "Almadies", ZoneLevel.COMMUNE, dept.id)
        quartiers = [
            plateau,
            get_zone(db, "Medina Centre", ZoneLevel.QUARTIER, medina.id),
            get_zone(db, "Fass", ZoneLevel.QUARTIER, medina.id),
            get_zone(db, "Ouakam", ZoneLevel.QUARTIER, almadies.id),
        ]
        # Keep parent links correct where the base seed already supplied the zone.
        if plateau.parent_id is None:
            plateau.parent_id = plateau_commune.id

        doc_types = {
            d.code: d for d in db.scalars(select(DocumentType)).all()
        }
        cni = doc_types["CNI"]
        passport = doc_types["PASSEPORT"]
        permis = doc_types.get("PERMIS", cni)

        relays = [
            db.scalar(select(RelayPoint).where(RelayPoint.name == "Relais GISNA Plateau")),
        ]
        relay_specs = [
            ("Relais GISNA Medina", quartiers[1], "Rue 13, Medina", "Pres de la mairie", "POINT(-17.4480 14.6850)", manager),
            ("Relais GISNA Ouakam", quartiers[3], "Route de la Corniche, Ouakam", "Carrefour de la mosquee", "POINT(-17.4900 14.7230)", users["Mariama"]),
            ("Relais GISNA Fass", quartiers[2], "Avenue Blaise Diagne, Fass", "A cote du marche", "POINT(-17.4550 14.6800)", users["Ousmane"]),
        ]
        for name, zone, address, landmark, geom, relay_manager in relay_specs:
            relay = db.scalar(select(RelayPoint).where(RelayPoint.name == name))
            if relay is None:
                relay = RelayPoint(name=name, zone_id=zone.id, address=address,
                    landmark=landmark, geom=WKTElement(geom, srid=4326),
                    hours={"lun_sam": "08:00-19:00"}, status=RelayStatus.ACTIF.value,
                    manager_user_id=relay_manager.id, approved_by=support.id, approved_at=now-timedelta(days=45))
                db.add(relay)
                db.flush()
            relays.append(relay)
            role = roles[RoleCode.RELAY_MANAGER]
            if db.scalar(select(UserRole).where(UserRole.user_id == relay_manager.id,
                UserRole.role_id == role.id, UserRole.scope_type == ScopeType.RELAY.value,
                UserRole.scope_id == relay.id)) is None:
                db.add(UserRole(user_id=relay_manager.id, role_id=role.id,
                    scope_type=ScopeType.RELAY.value, scope_id=relay.id, granted_at=now))
            if db.scalar(select(RelayStaff).where(RelayStaff.relay_id == relay.id,
                RelayStaff.user_id == relay_manager.id)) is None:
                db.add(RelayStaff(relay_id=relay.id, user_id=relay_manager.id, role="manager", active=True))
        db.flush()
        relays = [r for r in relays if r is not None]
        plateau_relay = relays[0]
        doc_cycle = [cni, passport, cni, permis, cni, passport, cni, cni, permis, passport,
                     cni, permis, passport, cni, cni, passport, permis, cni]
        finders = list(users.values())
        report_rows = [
            ("Awa", "Diop", "securise", "prime", "4821", 1),
            ("Moussa", "Sarr", "securise", "don", "1367", 2),
            ("Fatou", "Ndiaye", "en_attente_depot", "prime", "8024", 0),
            ("Cheikh", "Fall", "reserve", "prime", "9150", 3),
            ("Mariama", "Ba", "restitue", "don", "6612", 4),
            ("Ousmane", "Gueye", "a_risque", "prime", "2408", 5),
            ("Aminata", "Diallo", "securise", "prime", "7381", 6),
            ("Mamadou", "Diouf", "securise", "don", "5209", 7),
            ("Khady", "Kane", "expire", "don", "1843", 8),
            ("Abdou", "Faye", "securise", "prime", "4062", 9),
            ("Ndeye", "Seck", "remis_aux_autorites", "don", "9751", 10),
            ("Ibrahima", "Cisse", "securise", "prime", "3318", 11),
            ("Aissatou", "Sy", "reserve", "prime", "6175", 12),
            ("Babacar", "Dieng", "securise", "don", "2930", 13),
            ("Rokhaya", "Camara", "en_attente_depot", "prime", "8546", 14),
            ("Modou", "Ba", "securise", "prime", "5724", 15),
            ("Astou", "Sow", "securise", "don", "7480", 0),
            ("Awa", "Gueye", "securise", "prime", "1039", 2),
        ]
        reports = []
        for idx, (first, last, status, reward, last4, finder_i) in enumerate(report_rows, start=1):
            code = f"FULL-DEP-{idx:03d}"
            report = db.scalar(select(FoundReport).where(FoundReport.deposit_code == code))
            if report is None:
                deposited = now - timedelta(days=idx * 2)
                secured = deposited + timedelta(hours=5) if status != "en_attente_depot" else None
                closed = now - timedelta(days=1) if status in ("restitue", "expire", "remis_aux_autorites") else None
                report = FoundReport(
                    finder_id=finders[finder_i].id, relay_id=relays[idx % len(relays)].id,
                    document_type_id=doc_cycle[idx - 1].id, zone_found_id=quartiers[idx % len(quartiers)].id,
                    first_name_norm=norm(first), last_name_norm=norm(last),
                    attributes={"lieu_approx": quartiers[idx % len(quartiers)].name,
                                "couleur": ["bleu", "noir", "marron", "rouge"][idx % 4],
                                "expiration_date": f"203{idx % 4}-0{idx % 9 + 1}-1{idx % 8 + 1}"},
                    tiebreak_hashes={"birth_date": hashed(f"199{idx % 10}-0{idx % 9 + 1}-1{idx % 8 + 1}"),
                                     "document_suffix": hashed(last4)},
                    verrou_enc=last4.encode("utf-8"),
                    photo_key=f"seed_full/doc_{idx:03d}_blurred.jpg",
                    deposit_code=code, reward_choice=reward, status=status,
                    deposited_at=deposited, secured_at=secured,
                    a_risque_at=deposited + timedelta(days=1) if status == "a_risque" else None,
                    expires_at=deposited + timedelta(days=90), closed_at=closed,
                    closed_reason="Delai depasse" if status == "expire" else
                        ("Remis aux autorites" if status == "remis_aux_autorites" else None),
                    authority_name="Commissariat du Plateau" if status == "remis_aux_autorites" else None,
                    authority_ref=f"PV-2026-{idx:04d}" if status == "remis_aux_autorites" else None,
                )
                db.add(report)
                db.flush()
            reports.append(report)
            env = db.scalar(select(Envelope).where(Envelope.number == f"FULL-ENV-{idx:03d}"))
            if env is None and status != "en_attente_depot":
                env_status = (EnvelopeStatus.RESERVEE.value if status == "reserve" else
                    EnvelopeStatus.REMISE.value if status == "restitue" else EnvelopeStatus.EN_STOCK.value)
                env = Envelope(number=f"FULL-ENV-{idx:03d}", relay_id=report.relay_id,
                    found_report_id=report.id, status=env_status,
                    seal_photo_key=f"seed_full/seal_{idx:03d}.jpg")
                db.add(env)
                db.flush()
                db.add(EnvelopeEvent(envelope_id=env.id, event_type="depot_securise",
                    actor_user_id=manager.id, relay_id=report.relay_id,
                    payload={"deposit_code": code}, occurred_at=report.secured_at or report.deposited_at))
                if status == "restitue":
                    db.add(EnvelopeEvent(envelope_id=env.id, event_type="remise_usager",
                        actor_user_id=manager.id, relay_id=report.relay_id,
                        payload={"source": "seed_full"}, occurred_at=closed or now))

        # Searches include empty, unique and multiple-result cases for the finder screens.
        searches = []
        search_specs = [
            ("Cheikh", "Fall", 0, "one", 3), ("Mariama", "Ba", 1, "one", 4),
            ("Khady", "Kane", 2, "one", 8), ("Awa", "Diop", 3, "several", 1),
            ("Ndeye", "Seck", 4, "one", 10), ("Ousmane", "Gueye", 5, "one", 5),
            ("Aminata", "Diallo", 6, "one", 6), ("Abdou", "Faye", 7, "one", 9),
            ("Astou", "Sow", 8, "one", 16), ("Personne", "Inconnue", 9, "none", None),
            ("Ibrahima", "Cisse", 10, "one", 11), ("Aissatou", "Sy", 11, "one", 12),
        ]
        for idx, (first, last, user_idx, result, report_idx) in enumerate(search_specs, start=1):
            search = db.scalar(select(LostSearch).where(LostSearch.first_name_norm == norm(first),
                LostSearch.last_name_norm == norm(last), LostSearch.seeker_id == finders[user_idx].id))
            if search is None:
                search = LostSearch(seeker_id=finders[user_idx].id,
                    document_type_id=doc_cycle[(idx - 1) % len(doc_cycle)].id,
                    first_name_norm=norm(first), last_name_norm=norm(last),
                    attributes={"ville": "Dakar"}, zone_id=quartiers[idx % len(quartiers)].id,
                    lost_on=(now - timedelta(days=idx * 3)).date(), result=result,
                    tiebreak_attempts=1 if result == "one" else 0,
                    created_at=now - timedelta(days=idx))
                db.add(search)
                db.flush()
                if report_idx is not None:
                    match = SearchMatch(lost_search_id=search.id,
                        found_report_id=reports[report_idx].id,
                        score=0.96 if result == "one" else 0.78,
                        created_at=search.created_at)
                    db.add(match)
                    if idx in (1, 4, 7):
                        db.add(SearchAlert(user_id=search.seeker_id,
                            lost_search_id=search.id, zone_id=search.zone_id,
                            active=True, notified_at=search.created_at + timedelta(minutes=3)))
            searches.append(search)

        # Six end-to-end claims in distinct states, including verified, waiting, refused,
        # collected and expired flows. Avoid creating a second active claim per report.
        claim_specs = [
            (0, 3, ClaimStatus.PASS_EMIS.value),
            (1, 4, ClaimStatus.RETIREE.value),
            (2, 8, ClaimStatus.REFUSEE.value),
            (3, 1, ClaimStatus.PAIEMENT_EN_ATTENTE.value),
            (4, 10, ClaimStatus.CREE.value),
            (5, 5, ClaimStatus.EXPIREE.value),
            (6, 6, ClaimStatus.VERROUS_VALIDES.value),
            (7, 9, ClaimStatus.ANNULEE.value),
            (10, 11, ClaimStatus.PASS_EMIS.value),
            (11, 12, ClaimStatus.CREE.value),
        ]
        claims = []
        for idx, (search_idx, report_idx, status) in enumerate(claim_specs, start=1):
            report = reports[report_idx]
            claim = db.scalar(select(Claim).where(Claim.found_report_id == report.id,
                Claim.claimant_id == searches[search_idx].seeker_id))
            if claim is None:
                claim = Claim(claimant_id=searches[search_idx].seeker_id,
                    lost_search_id=searches[search_idx].id, found_report_id=report.id,
                    status=status, nin_attempts=3 if status == ClaimStatus.REFUSEE.value else (1 if idx % 4 == 0 else 0),
                    nin_locked_at=now-timedelta(days=2) if status == ClaimStatus.REFUSEE.value else None,
                    risk_score=65 if idx == 3 else 5 * (idx % 4),
                    risk_flags=["nin_locked_manual_review"] if status == ClaimStatus.REFUSEE.value else [],
                    pass_code_hash=hashed(f"PASS-FULL-{idx:03d}") if status in (ClaimStatus.PASS_EMIS.value, ClaimStatus.RETIREE.value) else None,
                    pass_expires_at=now+timedelta(days=20) if status == ClaimStatus.PASS_EMIS.value else None,
                    collected_at=now-timedelta(days=1) if status == ClaimStatus.RETIREE.value else None,
                    cancelled_reason="Demande annulee par le citoyen" if status == ClaimStatus.ANNULEE.value else None)
                db.add(claim)
                db.flush()
                db.add(StatusEvent(entity_type="claim", entity_id=claim.id, from_status=None,
                    to_status=status, actor_user_id=claim.claimant_id,
                    reason="Dossier de demonstration GISNA", occurred_at=now-timedelta(days=idx)))
            claims.append(claim)

        # Demandes de transfert inter-relais: ouvertes, en transit et receptionnees.
        for idx, report_idx, status in [
            (1, 0, TransferStatus.DEMANDE.value),
            (2, 6, TransferStatus.EN_TRANSIT.value),
            (3, 11, TransferStatus.RECU.value),
        ]:
            report = reports[report_idx]
            from_relay = next(r for r in relays if r.id == report.relay_id)
            to_relay = next(r for r in relays if r.id != from_relay.id)
            transfer = db.scalar(select(Transfer).where(
                Transfer.found_report_id == report.id,
                Transfer.from_relay_id == from_relay.id,
                Transfer.to_relay_id == to_relay.id,
            ))
            if transfer is None:
                transfer = Transfer(found_report_id=report.id,
                    from_relay_id=from_relay.id, to_relay_id=to_relay.id,
                    requested_by=report.finder_id, status=status,
                    in_transit_at=now-timedelta(hours=8) if status in
                        (TransferStatus.EN_TRANSIT.value, TransferStatus.RECU.value) else None,
                    received_at=now-timedelta(hours=2) if status == TransferStatus.RECU.value else None)
                db.add(transfer)

        # Le pass emis correspond a une piece reservee en attente de retrait.
        if claims[8].status == ClaimStatus.PASS_EMIS.value:
            reports[11].status = FoundReportStatus.RESERVE.value
            reserved_envelope = db.scalar(select(Envelope).where(
                Envelope.found_report_id == reports[11].id))
            if reserved_envelope is not None:
                reserved_envelope.status = EnvelopeStatus.RESERVEE.value

        # Payments, proofs and balanced escrow/reward ledger entries for several workflows.
        escrow = get_or_create_account(db, LedgerOwnerType.ESCROW.value, None, "escrow_main")
        for idx, claim_idx in enumerate((0, 1, 2, 3, 8), start=1):
            claim = claims[claim_idx]
            status = (PaymentStatus.VALIDE.value if claim.status in
                      (ClaimStatus.PASS_EMIS.value, ClaimStatus.RETIREE.value) else
                      PaymentStatus.REJETE.value if claim.status == ClaimStatus.REFUSEE.value else
                      PaymentStatus.EN_VERIFICATION.value)
            payment = db.scalar(select(Payment).where(Payment.reference == f"FULL-WAVE-{idx:03d}"))
            if payment is None:
                payment = Payment(claim_id=claim.id, payer_id=claim.claimant_id,
                    amount_xof=2500, provider=PaymentProvider.WAVE.value if idx % 2 else PaymentProvider.ORANGE_MONEY.value,
                    reference=f"FULL-WAVE-{idx:03d}", purpose=PaymentPurpose.CLAIM.value,
                    status=status, submitted_at=now-timedelta(days=idx),
                    verified_by=finance.id if status != PaymentStatus.EN_VERIFICATION.value else None,
                    verified_at=now-timedelta(days=idx-1) if status != PaymentStatus.EN_VERIFICATION.value else None,
                    reject_reason="Reference introuvable" if status == PaymentStatus.REJETE.value else None,
                    idempotency_key=f"seed-full-payment-{idx:03d}")
                db.add(payment)
                db.flush()
                db.add(PaymentProof(payment_id=payment.id,
                    file_key=f"seed_full/payment_{idx:03d}.jpg",
                    uploaded_at=payment.submitted_at, purge_at=now+timedelta(days=180)))
                if status == PaymentStatus.VALIDE.value:
                    tx = LedgerTransaction(kind=LedgerTransactionKind.PAYMENT_IN.value,
                        ref_type="payment", ref_id=payment.id,
                        idempotency_key=f"seed-full-payment-in-{idx:03d}",
                        occurred_at=payment.verified_at or now)
                    db.add(tx)
                    db.flush()
                    db.add(LedgerEntry(transaction_id=tx.id, account_id=escrow.id,
                        amount_xof=payment.amount_xof, occurred_at=tx.occurred_at))

        # A completed handover, populated wallet history, alerts and notifications.
        completed = claims[1]
        if db.scalar(select(Handover).where(Handover.claim_id == completed.id)) is None:
            db.add(Handover(claim_id=completed.id, relay_id=reports[4].relay_id,
                handed_by_user_id=manager.id, face_check="ok",
                proof_photo_key="seed_full/handover_002.jpg",
                notes="Piece remise apres verification du Pass", handed_at=now-timedelta(days=1)))
        for user_idx, point_delta, reason in [
            (0, 20, "Declaration de piece securisee"), (1, 50, "Piece restituee a son proprietaire"),
            (2, 20, "Declaration de piece securisee"), (3, 20, "Declaration de piece securisee"),
            (4, 10, "Recherche active"), (5, 50, "Piece restituee a son proprietaire"),
        ]:
            ref = f"seed_full_points_{user_idx}_{point_delta}"
            if db.scalar(select(PointsLedger).where(PointsLedger.reason == ref)) is None:
                db.add(PointsLedger(user_id=finders[user_idx].id, delta=point_delta,
                    reason=ref + ": " + reason, ref_type="found_report",
                    ref_id=reports[user_idx].id, created_at=now-timedelta(days=user_idx+1)))
        for idx, user in enumerate(list(users.values())[:8], start=1):
            if db.scalar(select(Notification).where(Notification.user_id == user.id,
                Notification.template == f"seed_full_demo_{idx:02d}")) is None:
                db.add(Notification(user_id=user.id, channel="whatsapp" if idx % 2 else "push",
                    template=f"seed_full_demo_{idx:02d}",
                    payload={"message": "Mise a jour de votre dossier GISNA", "demo": True},
                    sent_at=now-timedelta(hours=idx), read_at=now-timedelta(hours=idx-1) if idx % 3 else None))

        existing_fee = db.scalar(select(FeeConfig).where(FeeConfig.price_total_xof == 2500))
        if existing_fee is None:
            db.add(FeeConfig(effective_from=now-timedelta(days=30), price_total_xof=2500,
                relay_share_xof=500, finder_share_xof=1000, platform_share_xof=1000,
                relay_share_pct=20, finder_share_pct=40, platform_share_pct=40,
                transfer_fee_xof=1000))

        ensure_default_nin_locks(db)
        db.commit()
        print("[SEED FULL] Jeu de demonstration charge (multi-relais, depots, recherches, reclamations, paiements et remises).")
        print("Comptes citoyens supplementaires : +221770000006 a +221770000020")
        print(f"Mot de passe de test commun : {DEFAULT_SEED_PASSWORD}")
        print("Codes de depot supplementaires : FULL-DEP-001 a FULL-DEP-018")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    run_seed_full()
