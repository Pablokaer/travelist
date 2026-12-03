"""Monthly rotation of the attractions ingest (D-089).

Refreshing every city's attractions in one run took about four hours on GitHub's runners (most of
it waiting out wikimedia.org 429s), past the job's limit; the run of 2026-12-01 was cancelled at
118 of 198 cities. Each run now refreshes one part of the cities, so every city is refreshed once
every ``count`` months and a run fits in the limit.
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import NamedTuple

from .config import City


class RotationPart(NamedTuple):
    """Part ``index`` (0-based) of ``count`` equal parts of the cities."""

    index: int
    count: int


def parse_part(text: str) -> RotationPart:
    """Parse ``K/N`` (0 <= K < N), e.g. ``parse_part("1/3") == RotationPart(1, 3)``."""
    expected = f"got '{text}', expected K/N with 0 <= K < N, like 1/3"
    pieces = text.split("/")
    if len(pieces) != 2 or not all(p.isdigit() for p in pieces):
        raise ValueError(expected)
    index, count = int(pieces[0]), int(pieces[1])
    if index >= count:
        raise ValueError(expected)
    return RotationPart(index=index, count=count)


def cities_in_part(cities: Sequence[City], part: RotationPart) -> list[City]:
    """Cities of one part, picked by sorted slug so reordering cities.yaml does not reshuffle them.

    ``cities_in_part(config.cities, RotationPart(0, 3))`` → every third city, from the first slug.
    """
    ordered = sorted(cities, key=lambda c: c.slug)
    return [c for i, c in enumerate(ordered) if i % part.count == part.index]
