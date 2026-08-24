"""Normalize the two Kaggle datasets into the small contracts used by VoiceCart.

The raw Kaggle downloads stay outside the repository. This script only writes
the generated, browser-safe JSON files under src/data.

Examples:
  python3 scripts/normalize_kaggle_data.py
  python3 scripts/normalize_kaggle_data.py --products-dir /path/to/walmart --recipes-dir /path/to/recipes
"""

from __future__ import annotations

import argparse
import csv
import json
import re
from pathlib import Path
from typing import Any

import kagglehub


ROOT = Path(__file__).resolve().parents[1]
PRODUCT_DATASET = "polartech/walmart-grocery-product-dataset"
RECIPE_DATASET = "prashantsingh001/recipes-dataset-64k-dishes"
ALL_MONTHS = list(range(1, 13))

# These grocery staples are intentionally kept in sync with the runtime
# additions in src/data/additionalProducts.ts so recipe ingredients can map to
# real list products instead of being silently discarded.
EXTRA_RECIPE_PRODUCTS: dict[str, tuple[str, list[str], str]] = {
    "potatoes": ("Russet potatoes", ["potato", "potatoes", "aloo"], "bag"),
    "cumin": ("Ground cumin", ["cumin", "jeera"], "jar"),
    "turmeric": ("Ground turmeric", ["turmeric", "haldi"], "jar"),
    "chili-powder": ("Chili powder", ["chili powder", "chilli powder", "lal mirch"], "jar"),
    "salt": ("Fine sea salt", ["salt", "namak"], "canister"),
    "sour-cream": ("Sour cream", ["sour cream"], "tub"),
    "basmati-rice": ("Basmati rice", ["basmati rice", "basmati"], "bag"),
    "plain-yogurt": ("Plain yogurt", ["plain yogurt", "yogurt", "curd", "dahi"], "tub"),
    "mint": ("Fresh mint", ["mint", "pudina"], "bunch"),
    "garam-masala": ("Garam masala", ["garam masala", "garam-masala"], "jar"),
    "cardamom": ("Green cardamom", ["cardamom", "elaichi"], "jar"),
    "cinnamon": ("Cinnamon sticks", ["cinnamon", "cinnamon sticks", "dalchini"], "jar"),
    "cloves": ("Whole cloves", ["cloves", "clove", "laung"], "jar"),
    "garlic": ("Fresh garlic", ["garlic", "lahsun"], "bag"),
    "ginger": ("Fresh ginger", ["ginger", "adrak"], "piece"),
    "cilantro": ("Fresh cilantro", ["cilantro", "coriander", "dhaniya"], "bunch"),
}


def normalize(value: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]", " ", value.lower())).strip()


def slug(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")[:72]


def first_number(value: str) -> float:
    match = re.search(r"\d+(?:\.\d+)?", value.replace(",", ""))
    return float(match.group()) if match else 0.0


def category_for(row: dict[str, str]) -> str:
    text = " ".join(row.get(key, "") for key in ("DEPARTMENT", "CATEGORY", "SUBCATEGORY", "BREADCRUMBS")).lower()
    if any(word in text for word in ("produce", "fruit", "vegetable", "herb", "salad")):
        return "Produce"
    if any(word in text for word in ("dairy", "milk", "cheese", "yogurt", "egg")):
        return "Dairy"
    if any(word in text for word in ("bakery", "bread", "baking", "tortilla")):
        return "Bakery"
    if any(word in text for word in ("meat", "seafood", "chicken", "beef", "pork", "deli")):
        return "Meat & Protein"
    if any(word in text for word in ("snack", "chip", "cookie", "candy", "cracker")):
        return "Snacks"
    if any(word in text for word in ("beverage", "drink", "water", "coffee", "juice", "soda")):
        return "Beverages"
    if any(word in text for word in ("household", "paper", "cleaning", "laundry", "storage")):
        return "Household"
    return "Pantry"


def unit_for(name: str, size: str) -> str:
    text = f"{name} {size}".lower()
    for unit in ("bottle", "bag", "box", "pack", "can", "carton", "loaf", "jar", "tub", "roll", "case"):
        if unit in text:
            return unit
    return "item"


def emoji_for(category: str) -> str:
    return {
        "Produce": "🥦",
        "Dairy": "🥛",
        "Bakery": "🍞",
        "Meat & Protein": "🍗",
        "Snacks": "🍿",
        "Beverages": "🥤",
        "Household": "🧺",
        "Pantry": "🛒",
    }[category]


def find_file(root: Path, suffix: str) -> Path:
    matches = sorted(root.rglob(suffix))
    if not matches:
        raise FileNotFoundError(f"Could not find {suffix} below {root}")
    return matches[0]


def normalize_products(dataset_dir: Path, limit: int) -> list[dict[str, Any]]:
    source = find_file(dataset_dir, "*.csv")
    products: list[dict[str, Any]] = []
    seen: set[str] = set()

    with source.open(newline="", encoding="utf-8-sig", errors="replace") as handle:
        for row in csv.DictReader(handle):
            name = re.sub(r"\s+", " ", row.get("PRODUCT_NAME", "")).strip(" .")
            if len(name) < 3:
                continue
            size = re.sub(r"\s+", " ", row.get("PRODUCT_SIZE", "")).strip() or "1 item"
            key = f"{normalize(name)}|{normalize(size)}"
            if key in seen:
                continue
            price = first_number(row.get("PRICE_CURRENT", "")) or first_number(row.get("PRICE_RETAIL", ""))
            if price <= 0:
                continue
            seen.add(key)
            category = category_for(row)
            retail = first_number(row.get("PRICE_RETAIL", "")) or price
            current = first_number(row.get("PRICE_CURRENT", "")) or price
            brand = re.sub(r"\s+", " ", row.get("BRAND", "")).strip() or "Grocery"
            aliases = [normalize(name)]
            without_brand = normalize(re.sub(re.escape(brand), "", name, flags=re.IGNORECASE))
            if without_brand and without_brand not in aliases:
                aliases.append(without_brand)
            products.append({
                "id": f"kaggle-{row.get('SKU', '') or slug(name)}-{len(products)}",
                "name": name,
                "aliases": aliases,
                "category": category,
                "brand": brand,
                "size": size,
                "unit": unit_for(name, size),
                "price": round(current, 2),
                "currency": "USD",
                "available": True,
                "rating": 4.4,
                "emoji": emoji_for(category),
                "substituteIds": [],
                "seasonMonths": ALL_MONTHS,
                "onSale": bool(row.get("PROMOTION", "").strip()) or current < retail,
                "reorderAfterDays": 30,
            })
            if len(products) >= limit:
                break
    return products


def recipe_product_aliases() -> tuple[dict[str, str], dict[str, dict[str, Any]]]:
    products_path = ROOT / "src/data/products.seed.json"
    products = json.loads(products_path.read_text(encoding="utf-8"))
    alias_map: dict[str, str] = {}
    by_id: dict[str, dict[str, Any]] = {}
    for product in products:
        by_id[product["id"]] = product
        for term in [product["name"], *product.get("aliases", [])]:
            alias_map[normalize(term)] = product["id"]
    for product_id, (name, aliases, unit) in EXTRA_RECIPE_PRODUCTS.items():
        by_id[product_id] = {"id": product_id, "name": name, "aliases": aliases, "unit": unit}
        for term in [name, *aliases]:
            alias_map[normalize(term)] = product_id
    return alias_map, by_id


def recipe_ingredient_ids(raw_ingredients: list[str], alias_map: dict[str, str], alias_pattern: re.Pattern[str]) -> list[str]:
    matches: list[str] = []
    for ingredient in raw_ingredients:
        normalized = normalize(ingredient)
        match = alias_pattern.search(normalized)
        if match and alias_map[match.group(1)] not in matches:
            matches.append(alias_map[match.group(1)])
    return matches


def clean_ingredient_name(value: str) -> str:
    text = re.sub(r"\s+", " ", value).strip()
    # Keep the food name while dropping quantities and preparation notes.
    text = re.sub(r"^\s*(?:[\d¼½¾⅓⅔⅛⅜⅝⅞]+(?:\s+\d+/\d+)?|\d+/\d+)\s*", "", text)
    text = re.sub(r"^(?:cups?|tablespoons?|tbsp|teaspoons?|tsp|pounds?|ounces?|oz|grams?|g|kilograms?|kg|liters?|ml|quarts?|cloves?)\s+", "", text, flags=re.IGNORECASE)
    # Commas often separate descriptors (“boneless, skinless chicken”); turn
    # them into spaces so the food name is not accidentally discarded.
    text = text.replace(",", " ")
    text = re.split(r"\s+or\s+", text, maxsplit=1, flags=re.IGNORECASE)[0]
    text = re.sub(r"\b(?:large|small|medium|fresh|frozen|chopped|diced|minced|sliced|ground|melted|crushed|divided|boneless|skinless|optional|to taste|as needed)\b", "", text, flags=re.IGNORECASE)
    return re.sub(r"\s+", " ", text).strip(" .")


def unit_for_ingredient(value: str) -> str:
    text = value.lower()
    for unit in ("cup", "tablespoon", "teaspoon", "pound", "ounce", "gram", "kilogram", "liter", "quart"):
        if unit in text:
            return unit
    return "item"


def normalize_recipes(dataset_dir: Path, limit: int | None) -> list[dict[str, Any]]:
    source = find_file(dataset_dir, "1_Recipe_csv.csv")
    alias_map, products = recipe_product_aliases()
    alias_terms = sorted((term for term in alias_map if len(term) > 2), key=len, reverse=True)
    alias_pattern = re.compile(rf"(?<![a-z0-9])({'|'.join(re.escape(term) for term in alias_terms)})(?![a-z0-9])")
    recipes: list[dict[str, Any]] = []
    priority: list[dict[str, Any]] = []
    regular: list[dict[str, Any]] = []
    seen: set[str] = set()

    with source.open(newline="", encoding="utf-8-sig", errors="replace") as handle:
        for row in csv.DictReader(handle):
            title = re.sub(r"\s+", " ", row.get("recipe_title", "")).strip()
            if len(title) < 4 or normalize(title) in seen:
                continue
            try:
                ingredients = json.loads(row.get("ingredients", "[]"))
            except json.JSONDecodeError:
                continue
            cleaned_pairs = [(ingredient, clean_ingredient_name(ingredient)) for ingredient in ingredients]
            cleaned_pairs = [(raw, ingredient) for raw, ingredient in cleaned_pairs if ingredient]
            cleaned_ingredients = [ingredient for _, ingredient in cleaned_pairs]
            if not cleaned_ingredients:
                continue
            seen.add(normalize(title))
            entry = {
                "id": f"kaggle-recipe-{slug(title)}",
                "name": title,
                "aliases": [normalize(title)],
                "summary": row.get("description", "A recipe matched to your grocery catalog.")[:180],
                "ingredients": [],
            }
            for raw, ingredient_name in cleaned_pairs:
                product_ids = recipe_ingredient_ids([ingredient_name], alias_map, alias_pattern)
                product_id = product_ids[0] if product_ids else None
                entry["ingredients"].append({
                    **({"productId": product_id} if product_id else {"name": ingredient_name}),
                    "quantity": 1,
                    "unit": products[product_id].get("unit", "item") if product_id else unit_for_ingredient(raw),
                })
            if any(term in title.lower() for term in ("biryani", "omelet", "omelette", "curry", "pasta", "pizza", "soup", "salad", "fried rice", "pancake")):
                priority.append(entry)
            else:
                regular.append(entry)
    recipes = priority + regular
    return recipes if limit is None else recipes[:limit]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--products-dir", type=Path)
    parser.add_argument("--recipes-dir", type=Path)
    parser.add_argument("--max-products", type=int, default=1200)
    parser.add_argument("--max-recipes", type=int, default=500)
    parser.add_argument("--max-catalog-recipes", type=int, default=0, help="Full catalog size; 0 means every normalized source recipe")
    args = parser.parse_args()

    products_dir = args.products_dir or Path(kagglehub.dataset_download(PRODUCT_DATASET))
    recipes_dir = args.recipes_dir or Path(kagglehub.dataset_download(RECIPE_DATASET))
    products = normalize_products(products_dir, args.max_products)
    all_recipes = normalize_recipes(recipes_dir, None if args.max_catalog_recipes == 0 else args.max_catalog_recipes)
    recipes = all_recipes[:args.max_recipes]
    (ROOT / "src/data/products.kaggle.json").write_text(json.dumps(products, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (ROOT / "src/data/recipes.kaggle.json").write_text(json.dumps(recipes, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    catalog_path = ROOT / "public/data/recipes.catalog.json"
    catalog_path.parent.mkdir(parents=True, exist_ok=True)
    catalog_path.write_text(json.dumps(all_recipes, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Wrote {len(products)} normalized products, {len(recipes)} instant recipes, and {len(all_recipes)} full recipe records")


if __name__ == "__main__":
    main()
