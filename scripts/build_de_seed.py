import csv
import glob
import json
import os
import re
from datetime import date
import duckdb

OFF_PARQUET_URL = os.environ.get(
    "OFF_PARQUET_PATH",
    "https://huggingface.co/datasets/openfoodfacts/product-database/resolve/main/food.parquet",
)
OUT_PATH = "public/data/de-food-seed.json"
BLS_DIR = "scripts/bls"
MAX_SUPP_ITEMS = 8000

BRAND_REGEX = (
    r"\b("
    r"esn|more nutrition|myprotein|bulk|rühl24|ruehl24|bodybuilding depot|"
    r"rocka|hsn|prozis|body attack|peak|weider|optimum nutrition|zec\+|"
    r"foodspring|all stars|sportness|wellmix|ehrmann|barebells|ahead|"
    r"ironmaxx|scitec|biotech|olimp|gn laboratories|got7|multipower|"
    r"powerbar|inlead|sinob|neoh|yfood|holy|quantum leap|natural elements|"
    r"sunday natural|esn designer|nu3|koawach|koro|dextro"
    r")\b"
)

KEYWORD_REGEX = (
    r"(whey|isoclear|iso clear|clear iso|casein|kreatin|creatin|"
    r"proteinriegel|protein bar|high protein|protein pudding|protein drink|"
    r"protein shake|mass gainer|eaa|bcaa|omega[- ]?3|pre[- ]?workout|skyr|magerquark)"
)

def parse_float(val):
    if val is None:
        return None
    if isinstance(val, (int, float)):
        return float(val)
    s = str(val).strip().replace(",", ".")
    s = re.sub(r"[^\d.\-]", "", s)
    if not s:
        return None
    try:
        return float(s)
    except ValueError:
        return None

def fetch_off_supplements():
    print("Connecting to Open Food Facts Parquet...")
    con = duckdb.connect()
    con.execute("INSTALL httpfs; LOAD httpfs;")

    cols = {
        row[0]
        for row in con.execute(
            f"DESCRIBE SELECT * FROM read_parquet('{OFF_PARQUET_URL}')"
        ).fetchall()
    }
    if "unique_scans_n" in cols:
        order_expr = "COALESCE(unique_scans_n, 0) DESC"
    elif "popularity_key" in cols:
        order_expr = "COALESCE(popularity_key, 0) DESC"
    else:
        order_expr = "code ASC"

    query = f"""
    WITH raw AS (
        SELECT
            code,
            TRIM(COALESCE(
                list_filter(product_name, lambda x: x.lang = 'de')[1].text,
                list_filter(product_name, lambda x: x.lang = 'main')[1].text,
                product_name[1].text
            )) AS name,
            TRIM(COALESCE(brands, '')) AS brand,
            TRY_CAST(serving_quantity AS DOUBLE) AS serving,
            list_filter(nutriments, lambda x: x.name = 'energy-kcal')[1]."100g" AS kcal,
            list_filter(nutriments, lambda x: x.name = 'proteins')[1]."100g" AS p,
            list_filter(nutriments, lambda x: x.name = 'carbohydrates')[1]."100g" AS c,
            list_filter(nutriments, lambda x: x.name = 'fat')[1]."100g" AS f,
            {order_expr.rsplit(' ', 1)[0]} AS pop
        FROM read_parquet('{OFF_PARQUET_URL}')
        WHERE list_contains(countries_tags, 'en:germany')
          AND length(code) BETWEEN 8 AND 14
          AND regexp_matches(code, '^[0-9]+$')
    ),
    filtered AS (
        SELECT *,
            ROW_NUMBER() OVER (PARTITION BY code ORDER BY pop DESC NULLS LAST) AS rn
        FROM raw
        WHERE name IS NOT NULL AND length(name) >= 2
          AND (
              regexp_matches(lower(brand), '{BRAND_REGEX}')
              OR regexp_matches(lower(name), '{KEYWORD_REGEX}')
          )
          AND kcal IS NOT NULL AND p IS NOT NULL AND c IS NOT NULL AND f IS NOT NULL
          AND kcal >= 0 AND kcal <= 950
          AND p >= 0 AND c >= 0 AND f >= 0
          AND (p + c + f) <= 105
          AND (
              kcal = 0
              OR abs(kcal - (4 * p + 4 * c + 9 * f)) <= GREATEST(55, kcal * 0.30)
          )
    )
    SELECT code, name, brand, kcal, p, c, f, serving
    FROM filtered
    WHERE rn = 1
    ORDER BY pop DESC NULLS LAST
    LIMIT {MAX_SUPP_ITEMS}
    """

    rows = con.execute(query).fetchall()
    items = []
    for code, name, brand, kcal, p, c, f, serving in rows:
        item = {
            "id": code,
            "code": code,
            "name": name[:90],
            "brand": brand.split(",")[0].strip()[:40] if brand else "",
            "kcal": round(kcal),
            "p": round(p, 1),
            "c": round(c, 1),
            "f": round(f, 1),
            "cat": "supp",
        }
        if serving and 1 <= serving <= 500:
            item["serving"] = round(serving)
        items.append(item)

    print(f"-> Loaded {len(items)} cleaned DE supplement/fitness items.")
    return items

def load_bls_basics():
    files = sorted(
        glob.glob(os.path.join(BLS_DIR, "**", "*.xlsx"), recursive=True)
        + glob.glob(os.path.join(BLS_DIR, "**", "*.csv"), recursive=True)
    )
    # Prefer the main BLS data table over component/mapping tables
    data_files = [
        f for f in files
        if "components" not in os.path.basename(f).lower()
        and "mapping" not in os.path.basename(f).lower()
    ]
    files = data_files or files
    if not files:
        print("Info: No BLS file found in scripts/bls/ (skipping basics).")
        return []

    path = next((f for f in files if "daten" in os.path.basename(f).lower()), files[0])
    print(f"Loading BLS basics from {path}...")

    def find_col(headers, patterns):
        for p in patterns:
            for idx, h in enumerate(headers):
                if "datenherkunft" in h or "referenz" in h:
                    continue
                if p in h:
                    return idx
        return None

    headers, data_rows = [], []
    if path.endswith(".xlsx"):
        import openpyxl
        wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
        ws = wb.active
        header_row = next(ws.iter_rows(min_row=1, max_row=1, values_only=True), ())
        headers = [str(c or "").strip().lower() for c in header_row]
        idx_id = find_col(headers, ["bls code", "sbls", "bls", "code"])
        idx_name = find_col(headers, ["lebensmittelbezeichnung", "bezeichnung", "stxt"])
        idx_kcal = find_col(headers, ["enercc energie", "[kcal/100g]", "enercc", "kcal"])
        idx_p = find_col(headers, ["prot625 protein", "prot625", "protein", "eiweiß", "eiweiss"])
        idx_c = find_col(headers, ["cho kohlenhydrate", "cho ", "kohlenhydrat"])
        idx_f = find_col(headers, ["fat fett", "fat ", "fett"])
        if None in (idx_name, idx_kcal, idx_p, idx_c, idx_f):
            print(f"Warning: Could not map BLS columns. Headers: {headers[:25]}")
            wb.close()
            return []
        max_col = max(i for i in (idx_id, idx_name, idx_kcal, idx_p, idx_c, idx_f) if i is not None) + 1
        data_rows = list(ws.iter_rows(min_row=2, max_col=max_col, values_only=True))
        wb.close()
    else:
        with open(path, "r", encoding="utf-8-sig", errors="replace") as fh:
            sample = fh.read(4096)
            fh.seek(0)
            delim = ";" if sample.count(";") > sample.count(",") else ","
            reader = csv.reader(fh, delimiter=delim)
            headers = [c.strip().lower() for c in next(reader)]
            data_rows = list(reader)
        idx_id = find_col(headers, ["bls code", "sbls", "bls", "code"])
        idx_name = find_col(headers, ["lebensmittelbezeichnung", "bezeichnung", "stxt"])
        idx_kcal = find_col(headers, ["enercc energie", "[kcal/100g]", "enercc", "kcal"])
        idx_p = find_col(headers, ["prot625 protein", "prot625", "protein", "eiweiß", "eiweiss"])
        idx_c = find_col(headers, ["cho kohlenhydrate", "cho ", "kohlenhydrat"])
        idx_f = find_col(headers, ["fat fett", "fat ", "fett"])
        if None in (idx_name, idx_kcal, idx_p, idx_c, idx_f):
            print(f"Warning: Could not map BLS columns. Headers: {headers[:25]}")
            return []

    basics = []
    for n, row in enumerate(data_rows):
        if len(row) <= max(idx_name, idx_kcal, idx_p, idx_c, idx_f):
            continue
        name = str(row[idx_name] or "").strip()
        kcal, p, c, f = parse_float(row[idx_kcal]), parse_float(row[idx_p]), parse_float(row[idx_c]), parse_float(row[idx_f])
        if not name or None in (kcal, p, c, f):
            continue
        bls_id = str(row[idx_id]).strip() if idx_id is not None and row[idx_id] else f"bls-{n}"
        basics.append({
            "id": f"bls_{bls_id}",
            "code": None,
            "name": name[:90],
            "brand": "BLS",
            "kcal": round(kcal),
            "p": round(p, 1),
            "c": round(c, 1),
            "f": round(f, 1),
            "cat": "basic",
        })
    print(f"-> Loaded {len(basics)} BLS basic foods.")
    return basics

def load_existing_supplements():
    if not os.path.exists(OUT_PATH):
        return []
    with open(OUT_PATH, "r", encoding="utf-8") as fh:
        existing = json.load(fh)
    supps = [item for item in existing.get("items", []) if item.get("cat") == "supp"]
    print(f"-> Reused {len(supps)} existing DE supplement/fitness items from {OUT_PATH}.")
    return supps

def main():
    import sys
    reuse_supp = "--reuse-supp" in sys.argv
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    supps = load_existing_supplements() if reuse_supp else fetch_off_supplements()
    all_items = supps + load_bls_basics()
    payload = {
        "version": 1,
        "generatedAt": date.today().isoformat(),
        "attribution": "Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0 (CC BY 4.0)",
        "count": len(all_items),
        "items": all_items,
    }
    with open(OUT_PATH, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, separators=(",", ":"))
    size_kb = os.path.getsize(OUT_PATH) / 1024
    print(f"DONE: {OUT_PATH} ({len(all_items)} items, {size_kb:.0f} KB)")

if __name__ == "__main__":
    main()
