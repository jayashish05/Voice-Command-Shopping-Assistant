# Approach

VoiceCart is a React/Vite/TypeScript mobile web app adapted from the supplied Figma Make screens. The UI keeps the voice-first flow: auth or guest access, three-step onboarding, a persistent bottom navigation, and a full-screen listening → processing → confirmation overlay.

Voice commands use the browser Web Speech API and a deterministic parser. Locale dictionaries recognize common add, remove, quantity, completion, undo, brand, and price phrases in six languages. When microphone recognition is unavailable, the same parser accepts typed commands.

Firebase Authentication supports anonymous guests and email/password accounts. Firestore stores each user’s profile, shopping list, and completed-item history under their UID. A local-storage adapter keeps the app runnable before Firebase configuration is supplied.

Recommendations are intentionally explainable: purchase frequency and reorder intervals drive history/low-stock ideas, while product metadata drives seasonal, sale, and substitute suggestions. A compact bundled grocery catalog supplies dependable demo search results without a live retailer API.
