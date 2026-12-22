from app.services.document_locks import identifier_for_code, validate_document_suffix
from app.services.document_matching import (
    MATCH_NONE,
    MATCH_POSSIBLE,
    MATCH_STRONG,
    ReportCandidate,
    SearchQuery,
    decide_search_outcome,
    hash_tiebreak_value,
    normalize_name,
    score_candidate,
)


def _query(**overrides) -> SearchQuery:
    payload = {
        "document_type_id": "cni",
        "first_name": "Cheikh",
        "last_name": "Diop",
        "birth_date": "1996-05-14",
        "expiration_date": "2031-05-14",
        "document_suffix": "4821",
    }
    payload.update(overrides)
    return SearchQuery(**payload)


def _report(**overrides) -> ReportCandidate:
    payload = {
        "report_id": "r1",
        "document_type_id": "cni",
        "first_name_norm": "cheikh",
        "last_name_norm": "diop",
        "birth_hash": hash_tiebreak_value("1996-05-14"),
        "expiration_date": "2031-05-14",
        "document_suffix": "4821",
    }
    payload.update(overrides)
    return ReportCandidate(**payload)


def test_normalize_name_ignores_case_accents_punctuation_and_spaces():
    assert normalize_name("  Aïssatou  ") == "aissatou"
    assert normalize_name("N'Diaye") == normalize_name("N Diaye")
    assert normalize_name("Jean-Pierre") == normalize_name("Jean Pierre")


def test_same_name_different_birth_dates_are_not_a_match():
    score = score_candidate(_query(), _report(birth_hash=hash_tiebreak_value("1994-01-01"), report_id="r2"))
    assert score.level == MATCH_NONE


def test_same_name_and_birth_but_different_suffix_are_not_a_match():
    score = score_candidate(_query(), _report(document_suffix="9999"))
    assert score.level == MATCH_NONE


def test_exact_match_on_all_criteria_is_strong():
    score = score_candidate(_query(), _report())
    result, level, chosen, _ = decide_search_outcome([score])
    assert score.level == MATCH_STRONG
    assert result == "one"
    assert level == MATCH_STRONG
    assert chosen is not None


def test_small_spelling_difference_is_possible_not_strong():
    score = score_candidate(_query(last_name="Diopp"), _report())
    result, level, chosen, _ = decide_search_outcome([score])
    assert score.level == MATCH_POSSIBLE
    assert result == "several"
    assert level == MATCH_POSSIBLE
    assert chosen is None


def test_expiration_difference_is_possible_not_strong():
    score = score_candidate(_query(expiration_date="2030-05-14"), _report())
    assert score.level == MATCH_POSSIBLE


def test_several_plausible_candidates_are_never_auto_confirmed():
    first = score_candidate(_query(), _report(report_id="a"))
    second = score_candidate(_query(), _report(report_id="b"))
    result, level, chosen, _ = decide_search_outcome([first, second])
    assert first.level == MATCH_STRONG
    assert second.level == MATCH_STRONG
    assert result == "several"
    assert level == MATCH_POSSIBLE
    assert chosen is None


def test_missing_or_invalid_suffix_is_rejected_for_each_document_type():
    for code, valid, invalid in (
        ("CNI", "4821", "48A1"),
        ("PASSEPORT", "7A2K", "7A2"),
        ("PERMIS", "19B4", "19-4"),
        ("CE", "8C21", ""),
    ):
        identifier = identifier_for_code(code)
        assert validate_document_suffix(identifier, valid) == valid
        try:
            validate_document_suffix(identifier, invalid)
            raise AssertionError(f"{code} aurait du refuser {invalid!r}")
        except ValueError:
            pass


def test_legacy_report_without_suffix_stays_usable():
    score = score_candidate(_query(), _report(document_suffix=None))
    assert score.level == MATCH_STRONG


def test_names_only_are_insufficient():
    score = score_candidate(
        _query(birth_date="1990-01-01", document_suffix="0000"),
        _report(),
    )
    assert score.level == MATCH_NONE
