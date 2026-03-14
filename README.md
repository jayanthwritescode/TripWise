# TripWise

A thoughtful AI-powered travel architecture tool, designed to curate bespoke itineraries that move at your rhythm. TripWise seamlessly combines Firebase's infrastructure and the Gemini Developer API to provide a comprehensive, interactive travel planning experience.

## Features

- **Intelligent Itinerary Generation:** Leverage Gemini to automatically generate day-by-day travel plans customized to your destination, timeline, and objective.
- **Flight & Hotel Grounding:** Contextually aware location extraction for finding the best accommodation and routing.
- **Persistent Personal Archive:** Store your past and upcoming journeys using local storage, instantly accessible across your sessions without the need for sign-ups.
- **Elegant UI:** Built on to of React and TailwindCSS with a strong focus on fluid animations, micro-interactions, and premium aesthetics.
- **Bring Your Own Key (BYOK) Model:** Operates out of the box using your own Gemini Developer API Key, ensuring you maintain complete control of your generative resources.

## Demo

Watch the demonstration of how TripWise creates perfect journeys in seconds:

<a href="https://youtu.be/--DGFP2jW7s" target="_blank">
  <img src="https://img.youtube.com/vi/--DGFP2jW7s/maxresdefault.jpg" alt="TripWise Demo Video" style="width: 100%; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1);" />
</a>

## Tech Stack

- **Core:** React 19 (via Vite), TypeScript
- **Styling:** TailwindCSS, Lucide-React
- **Cloud Infrastructure:** Firebase (App Initialization)
- **AI Backend:** `@firebase/ai` configured securely with `GoogleAIBackend` connecting straight to the Gemini Developer API

## Getting Started

### Prerequisites

You will need Node.js and npm installed on your local machine. You will also need your own Gemini API key.

1. **Get an API Key:** Navigate to [Google AI Studio](https://aistudio.google.com/app/apikey) and generate a new key.
2. **Setup Firebase Project (Optional but recommended for full use):** Create a new project in the [Firebase Console](https://console.firebase.google.com/).

### Installation

1. Copy the example environment file:
   ```bash
   cp .env.example .env
   ```

2. Open the `.env` file and paste your credentials. If you are not utilizing Firebase Hosting or Firestore directly, simply populating `VITE_FIREBASE_API_KEY` is usually sufficient for the AI to function when using the `GoogleAIBackend()`.

3. Install the dependencies:
   ```bash
   npm install
   ```

4. Start the development server:
   ```bash
   npm run dev
   ```

## Design Philosophy

The interface avoids generic palettes, leaning into deep indigos, sleek glassmorphism layers, and bespoke typography (Playfair Display and Plus Jakarta Sans). Interactive elements employ subtle hover states and micro-animations to create an application that feels alive and premium.

## Deployment

TripWise is configured seamlessly with Firebase Hosting. To deploy your own instance:

```bash
npm run build
firebase deploy --only hosting
```

Your API Keys injected into `.env` at build-time will be properly scaffolded for your production environment. 

## License
MIT
