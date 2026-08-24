# VoiceCart

VoiceCart is a mobile-first voice shopping assistant built from the supplied Figma Make design. It lets shoppers manage an empty-by-default categorized grocery list, search a broad grocery catalog by voice, add recipe ingredient bundles, and receive explainable recommendations based on list context, history, seasonal tags, sale flags, and substitutes.

## Features

- Voice commands for add, remove, quantity changes, completion, undo, and product search.
- Recipe bundles: “I want to make an omelette” adds the required ingredients as one reviewable batch.
- English, Hindi, Spanish, French, German, and Japanese locale selection.
- Browser Web Speech API with full-result transcript aggregation and typed-command fallback.
- Guest mode with anonymous Firebase auth, plus email/password account upgrade.
- Firestore persistence for each user's profile, list, and shopping history.
- Broad local grocery catalog with demo prices, brands, availability, ratings, and substitutions (116 curated products plus 1,200 normalized Kaggle products).
- 500 instant recipe bundles plus a lazy-loaded catalog of 24,941 normalized Kaggle recipe records. Unknown recipe phrases search the full catalog before using Gemini for semantic disambiguation.
- Contextual pairings and low-stock suggestions immediately after list changes.
- Optional Gemini/server-side AI insight adapter with deterministic fallback when no provider is configured.
- Responsive mobile UI matching the VoiceCart Figma design language.

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

The app runs in local mode when Firebase variables are empty. New accounts start with an empty list; catalog products are suggestions only and are never inserted into the user’s list. Add the Firebase web app values to `.env` to enable cloud authentication and Firestore persistence.

To enable AI-generated context suggestions, configure either `VITE_INSIGHTS_API_URL` to a server-side proxy (recommended) or `VITE_GEMINI_API_KEY` for local testing. The app validates every returned product ID against the local catalog and falls back to deterministic recommendations if the provider is unavailable. Do not expose a production Gemini key in a browser bundle.

To refresh the normalized Kaggle snapshot after installing `kagglehub` and authenticating locally:

```bash
npm run data:normalize
```

The command writes compact recipe data to `public/data/recipes.catalog.json` for lazy browser retrieval, plus an instant subset under `src/data`; raw Kaggle downloads remain in the local `kagglehub` cache and must not be committed.

## Firebase setup

1. Create a Firebase project and a Web App.
2. Enable Authentication providers: Anonymous and Email/Password.
3. Create a Firestore database.
4. Copy the web app values into `.env`.
5. Deploy rules and hosting:

```bash
firebase login
firebase use YOUR_PROJECT_ID
firebase deploy --only firestore:rules,hosting
```

The `firebase.json` config rewrites all routes to `index.html` for the single-page app. Do not commit `.env`, service-account files, or build artifacts.

## Voice examples

- “Add 2 bottles of water”
- “I need apples”
- “Remove milk from my list”
- “Make bananas 5”
- “Find organic apples under $5”
- “Search toothpaste, brand Colgate”
- “I want to make an omelette”
- “Set apples to 5 and milk to 2”

Voice recognition requires a supported browser and microphone permission. The overlay always exposes a typed fallback when recognition is unavailable or denied.

## Validation

```bash
npm run typecheck
npm run build
```

Prices, ratings, inventory, sale status, and substitute relationships are demo enrichment fields attached to the bundled catalog. Kaggle references used for the catalog/recipe normalization are documented in `DATA_SOURCES.md`; the raw datasets are not bundled into the browser build.
