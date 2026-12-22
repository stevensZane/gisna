"""Normalisation et niveaux de correspondance des pieces d'identite."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime
import hashlib
import re
import unicodedata

MATCH_NONE = "none"
MATCH_POSSIBLE = "possible"
MATCH_STRONG = "strong"

RESULT_NONE = "none"
RESULT_ONE = "one"
RESULT_SEVERAL = "several"

MESSAGE_STRONG = "Nous avons identifié une pièce correspondant aux informations renseignées."
MESSAGE_POSSIBLE = (
    "Nous avons trouvé une correspondance possible. "
    "Certaines informations nécessitent une vérification supplémentaire."
)
MESSAGE_NONE = (
    "Aucune pièce correspondante pour le moment. "
    "Vérifiez les informations saisies et réessayez."
)

_NON_ALNUM = re.compile(r"[^0-9a-z]+")
_DATE_ISO = re.compile(r"^(\d{4})-(\d{2})-(\d{2})$")


def normalize_name(value: str) -> str:
    """Ignore casse, accents, ponctuation et espaces multiples, sans perdre les lettres."""
    lowered = unicodedata.normalize("NFD", value.strip().lower())
    without_accents = "".join(ch for ch in lowered if unicodedata.category(ch) != "Mn")
    cleaned = _NON_ALNUM.sub(" ", without_accents)
    tokens = sorted(part for part in cleaned.split() if part)
    return " ".join(tokens)


def hash_tiebreak_value(raw_value: str) -> str:
    cleaned = raw_value.strip().lower()
    return hashlib.sha256(cleaned.encode("utf-8")).hexdigest()


def normalize_suffix(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = re.sub(r"\s+", "", value).upper()
    return cleaned or None


def normalize_expiration(value: str | None) -> str | None:
    if value is None:
        return None
    raw = value.strip()
    if not raw:
        return None
    iso = _DATE_ISO.match(raw)
    if iso:
        year, month, day = iso.groups()
        try:
            return date(int(year), int(month), int(day)).isoformat()
        except ValueError:
            return None
    for fmt in ("%d/%m/%Y", "%d-%m-%Y"):
        try:
            return datetime.strptime(raw, fmt).date().isoformat()
        except ValueError:
            continue
    return None


def levenshtein(left: str, right: str) -> int:
    if left == right:
        return 0
    if not left:
        return len(right)
    if not right:
        return len(left)
    previous = list(range(len(right) + 1))
    for i, left_ch in enumerate(left, start=1):
        current = [i]
        for j, right_ch in enumerate(right, start=1):
            insert_cost = current[j - 1] + 1
            delete_cost = previous[j] + 1
            replace_cost = previous[j - 1] + (left_ch != right_ch)
            current.append(min(insert_cost, delete_cost, replace_cost))
        previous = current
    return previous[-1]


def name_similarity(query_name: str, stored_name: str) -> str:
    """Retourne exact, fuzzy ou none. Les noms courts restent stricts."""
    left = normalize_name(query_name)
    right = normalize_name(stored_name)
    if not left or not right:
        return "none"
    if left == right:
        return "exact"
    distance = levenshtein(left, right)
    longest = max(len(left), len(right))
    if longest <= 3:
        return "none"
    if distance <= 1:
        return "fuzzy"
    if longest >= 8 and distance <= 2:
        return "fuzzy"
    return "none"


@dataclass(frozen=True)
class SearchQuery:
    document_type_id: str
    first_name: str
    last_name: str
    birth_date: str
    expiration_date: str | None
    document_suffix: str | None


@dataclass(frozen=True)
class ReportCandidate:
    report_id: str
    document_type_id: str
    first_name_norm: str
    last_name_norm: str
    birth_hash: str | None
    expiration_date: str | None
    document_suffix: str | None


@dataclass(frozen=True)
class CandidateScore:
    report_id: str
    level: str
    score: float
    reasons: tuple[str, ...]


def score_candidate(query: SearchQuery, report: ReportCandidate) -> CandidateScore:
    reasons: list[str] = []
    if query.document_type_id != report.document_type_id:
        return CandidateScore(report.report_id, MATCH_NONE, 0.0, ("document_type",))

    birth_hash = hash_tiebreak_value(query.birth_date)
    if not report.birth_hash or report.birth_hash != birth_hash:
        return CandidateScore(report.report_id, MATCH_NONE, 0.0, ("birth_date",))

    query_suffix = normalize_suffix(query.document_suffix)
    report_suffix = normalize_suffix(report.document_suffix)
    suffix_state = "missing"
    if report_suffix and query_suffix:
        if report_suffix != query_suffix:
            return CandidateScore(report.report_id, MATCH_NONE, 0.0, ("document_suffix",))
        suffix_state = "exact"
    elif report_suffix and not query_suffix:
        return CandidateScore(report.report_id, MATCH_NONE, 0.0, ("document_suffix_missing",))
    elif not report_suffix:
        suffix_state = "legacy"
        reasons.append("legacy_without_suffix")

    first_state = name_similarity(query.first_name, report.first_name_norm)
    last_state = name_similarity(query.last_name, report.last_name_norm)
    if first_state == "none" or last_state == "none":
        return CandidateScore(report.report_id, MATCH_NONE, 0.0, ("name",))

    names_exact = first_state == "exact" and last_state == "exact"
    if not names_exact:
        reasons.append("name_fuzzy")

    query_expiry = normalize_expiration(query.expiration_date)
    report_expiry = normalize_expiration(report.expiration_date)
    expiry_state = "missing"
    if query_expiry and report_expiry:
        if query_expiry != report_expiry:
            reasons.append("expiration_mismatch")
            expiry_state = "mismatch"
        else:
            expiry_state = "exact"
    elif query_expiry or report_expiry:
        reasons.append("expiration_incomplete")
        expiry_state = "incomplete"

    if names_exact and suffix_state in {"exact", "legacy"} and expiry_state in {"exact", "missing"}:
        if suffix_state == "legacy" and expiry_state == "missing":
            return CandidateScore(report.report_id, MATCH_STRONG, 0.92, tuple(reasons + ["legacy_strong"]))
        if suffix_state == "legacy":
            return CandidateScore(report.report_id, MATCH_STRONG, 0.94, tuple(reasons + ["legacy_strong"]))
        return CandidateScore(report.report_id, MATCH_STRONG, 1.0, tuple(reasons))

    if suffix_state in {"exact", "legacy"}:
        score = 0.62 if names_exact else 0.55
        if expiry_state == "mismatch":
            score -= 0.04
        return CandidateScore(report.report_id, MATCH_POSSIBLE, score, tuple(reasons))

    return CandidateScore(report.report_id, MATCH_NONE, 0.0, tuple(reasons or ["insufficient"]))


def decide_search_outcome(scores: list[CandidateScore]) -> tuple[str, str, CandidateScore | None, str]:
    strong = [item for item in scores if item.level == MATCH_STRONG]
    possible = [item for item in scores if item.level == MATCH_POSSIBLE]

    if len(strong) == 1 and not possible:
        return RESULT_ONE, MATCH_STRONG, strong[0], MESSAGE_STRONG
    if strong or possible:
        return RESULT_SEVERAL, MATCH_POSSIBLE, None, MESSAGE_POSSIBLE
    return RESULT_NONE, MATCH_NONE, None, MESSAGE_NONE
