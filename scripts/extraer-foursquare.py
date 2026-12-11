"""Prepara un extracto comercial del cantón a partir de Foursquare Open Source Places (Parquet)."""

import argparse
import json
import os
from datetime import date
from pathlib import Path

import duckdb

# Extensión del límite DPA 2301 redondeada hacia afuera (igual que los otros extractores).
SOUTH, WEST, NORTH, EAST = -0.701, -79.549, 0.019, -78.745

# Se revisa cada segmento de la categoría, del más específico al más general.
RUBROS = [
    ("pharmacy", ("pharmacy", "drugstore")),
    ("bakery", ("bakery",)),
    ("cafe", ("coffee shop", "café", "cafe", "cafe, coffee, and tea house")),
    ("grocery", ("grocery store", "supermarket", "convenience store", "grocery store / supermarket")),
    ("hardware", ("hardware store",)),
    ("beauty", ("beauty salon", "hair salon", "barbershop", "nail salon")),
    ("clothing", ("clothing store", "shoe store")),
    ("autoparts", ("automotive parts", "car parts", "auto parts store", "automotive parts and accessories")),
    ("restaurant", ("restaurant",)),
]
EXCLUDED = {"internet cafe"}

QUERY = """
SELECT fsq_place_id, name, CAST(latitude AS DOUBLE), CAST(longitude AS DOUBLE), fsq_category_labels, date_refreshed
FROM read_parquet(?)
WHERE country = 'EC'
  AND CAST(latitude AS DOUBLE) BETWEEN ? AND ? AND CAST(longitude AS DOUBLE) BETWEEN ? AND ?
  AND date_closed IS NULL
  AND name IS NOT NULL AND trim(name) <> ''
"""


def category_of(labels):
    segments = []
    for label in labels or []:
        segments.extend(part.strip().lower() for part in reversed(label.split(">")))
    if any(segment in EXCLUDED for segment in segments):
        return None
    for segment in segments:
        for category, keys in RUBROS:
            if segment in keys or (category == "restaurant" and segment.endswith("restaurant")):
                return category
    return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", help="Archivo(s) Parquet: ruta local, comodín o hf://datasets/foursquare/fsq-os-places/...")
    parser.add_argument("output", type=Path)
    parser.add_argument("--release", required=True, help="Fecha de la versión, por ejemplo 2026-01-12")
    parser.add_argument("--refreshed-since", type=date.fromisoformat, default=date(2023, 1, 1),
                        help="Descarta lugares sin actualizar desde esta fecha (AAAA-MM-DD)")
    args = parser.parse_args()

    connection = duckdb.connect()
    if args.input.startswith("hf://"):
        if os.environ.get("HF_TOKEN"):
            connection.execute("CREATE SECRET (TYPE huggingface, TOKEN ?)", [os.environ["HF_TOKEN"]])
        else:
            connection.execute("CREATE SECRET (TYPE huggingface, PROVIDER credential_chain)")
    rows = connection.execute(QUERY, [args.input, SOUTH, NORTH, WEST, EAST]).fetchall()

    places = []
    for place_id, name, latitude, longitude, labels, refreshed in rows:
        if refreshed is not None and date.fromisoformat(str(refreshed)[:10]) < args.refreshed_since:
            continue
        if category := category_of(labels):
            places.append({
                "id": place_id,
                "name": name.strip(),
                "category": category,
                "point": [round(latitude, 7), round(longitude, 7)],
            })
    if not places:
        raise SystemExit("La descarga no contiene comercios del cantón que cumplan el filtro.")

    document = {"release": args.release, "places": sorted(places, key=lambda place: place["id"])}
    args.output.write_text(json.dumps(document, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(places)} comercios de Foursquare actualizados desde {args.refreshed_since}.")


if __name__ == "__main__":
    main()
