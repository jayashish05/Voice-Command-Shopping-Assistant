# VoiceCart

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Available-00c853?style=for-the-badge)](https://voice-commanding-shopping.web.app/)
[![Built with TypeScript](https://img.shields.io/badge/TypeScript-72.1%25-3178c6?style=for-the-badge)](https://www.typescriptlang.org/)
[![Firebase](https://img.shields.io/badge/Firebase-Backend-orange?style=for-the-badge)](https://firebase.google.com/)

VoiceCart is a modern, mobile-first voice shopping assistant that makes grocery list management faster and more intuitive through natural language. Users can add items, adjust quantities, search products, and create recipe-based shopping bundles using voice or typed input.

**Live Demo:** https://voice-commanding-shopping.web.app/

## Overview

VoiceCart combines voice interaction, smart catalog search, and persistent user data to create a polished shopping experience. It is designed for mobile-first use and supports both guest and authenticated workflows.

## Key Features

- Voice-powered grocery list management
- Recipe-based ingredient bundle creation
- Smart product search with availability and substitutes
- Context-aware recommendations and low-stock suggestions
- Guest mode and Firebase authentication
- Firestore-backed persistence for profiles, lists, and history
- Multi-language support for English, Hindi, Spanish, French, German, and Japanese
- Responsive UI optimized for mobile shopping
- Typed fallback when speech recognition is unavailable

## Tech Stack

- **Frontend:** React, TypeScript, Vite
- **Styling:** CSS
- **Backend / Services:** Firebase Authentication, Firestore, Firebase Hosting
- **AI / Insights:** Optional Gemini-based recommendations
- **Data Processing:** Python scripts for catalog and recipe normalization

## Getting Started

### Prerequisites

- Node.js and npm
- A Firebase project with Authentication and Firestore enabled

### Installation

```bash
git clone https://github.com/jayashish05/Voice-Command-Shopping-Assistant.git
cd Voice-Command-Shopping-Assistant
npm install
```

### Environment Setup

Copy the example environment file and add your Firebase credentials:

```bash
cp .env.example .env
```

If you want AI-generated insights, configure the optional Gemini or proxy variables described in the project environment file.

### Run Locally

```bash
npm run dev
```

### Production Build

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
- A typed fallback is available when speech recognition is unavailable or denied.
- Catalog enrichment fields such as price, rating, inventory, and substitutes are demo data.
- The app is optimized for mobile-first shopping workflows.

## License

This project does not currently include a license.
