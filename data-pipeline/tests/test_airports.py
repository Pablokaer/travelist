import pytest

from wayfarer_pipeline.airports import normalize, search_key
from wayfarer_pipeline.seed import airports_sql


def _row(iata, kind="large_airport", scheduled="yes", country="BR", city="Campinas", name="X"):
    return {
        "iata_code": iata,
        "type": kind,
        "scheduled_service": scheduled,
        "iso_country": country,
        "municipality": city,
        "name": name,
        "latitude_deg": "-23.0074",
        "longitude_deg": "-47.1345",
    }


def test_search_key_drops_accents_and_case():
    assert search_key("São Paulo", "Guarulhos Intl", "GRU") == "sao paulo guarulhos intl gru"


def test_normalize_keeps_only_scheduled_airports_with_iata_in_known_countries():
    raw = [
        _row("VCP", name="Viracopos International Airport"),
        _row("", name="no code"),
        _row("XYZ", scheduled="no"),
        _row("HEL", kind="heliport"),
        _row("CLS", kind="closed"),
        _row("ZZZ", country="ZZ"),
        _row("abc"),  # not a three-letter upper-case code
    ]
    rows, skipped = normalize(raw, known_codes={"BR"})
    assert [r["iata"] for r in rows] == ["VCP"]
    assert skipped == {"ZZ"}
    assert rows[0] == {
        "iata": "VCP",
        "name": "Viracopos International Airport",
        "city": "Campinas",
        "country_code": "BR",
        "lat": -23.0074,
        "lng": -47.1345,
        "kind": "large",
        "search_key": "campinas viracopos international airport vcp",
    }


def test_normalize_keeps_the_larger_airport_when_a_code_repeats_and_sorts_by_code():
    raw = [_row("GRU", kind="small_airport", name="Small"), _row("GRU", name="Big"), _row("CGH")]
    rows, _ = normalize(raw, known_codes={"BR"})
    assert [(r["iata"], r["name"]) for r in rows] == [("CGH", "X"), ("GRU", "Big")]


def test_normalize_rejects_bad_coordinates_with_the_value():
    bad = {**_row("VCP"), "latitude_deg": "north"}
    with pytest.raises(ValueError, match="north"):
        normalize([bad], known_codes={"BR"})


def test_airports_sql_upserts_by_code():
    rows, _ = normalize([_row("VCP", name="Viracopos")], known_codes={"BR"})
    sql = airports_sql(rows)
    assert "insert into public.airports" in sql
    assert "'VCP'" in sql and "'campinas viracopos vcp'" in sql
    assert "on conflict (iata)" in sql
