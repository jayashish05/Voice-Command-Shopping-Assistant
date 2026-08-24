# Data sources

VoiceCart uses a normalized catalog at runtime: 116 curated essentials plus 1,200 normalized product records, 500 instant recipe bundles, and a lazy-loaded full recipe index generated from the source dataset. The current generated snapshot contains 24,941 deduplicated recipe records. Product prices, availability, sale flags, ratings, and substitutions are explicitly demo enrichment rather than live retailer data.

The catalog schema was selected to match the fields exposed by the [Walmart Grocery Product Dataset on Kaggle](https://www.kaggle.com/datasets/polartech/walmart-grocery-product-dataset), which is listed as CC0/Public Domain and includes product names, brands, sizes, prices, and promotions.

Recipe bundles are generated from the [64K Recipes Dataset on Kaggle](https://www.kaggle.com/datasets/prashantsingh001/recipes-dataset-64k-dishes), which documents structured recipe titles, ingredients, categories, and directions. The raw dataset is processed during a data build step; the browser receives normalized product IDs where possible and preserves unmatched ingredient names rather than dropping them. The full index is fetched only when a recipe command or AI list analysis needs it.

If the catalog grows beyond a few thousand products, move product search and recipe retrieval to a server-side indexed store. Keep the same normalized `Product` and `Recipe` contracts so voice parsing and recommendations do not need to change.
