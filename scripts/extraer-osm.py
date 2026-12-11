"""Extrae los elementos comerciales y de afluencia de un archivo OSM PBF."""

import argparse
import json
from pathlib import Path

import osmium

SHOPS = {
    "convenience", "general", "supermarket", "bakery", "hardware", "doityourself",
    "hairdresser", "beauty", "barber", "clothes", "shoes", "car_parts",
}
AMENITIES = {
    "pharmacy", "restaurant", "cafe", "marketplace", "school", "college",
    "university", "hospital", "clinic", "bus_station",
}

# Extensión del límite DPA 2301 redondeada hacia afuera.
SOUTH, WEST, NORTH, EAST = -0.701, -79.549, 0.019, -78.745


def extract_tags(tags):
    if tags.get("shop") not in SHOPS and tags.get("amenity") not in AMENITIES:
        return None
    return {key: tags[key] for key in ("name", "shop", "amenity") if key in tags}


def center(locations):
    points = [(location.lat, location.lon) for location in locations if location.valid()]
    if not points:
        return None
    latitudes, longitudes = zip(*points)
    return (min(latitudes) + max(latitudes)) / 2, (min(longitudes) + max(longitudes)) / 2


class RadarFeatures(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.elements = []

    def add(self, kind, identifier, coordinates, tags):
        if coordinates is None:
            return
        lat, lon = coordinates
        if SOUTH <= lat <= NORTH and WEST <= lon <= EAST:
            self.elements.append({
                "type": kind, "id": identifier, "lat": round(lat, 7), "lon": round(lon, 7), "tags": tags,
            })

    def node(self, node):
        location = node.location
        if location.valid() and SOUTH <= location.lat <= NORTH and WEST <= location.lon <= EAST:
            if tags := extract_tags(node.tags):
                self.add("node", node.id, (location.lat, location.lon), tags)

    def way(self, way):
        if tags := extract_tags(way.tags):
            self.add("way", way.id, center(node.location for node in way.nodes), tags)

    def area(self, area):
        if not area.from_way() and (tags := extract_tags(area.tags)):
            locations = (node.location for ring in area.outer_rings() for node in ring)
            self.add("relation", area.orig_id(), center(locations), tags)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="Extracto .osm.pbf de Ecuador")
    parser.add_argument("output", type=Path, help="Ruta del JSON resultante")
    args = parser.parse_args()

    with osmium.io.Reader(str(args.input)) as reader:
        timestamp = reader.header().get("osmosis_replication_timestamp")

    features = RadarFeatures()
    features.apply_file(str(args.input), locations=True)
    if not features.elements:
        raise SystemExit("El archivo no contiene los elementos esperados en Santo Domingo.")

    document = {
        "osm3s": {
            "timestamp_osm_base": timestamp,
            "copyright": "© OpenStreetMap contributors, ODbL 1.0",
        },
        "elements": sorted(features.elements, key=lambda element: (element["type"], element["id"])),
    }
    args.output.write_text(json.dumps(document, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(features.elements)} elementos extraídos. Corte OSM: {timestamp or 'sin fecha en el archivo'}.")


if __name__ == "__main__":
    main()
