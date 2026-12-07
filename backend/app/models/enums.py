from enum import StrEnum


class LocaleCode(StrEnum):
    FR = "fr"
    WO = "wo"


class UserStatus(StrEnum):
    ACTIVE = "active"
    SUSPENDED = "suspended"
    DELETED = "deleted"


class RoleCode(StrEnum):
    CITIZEN = "citizen"
    RELAY_MANAGER = "relay_manager"
    RELAY_STAFF = "relay_staff"
    ADMIN_FINANCE = "admin_finance"
    ADMIN_SUPPORT = "admin_support"
    ADMIN_VIEWER = "admin_viewer"


class ScopeType(StrEnum):
    GLOBAL = "global"
    RELAY = "relay"


class OtpChannel(StrEnum):
    WHATSAPP = "whatsapp"
    SMS = "sms"


class ZoneLevel(StrEnum):
    REGION = "region"
    DEPARTEMENT = "departement"
    COMMUNE = "commune"
    QUARTIER = "quartier"


class RelayStatus(StrEnum):
    EN_VALIDATION = "en_validation"
    ACTIF = "actif"
    SUSPENDU = "suspendu"
    FERME = "ferme"


class RelayStaffRole(StrEnum):
    MANAGER = "manager"
    STAFF = "staff"


class FieldDataType(StrEnum):
    TEXT = "text"
    DATE = "date"
    NUMBER = "number"


class FieldRole(StrEnum):
    AFFICHE = "affiche"
    RECHERCHE = "recherche"
    DEPARTAGE = "departage"
    VERROU = "verrou"


class FieldNormalizer(StrEnum):
    NAME = "name"
    DATE = "date"
    NONE = "none"


class RewardChoice(StrEnum):
    PRIME = "prime"
    DON = "don"


class FoundReportStatus(StrEnum):
    EN_ATTENTE_DEPOT = "en_attente_depot"
    SECURISE = "securise"
    A_RISQUE = "a_risque"
    RESERVE = "reserve"
    RESTITUE = "restitue"
    EXPIRE = "expire"
    REMIS_AUX_AUTORITES = "remis_aux_autorites"


class EnvelopeStatus(StrEnum):
    VIDE = "vide"
    EN_STOCK = "en_stock"
    RESERVEE = "reservee"
    REMISE = "remise"
    EN_TRANSIT = "en_transit"
    PERDUE = "perdue"


class SearchResultType(StrEnum):
    NONE = "none"
    ONE = "one"
    SEVERAL = "several"


class ClaimStatus(StrEnum):
    CREE = "cree"
    VERROUS_VALIDES = "verrous_valides"
    PAIEMENT_EN_ATTENTE = "paiement_en_attente"
    PAIEMENT_VERIFIE = "paiement_verifie"
    PASS_EMIS = "pass_emis"
    RETIREE = "retiree"
    EXPIREE = "expiree"
    ANNULEE = "annulee"
    REFUSEE = "refusee"


class ProofReviewStatus(StrEnum):
    PENDING = "pending"
    OK = "ok"
    KO = "ko"


class FaceCheckStatus(StrEnum):
    OK = "ok"
    KO = "ko"


class PaymentProvider(StrEnum):
    WAVE = "wave"
    ORANGE_MONEY = "orange_money"


class PaymentPurpose(StrEnum):
    CLAIM = "claim"
    TRANSFER = "transfer"


class PaymentStatus(StrEnum):
    EN_VERIFICATION = "en_verification"
    VALIDE = "valide"
    REJETE = "rejete"
    REMBOURSE = "rembourse"


class LedgerOwnerType(StrEnum):
    USER = "user"
    RELAY = "relay"
    PLATFORM = "platform"
    ESCROW = "escrow"
    REFUND = "refund"


class LedgerTransactionKind(StrEnum):
    PAYMENT_IN = "payment_in"
    ESCROW_SPLIT = "escrow_split"
    REFUND = "refund"
    PAYOUT = "payout"
    REWARD = "reward"


class RefundStatus(StrEnum):
    A_FAIRE = "a_faire"
    EFFECTUE = "effectue"


class PayoutStatus(StrEnum):
    BROUILLON = "brouillon"
    PRET = "pret"
    PAYE = "paye"


class PayoutItemStatus(StrEnum):
    A_PAYER = "a_payer"
    PAYE = "paye"


class TransferStatus(StrEnum):
    DEMANDE = "demande"
    PAYE = "paye"
    EN_TRANSIT = "en_transit"
    RECU = "recu"
    ANNULE = "annule"


class NotificationChannel(StrEnum):
    PUSH = "push"
    SMS = "sms"
    WHATSAPP = "whatsapp"


class IncidentKind(StrEnum):
    FRAUDE = "fraude"
    NON_CONFORME = "non_conforme"
    LITIGE = "litige"
    AUTRE = "autre"


class IncidentStatus(StrEnum):
    OUVERT = "ouvert"
    EN_COURS = "en_cours"
    CLOS = "clos"


class BlocklistKind(StrEnum):
    PHONE = "phone"
    DEVICE = "device"


class ImageJobStatus(StrEnum):
    PENDING = "pending"
    DONE = "done"
    FAILED = "failed"