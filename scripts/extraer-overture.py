"""Prepara un extracto comercial a partir de Overture Places en GeoJSON Sequence."""

import argparse
import json
from pathlib import Path

RUBROS = {
    "grocery_store": "grocery",
    "supermarket": "grocery",
    "convenience_store": "grocery",
    "pharmacy": "pharmacy",
    "restaurant": "restaurant",
    "bakery": "bakery",
    "cafe": "cafe",
    "coffee_shop": "cafe",
    "hardware_store": "hardware",
    "beauty_salon": "beauty",
    "hair_salon": "beauty",
    "barber": "beauty",
    "nail_salon": "beauty",
    "clothing_store": "clothing",
    "shoe_store": "clothing",
    "auto_parts_store": "autoparts",
    "vehicle_parts_store": "autoparts",
}
CONFIDENCE_MINIMUM = 0.5


def extract_commerce(feature, minimum=CONFIDENCE_MINIMUM):
    props = feature["properties"]
    taxonomy = props.get("taxonomy") or {}
    primary = taxonomy.get("primary")
    if primary == "internet_cafe":
        return None
    category = next(
        (RUBROS[key] for key in [primary, *reversed(taxonomy.get("hierarchy") or [])] if key in RUBROS),
        None,
    )
    name = (props.get("names") or {}).get("primary")
    confidence = props.get("confidence") or 0
    geometry = feature["geometry"]
    if not category or not name or confidence < minimum or geometry["type"] != "Point":
        return None
    if props.get("operating_status") in {"permanently_closed", "temporarily_closed"}:
        return None

    longitude, latitude = geometry["coordinates"][:2]
    return {
        "id": feature["id"],
        "name": name,
        "category": category,
        "point": [round(latitude, 7), round(longitude, 7)],
        "confidence": confidence,
        "licenses": sorted({item["license"] for item in props["sources"] if item.get("license")}),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--release", required=True)
    parser.add_argument("--min-confidence", type=float, default=CONFIDENCE_MINIMUM)
    args = parser.parse_args()

    places = []
    with args.input.open(encoding="utf-8") as source:
        for line in source:
            record = line.strip().lstrip("\x1e")
            if record and (place := extract_commerce(json.loads(record), args.min_confidence)):
                places.append(place)
    if not places:
        raise SystemExit("La descarga no contiene comercios que cumplan el filtro.")

    document = {"release": args.release, "places": sorted(places, key=lambda place: place["id"])}
    args.output.write_text(json.dumps(document, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(places)} comercios candidatos con confianza de existencia >= {args.min_confidence:.2f}.")


if __name__ == "__main__":
    main()
