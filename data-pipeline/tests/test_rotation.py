"""Monthly rotation of the attractions ingest: one part of the cities per run (D-089)."""

from __future__ import annotations

import pytest

from wayfarer_pipeline import cli
from wayfarer_pipeline.config import City, LocalizedName
from wayfarer_pipeline.rotation import RotationPart, cities_in_part, parse_part


def city(slug: str) -> City:
    return City(
        slug=slug,
        name=LocalizedName(en=slug.title(), pt=slug.title()),
        country_code="PT",
        wikidata_id="Q1",
        center=(38.72, -9.14),
        bbox=(38.6, -9.3, 38.8, -9.0),
    )


SLUGS = ["porto", "lisbon", "rome", "athens", "berlin", "cairo", "dublin"]


def test_parse_part_reads_index_and_count() -> None:
    assert parse_part("1/3") == RotationPart(index=1, count=3)


@pytest.mark.parametrize("text", ["3/3", "-1/3", "0/0", "a/3", "1", "1/3/4", ""])
def test_parse_part_rejects_bad_values_naming_them(text: str) -> None:
    with pytest.raises(ValueError, match=f"'{text}'.*K/N"):
        parse_part(text)


def test_parts_cover_every_city_exactly_once() -> None:
    cities = [city(slug) for slug in SLUGS]
    parts = [cities_in_part(cities, RotationPart(index=i, count=3)) for i in range(3)]
    slugs = sorted(c.slug for part in parts for c in part)
    assert slugs == sorted(SLUGS)
    assert max(len(p) for p in parts) - min(len(p) for p in parts) <= 1


def test_part_does_not_depend_on_the_order_of_cities_yaml() -> None:
    forward = cities_in_part([city(s) for s in SLUGS], RotationPart(index=0, count=3))
    backward = cities_in_part([city(s) for s in reversed(SLUGS)], RotationPart(index=0, count=3))
    assert [c.slug for c in forward] == [c.slug for c in backward]


def test_ingest_accepts_part_only_with_all() -> None:
    parser = cli.build_parser()
    args = parser.parse_args(["ingest", "--all", "--part", "2/3"])
    assert args.part == RotationPart(index=2, count=3)
    with pytest.raises(SystemExit):
        parser.parse_args(["ingest", "--all", "--part", "3/3"])
