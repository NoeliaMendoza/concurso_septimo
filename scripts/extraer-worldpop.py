"""Recorta el GeoTIFF de WorldPop y conserva los conteos positivos por píxel."""

import argparse
import json
from pathlib import Path

import rasterio
from rasterio.windows import from_bounds

# Incluye margen alrededor del cantón para consultas cercanas al límite.
BOUNDS = (-79.559, -0.711, -78.735, 0.029)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()

    with rasterio.open(args.input) as raster:
        if raster.crs.to_epsg() != 4326 or raster.transform.b != 0 or raster.transform.d != 0:
            raise SystemExit("Se requiere un GeoTIFF en EPSG:4326 con cuadrícula sin rotación.")
        window = from_bounds(*BOUNDS, transform=raster.transform).round_offsets().round_lengths()
        data = raster.read(1, window=window, masked=True)
        transform = raster.window_transform(window)

    rows = []
    for line in data.filled(0):
        row = []
        for column, value in enumerate(line):
            hundredths = round(float(value) * 100) if value > 0 else 0
            if hundredths > 0:
                row.extend((column, hundredths))
        rows.append(row)

    if not any(rows):
        raise SystemExit("El recorte no contiene valores positivos de población.")

    document = {
        "year": 2025,
        "release": "R2025A v1",
        "west": transform.c,
        "north": transform.f,
        "width": data.shape[1],
        "longitudeStep": transform.a,
        "latitudeStep": -transform.e,
        "rows": rows,
    }
    args.output.write_text(json.dumps(document, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{sum(len(row) // 2 for row in rows)} píxeles con población estimada.")


if __name__ == "__main__":
    main()
