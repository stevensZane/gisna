import uuid

import httpx

from app.core.database import SessionLocal
from app.models.enums import FoundReportStatus
from app.models.models import FoundReport

BASE = "http://localhost:8000"
PASSWORD = "GisnaTestPassword123!"


def _login(phone: str) -> str:
    response = httpx.post(
        f"{BASE}/api/auth/password/login",
        json={"phone_e164": phone, "password": PASSWORD, "platform": "web"},
        timeout=10,
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _catalog():
    documents = httpx.get(f"{BASE}/api/relays/catalog/document-types", timeout=10).json()
    relays = httpx.get(f"{BASE}/api/relays", timeout=10).json()
    by_code = {item["code"]: item for item in documents}
    relay_id = next(item["id"] for item in relays if item.get("id"))
    return by_code, relay_id


def test_search_requires_suffix_and_rejects_invalid_nin():
    token = _login("+221770000005")
    documents, _ = _catalog()
    missing = httpx.post(
        f"{BASE}/api/claims/search",
        headers=_auth(token),
        json={
            "document_type_id": documents["CNI"]["id"],
            "first_name": "Cheikh",
            "last_name": "Diop",
            "birth_date": "1996-05-14",
            "expiration_date": "2031-05-14",
        },
        timeout=10,
    )
    invalid = httpx.post(
        f"{BASE}/api/claims/search",
        headers=_auth(token),
        json={
            "document_type_id": documents["CNI"]["id"],
            "first_name": "Cheikh",
            "last_name": "Diop",
            "birth_date": "1996-05-14",
            "expiration_date": "2031-05-14",
            "document_suffix": "48A1",
        },
        timeout=10,
    )
    assert missing.status_code == 422
    assert invalid.status_code == 422


def test_exact_cni_search_returns_reliable_match_without_personal_leak():
    token = _login("+221770000005")
    documents, _ = _catalog()
    response = httpx.post(
        f"{BASE}/api/claims/search",
        headers=_auth(token),
        json={
            "document_type_id": documents["CNI"]["id"],
            "first_name": "Cheikh",
            "last_name": "Diop",
            "birth_date": "1996-05-14",
            "expiration_date": "2031-05-14",
            "document_suffix": "4821",
        },
        timeout=10,
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["result"] == "one"
    assert body["match_level"] == "strong"
    assert "Cheikh" not in body["message"]
    assert body["match"]["found_report_id"]
    assert "first_name" not in body["match"]


def test_wrong_birth_date_or_suffix_does_not_return_a_reliable_match():
    token = _login("+221770000005")
    documents, _ = _catalog()
    wrong_birth = httpx.post(
        f"{BASE}/api/claims/search",
        headers=_auth(token),
        json={
            "document_type_id": documents["CNI"]["id"],
            "first_name": "Cheikh",
            "last_name": "Diop",
            "birth_date": "1990-05-14",
            "expiration_date": "2031-05-14",
            "document_suffix": "4821",
        },
        timeout=10,
    )
    wrong_suffix = httpx.post(
        f"{BASE}/api/claims/search",
        headers=_auth(token),
        json={
            "document_type_id": documents["CNI"]["id"],
            "first_name": "Cheikh",
            "last_name": "Diop",
            "birth_date": "1996-05-14",
            "expiration_date": "2031-05-14",
            "document_suffix": "0000",
        },
        timeout=10,
    )
    assert wrong_birth.json()["result"] == "none"
    assert wrong_suffix.json()["result"] == "none"
    assert wrong_birth.json()["match"] is None
    assert wrong_suffix.json()["match"] is None


def test_four_document_types_store_and_search_their_suffix():
    finder = _login("+221770000010")
    seeker = _login("+221770000011")
    documents, relay_id = _catalog()
    cases = (
        ("CNI", "4821", "4821"),
        ("PASSEPORT", "7A2K", None),
        ("PERMIS", "19B4", None),
        ("CE", "8C21", None),
    )
    for code, suffix, nin in cases:
        last_name = f"Suffix{code}{uuid.uuid4().hex[:6]}"
        created = httpx.post(
            f"{BASE}/api/deposits",
            headers=_auth(finder),
            json={
                "relay_id": relay_id,
                "document_type_id": documents[code]["id"],
                "first_name": "Awa",
                "last_name": last_name,
                "birth_date": "1991-02-03",
                "document_suffix": suffix,
                "nin_last4": nin,
                "attributes": {"expiration_date": "2032-02-03"},
                "reward_choice": "don",
            },
            timeout=10,
        )
        assert created.status_code == 201, created.text
        report_id = created.json()["id"]
        db = SessionLocal()
        report = db.get(FoundReport, uuid.UUID(report_id))
        assert report is not None
        assert report.verrou_enc == suffix.encode("utf-8")
        report.status = FoundReportStatus.SECURISE.value
        db.commit()
        db.close()
        search = httpx.post(
            f"{BASE}/api/claims/search",
            headers=_auth(seeker),
            json={
                "document_type_id": documents[code]["id"],
                "first_name": "Awa",
                "last_name": last_name,
                "birth_date": "1991-02-03",
                "expiration_date": "2032-02-03",
                "document_suffix": suffix,
            },
            timeout=10,
        )
        assert search.status_code == 201, search.text
        assert search.json()["result"] == "one"
        assert search.json()["match_level"] == "strong"
        assert last_name not in search.json()["message"]


def test_claim_is_rejected_when_search_is_not_reliable():
    token = _login("+221770000005")
    documents, _ = _catalog()
    search = httpx.post(
        f"{BASE}/api/claims/search",
        headers=_auth(token),
        json={
            "document_type_id": documents["CNI"]["id"],
            "first_name": "Cheikh",
            "last_name": "Diopp",
            "birth_date": "1996-05-14",
            "expiration_date": "2031-05-14",
            "document_suffix": "4821",
        },
        timeout=10,
    )
    assert search.status_code == 201, search.text
    assert search.json()["result"] == "several"
    claim = httpx.post(
        f"{BASE}/api/claims",
        headers=_auth(token),
        json={
            "lost_search_id": search.json()["search_id"],
            "found_report_id": str(uuid.uuid4()),
        },
        timeout=10,
    )
    assert claim.status_code == 409
