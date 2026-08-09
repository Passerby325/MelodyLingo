# MelodyLingo

MelodyLingo is a React Native + Expo app for learning English vocabulary through songs. Import Chinese lyrics, translate them with an AI provider, extract useful B2+ words, and practise them in short sessions.

## What it does

- Imports lyrics and creates a reusable vocabulary set.
- Supports Google Gemini, NVIDIA, and OpenCode-compatible models.
- Generates multiple-choice, fill-in-the-blank, and translation practice.
- Tracks mastered words and mistakes locally on the device.
- Keeps API keys out of AsyncStorage by using Expo SecureStore on supported mobile devices.

## Run locally

Requirements: a current Node.js LTS release, npm, and either Expo Go or an Android/iOS development environment.

```bash
git clone https://github.com/Passerby325/MelodyLingo.git
cd MelodyLingo
npm ci
npm start
```

Open **Settings** in the app, choose an AI provider, and enter your own API key. Obtain keys from [Google AI Studio](https://aistudio.google.com/app/apikey), [NVIDIA Build](https://build.nvidia.com/), or your OpenCode provider.

Real keys must never be committed. `.env.example` contains placeholders only and is optional for local tooling.

## Useful commands

```bash
npm run android    # Run the Android development build
npm run ios        # Run the iOS development build
npm run web        # Run the web preview
npm run check      # TypeScript + domain tests
```

## Architecture

```text
src/
├── domain/       # Pure vocabulary-library rules and tests
├── navigation/   # App navigation
├── screens/      # React Native screens
├── services/     # AI adapters and secure settings storage
├── store/        # Zustand state and persistence orchestration
├── types/        # Shared domain types
└── constants/    # Theme and app constants
```

The library domain owns song import and deletion rules. Screens call the Zustand store interface instead of mutating AsyncStorage directly. API-provider credentials cross a separate secure-storage seam.

## Data and security

- Learning data is stored locally with AsyncStorage.
- API keys use Expo SecureStore on supported mobile platforms.
- Web preview keys remain in memory for the current session and are not persisted.
- If a real credential is ever committed, revoke it with the provider immediately; deleting the text from a later commit is not sufficient.

## License

MIT
