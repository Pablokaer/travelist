"""Airports with scheduled passenger service, from OurAirports (public domain).

A traveller picks their home airport from this list ("When to travel?" plan, phase 1): it is
searched by city, airport name or IATA code, so each row carries an accent-free ``search_key``
the app matches with ``ilike``.

Output: ``data/airports.csv`` (committed snapshot) + ``data/airports_source.json`` →
``15_airports.sql``.
"""

from __future__ import annotations

import csv
import io
import json
import re
import unicodedata
from collections.abc import Iterable
from datetime import date
from pathlib import Path
from typing import Any

from .http import HttpClient
from .paths import AIRPORTS_CSV, AIRPORTS_META, prettier

CSV_URL = "https://davidmegginson.github.io/ourairports-data/airports.csv"
SOURCE = "OurAirports"
# Bigger first: when two rows share an IATA code, the bigger airport keeps it.
KINDS = {"large_airport": "large", "medium_airport": "medium", "small_airport": "small"}
KIND_RANK = {"large": 0, "medium": 1, "small": 2}
IATA = re.compile(r"[A-Z]{3}")
FIELDS = ["iata", "name", "city", "country_code", "lat", "lng", "kind", "search_key"]


def search_key(*parts: str) -> str:
    """Lower-case, accent-free words of ``parts``, as the app's ``normalizeSearch`` writes a query.

    >>> search_key("São Paulo", "Guarulhos Intl", "GRU")
    'sao paulo guarulhos intl gru'
    """
    text = unicodedata.normalize("NFD", " ".join(p for p in parts if p))
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    return " ".join(text.lower().split())


def _coordinate(value: str, field: str, iata: str) -> float:
    try:
        return float(value)
    except ValueError as error:
        raise ValueError(f"airport {iata}: {field} {value!r} is not a number") from error


def _airport(r: dict[str, str]) -> dict[str, Any] | None:
    """One OurAirports row as ours, or ``None`` when it is not a scheduled airport with a code."""
    iata, kind = r["iata_code"].strip(), KINDS.get(r["type"])
    if not kind or r["scheduled_service"] != "yes" or not IATA.fullmatch(iata):
        return None
    name, city = r["name"].strip(), r["municipality"].strip()
    return {
        "iata": iata,
        "name": name,
        "city": city,
        "country_code": r["iso_country"].strip().upper(),
        "lat": _coordinate(r["latitude_deg"], "latitude", iata),
        "lng": _coordinate(r["longitude_deg"], "longitude", iata),
        "kind": kind,
        "search_key": search_key(city, name, iata),
    }


def normalize(
    rows: Iterable[dict[str, str]], known_codes: set[str]
) -> tuple[list[dict[str, Any]], set[str]]:
    """Sorted airports, and the country codes skipped because they are not in ``countries``."""
    by_code: dict[str, dict[str, Any]] = {}
    skipped: set[str] = set()
    for raw in rows:
        airport = _airport(raw)
        if airport is None:
            continue
        if airport["country_code"] not in known_codes:
            skipped.add(airport["country_code"])
            continue
        kept = by_code.get(airport["iata"])
        if kept is None or KIND_RANK[airport["kind"]] < KIND_RANK[kept["kind"]]:
            by_code[airport["iata"]] = airport
    return [by_code[code] for code in sorted(by_code)], skipped


def fetch(client: HttpClient, today: date | None = None) -> tuple[list[dict[str, str]], dict]:
    _, text = client.request("GET", CSV_URL, namespace="ourairports")
    meta = {
        "source": SOURCE,
        "url": CSV_URL,
        "licence": "Public domain",
        "retrieved_on": (today or date.today()).isoformat(),
    }
    return list(csv.DictReader(io.StringIO(text))), meta


def save(rows: list[dict[str, Any]], meta: dict[str, str]) -> None:
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=FIELDS, lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    AIRPORTS_CSV.write_text(buf.getvalue(), encoding="utf-8")
    AIRPORTS_META.write_text(json.dumps(meta, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    prettier(AIRPORTS_META)


def load(path: Path = AIRPORTS_CSV) -> list[dict[str, Any]]:
    with open(path, encoding="utf-8", newline="") as fh:
        return [{**r, "lat": float(r["lat"]), "lng": float(r["lng"])} for r in csv.DictReader(fh)]
