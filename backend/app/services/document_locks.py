"""Identifiant complementaire selon le type de document.

La configuration vit dans DocumentTypeField (role verrou). Les codes connus
ne servent qu'a initialiser les types deja presents.
"""

from dataclasses import dataclass
import re
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.models import DocumentType, DocumentTypeField, FoundReport
from app.services.document_matching import normalize_suffix

NIN_FIELD_KEY = "nin_last4"
SUFFIX_FIELD_KEY = "document_suffix"
NIN_DOCUMENT_CODES = frozenset({"CNI"})
CHARSET_DIGITS = "digits"
CHARSET_ALNUM = "alnum"


@dataclass(frozen=True)
class DocumentIdentifier:
    key: str
    name: str
    label: str
    placeholder: str
    charset: str
    length: int = 4


DEFAULT_IDENTIFIERS: dict[str, DocumentIdentifier] = {
    "CNI": DocumentIdentifier(
        key=NIN_FIELD_KEY,
        name="NIN",
        label="4 derniers chiffres du NIN",
        placeholder="4821",
        charset=CHARSET_DIGITS,
    ),
    "PASSEPORT": DocumentIdentifier(
        key=SUFFIX_FIELD_KEY,
        name="Numéro de passeport",
        label="4 derniers caractères du numéro de passeport",
        placeholder="7A2K",
        charset=CHARSET_ALNUM,
    ),
    "PERMIS": DocumentIdentifier(
        key=SUFFIX_FIELD_KEY,
        name="Numéro de permis",
        label="4 derniers caractères du numéro de permis",
        placeholder="19B4",
        charset=CHARSET_ALNUM,
    ),
    "CE": DocumentIdentifier(
        key=SUFFIX_FIELD_KEY,
        name="Numéro de carte",
        label="4 derniers caractères du numéro de carte",
        placeholder="8C21",
        charset=CHARSET_ALNUM,
    ),
}


def citizen_label_for(name: str, charset: str) -> str:
    cleaned = name.strip()
    if not cleaned:
        return "4 derniers caractères"
    if cleaned.lower().startswith("4 derniers"):
        return cleaned
    display = cleaned if cleaned.isupper() else cleaned[0].lower() + cleaned[1:]
    if charset == CHARSET_DIGITS:
        return f"4 derniers chiffres du {display}"
    return f"4 derniers caractères du {display}"


def identifier_payload_from(identifier: DocumentIdentifier | None) -> dict | None:
    if identifier is None:
        return None
    return {
        "key": identifier.key,
        "name": identifier.name,
        "label": identifier.label,
        "placeholder": identifier.placeholder,
        "charset": identifier.charset,
        "length": identifier.length,
    }


def _field_to_identifier(field: DocumentTypeField) -> DocumentIdentifier:
    charset = field.normalizer if field.normalizer in {CHARSET_DIGITS, CHARSET_ALNUM} else (
        CHARSET_DIGITS if field.data_type == "number" or field.key == NIN_FIELD_KEY else CHARSET_ALNUM
    )
    name = field.label.strip()
    return DocumentIdentifier(
        key=field.key,
        name=name,
        label=citizen_label_for(name, charset),
        placeholder="4821" if charset == CHARSET_DIGITS else "7A2K",
        charset=charset,
    )


def identifier_field(db: Session, document_type_id: uuid.UUID) -> DocumentTypeField | None:
    return db.scalar(
        select(DocumentTypeField).where(
            DocumentTypeField.document_type_id == document_type_id,
            DocumentTypeField.role == "verrou",
        )
    )


def identifier_for_document_type(db: Session, document_type: DocumentType) -> DocumentIdentifier | None:
    field = identifier_field(db, document_type.id)
    if field is None:
        return None
    return _field_to_identifier(field)


def identifier_for_code(code: str | None) -> DocumentIdentifier | None:
    """Repli de demonstration uniquement. Le runtime lit la configuration en base."""
    if not code:
        return None
    return DEFAULT_IDENTIFIERS.get(code.strip().upper())


def identifier_payload(code: str | None) -> dict | None:
    return identifier_payload_from(identifier_for_code(code))


def validate_document_suffix(identifier: DocumentIdentifier | None, raw_value: str | None) -> str | None:
    suffix = normalize_suffix(raw_value)
    if identifier is None:
        return suffix
    if suffix is None:
        raise ValueError(f"{identifier.label} sont obligatoires pour ce type de piece")
    if len(suffix) != identifier.length:
        raise ValueError(f"{identifier.label} doivent contenir exactement 4 caracteres")
    if identifier.charset == CHARSET_DIGITS and not re.fullmatch(r"\d{4}", suffix):
        raise ValueError(f"{identifier.label} n'acceptent que des chiffres")
    if identifier.charset == CHARSET_ALNUM and not re.fullmatch(r"[A-Z0-9]{4}", suffix):
        raise ValueError(f"{identifier.label} n'acceptent que des lettres et des chiffres")
    return suffix


def nin_document_type_ids(db: Session) -> set[uuid.UUID]:
    return set(
        db.scalars(
            select(DocumentTypeField.document_type_id).where(
                DocumentTypeField.role == "verrou",
                DocumentTypeField.key == NIN_FIELD_KEY,
            )
        ).all()
    )


def document_requires_nin(db: Session, document_type_id: uuid.UUID) -> bool:
    return document_type_id in nin_document_type_ids(db)


def set_document_identifier(
    db: Session,
    document_type_id: uuid.UUID,
    enabled: bool,
    name: str | None = None,
    charset: str | None = None,
) -> None:
    field = identifier_field(db, document_type_id)
    if not enabled:
        if field is not None:
            db.delete(field)
            db.flush()
        return

    cleaned_name = (name or "").strip()
    if len(cleaned_name) < 2:
        raise ValueError("Le nom de l'identifiant est obligatoire")
    cleaned_charset = charset if charset in {CHARSET_DIGITS, CHARSET_ALNUM} else CHARSET_ALNUM
    key = NIN_FIELD_KEY if cleaned_charset == CHARSET_DIGITS and cleaned_name.upper() == "NIN" else SUFFIX_FIELD_KEY
    data_type = "number" if cleaned_charset == CHARSET_DIGITS else "text"

    if field is None:
        db.add(
            DocumentTypeField(
                document_type_id=document_type_id,
                key=key,
                label=cleaned_name,
                data_type=data_type,
                role="verrou",
                required=True,
                normalizer=cleaned_charset,
                position=0,
            )
        )
        db.flush()
        return

    conflict = db.scalar(
        select(DocumentTypeField).where(
            DocumentTypeField.document_type_id == document_type_id,
            DocumentTypeField.key == key,
            DocumentTypeField.id != field.id,
        )
    )
    if conflict is not None:
        raise ValueError("Cet identifiant entre en conflit avec un champ déjà configuré")

    field.key = key
    field.label = cleaned_name
    field.data_type = data_type
    field.role = "verrou"
    field.required = True
    field.normalizer = cleaned_charset
    db.flush()


def set_document_nin_lock(db: Session, document_type_id: uuid.UUID, required: bool) -> None:
    if required:
        set_document_identifier(db, document_type_id, True, "NIN", CHARSET_DIGITS)
    else:
        set_document_identifier(db, document_type_id, False)


def suffix_from_report(report: FoundReport) -> str | None:
    if report.verrou_enc:
        decoded = report.verrou_enc.decode("utf-8", errors="ignore")
        suffix = normalize_suffix(decoded)
        if suffix:
            return suffix
    attributes = report.attributes or {}
    return normalize_suffix(attributes.get("document_suffix") or attributes.get("nin_last4"))


def ensure_default_nin_locks(db: Session) -> None:
    """Cree les identifiants par defaut des types connus s'ils n'existent pas encore."""
    for document_type in db.scalars(select(DocumentType)).all():
        default = DEFAULT_IDENTIFIERS.get(document_type.code)
        if default is None:
            continue
        field = identifier_field(db, document_type.id)
        if field is None or field.normalizer not in {CHARSET_DIGITS, CHARSET_ALNUM}:
            set_document_identifier(
                db,
                document_type.id,
                True,
                default.name,
                default.charset,
            )
