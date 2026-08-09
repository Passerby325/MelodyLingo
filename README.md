# MelodyLingo

MelodyLingo is a React Native + Expo app for learning English vocabulary through songs. Import Chinese lyrics, review an AI-assisted translation and vocabulary draft, then practise the saved words in short sessions.

## What it does

- Reviews extracted vocabulary and the full English translation before saving an import.
- Supports Google Gemini on web and native platforms. NVIDIA and OpenCode-compatible models are available in native builds.
- Generates multiple-choice, fill-in-the-blank, and translation practice.
- Tracks attempts, correct answers, streaks, mastered words, and mistakes locally on the device.
- Keeps the original and translated lyrics together in song history.
- Keeps API keys out of AsyncStorage by using Expo SecureStore on supported mobile devices.

## Run locally

Requirements: a current Node.js LTS release, npm, and either Expo Go or an Android/iOS development environment.

```bash
git clone https://github.com/Passerby325/MelodyLingo.git
cd MelodyLingo
npm ci
npm start
```

Open **Settings** in the app, choose an AI provider, and enter your own API key. Obtain keys from [Google AI Studio](https://aistudio.google.com/app/apikey), [NVIDIA Build](https://build.nvidia.com/), or your OpenCode provider. The web build intentionally exposes Gemini only because the other provider clients require native-side credential handling.

Real keys must never be committed. `.env.example` contains placeholders only and is optional for local tooling.

## Useful commands

```bash
npm run android    # Run the Android development build
npm run ios        # Run the iOS development build
npm run web        # Run the web preview
npm run build:web  # Create a production web export
npm run check      # TypeScript + domain tests
```

## Architecture

```text
src/
|-- domain/       # Pure library, import, practice, and progress rules
|-- navigation/   # App navigation
|-- screens/      # React Native screens
|-- services/     # AI adapters and durable storage boundaries
|-- store/        # Zustand state and persistence orchestration
|-- types/        # Shared domain types
`-- constants/    # Theme and app constants
```

The domain layer owns song-library rules, import collection, practice-session state, and learning-progress updates. Screens call the Zustand store interface instead of mutating AsyncStorage directly. Library writes use a versioned snapshot, while API-provider credentials cross a separate secure-storage seam.

## Data and security

- Learning data is stored locally with AsyncStorage in a versioned library snapshot, with legacy data loaded for compatibility.
- API keys use Expo SecureStore on supported mobile platforms.
- Web preview keys remain in memory for the current session and are not persisted.
- If a real credential is ever committed, revoke it with the provider immediately; deleting the text from a later commit is not sufficient.

## License

MIT
