# VoiceCart

VoiceCart is a mobile-first voice shopping assistant that helps shoppers build and manage grocery lists using natural speech. It combines voice command support, smart catalog search, recipe-based ingredient bundling, and contextual recommendations in a clean responsive interface.

**Live Demo:** https://voice-commanding-shopping.web.app/

## Features

- Voice-powered shopping list management for adding, removing, and updating quantities
- Recipe commands that can add ingredient bundles in one step
- Smart grocery catalog search with availability, pricing, and substitute suggestions
- AI-assisted contextual recommendations with deterministic fallback behavior
- Guest mode plus Firebase authentication for account-based syncing
- Firestore persistence for shopping lists, user profiles, and history
- Multi-language support for English, Hindi, Spanish, French, German, and Japanese
- Responsive mobile-first UI optimized for shopping on the go

## Tech Stack

- **Frontend:** React, TypeScript, Vite
- **Styling:** CSS
- **Backend / Services:** Firebase Authentication, Firestore, Firebase Hosting
- **AI / Enhancements:** Optional Gemini-based insights
- **Data Processing:** Python scripts for catalog and recipe normalization

## Getting Started

### Prerequisites

- Node.js and npm installed
- A Firebase project with Authentication and Firestore enabled

### Installation

```bash
git clone https://github.com/jayashish05/Voice-Command-Shopping-Assistant.git
cd Voice-Command-Shopping-Assistant
npm install
```

### Environment Setup

Create a `.env` file using your Firebase web app configuration:

```bash
cp .env.example .env
```

Then add your Firebase and optional AI variables.

### Run Locally

```bash
npm run dev
```

### Build for Production

```bash
npm run build
```

## Voice Command Examples

- “Add 2 bottles of water”
- “I need apples”
- “Remove milk from my list”
- “Make bananas 5”
- “Find organic apples under $5”
- “Search toothpaste, brand Colgate”
- “I want to make an omelette”
- “Set apples to 5 and milk to 2”

## Project Structure

- `src/` — application source code
- `public/` — static assets and catalog data
- `scripts/` — data normalization utilities
- `firebase.json` — Firebase Hosting configuration

## Notes

- Voice recognition requires a supported browser and microphone permission.
- The app includes a typed fallback when speech recognition is unavailable.
- Catalog enrichment fields such as price, rating, inventory, and substitutes are demo data.

## License

This project does not currently include a license.
