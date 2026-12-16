# MelodyLingo

MelodyLingo is a React Native + Expo app for learning English vocabulary through songs. Import Chinese lyrics, review an AI-assisted translation and vocabulary draft, then practise the saved words in short sessions.

<details>
<summary><strong>Versions · 版本说明</strong> — Original (main) / ChatGPT 6.3 astra</summary>

[**Original · 原版**](https://github.com/Passerby325/MelodyLingo/tree/main) lives on `main`. In [**ChatGPT 6.3 astra**](https://github.com/Passerby325/MelodyLingo/tree/ChatGPT-6.3-astra), ChatGPT redesigned the interface while keeping the original workflow for importing lyrics, studying vocabulary and reviewing mistakes.

原版保留在 `main`。在 6.3 astra 版中，ChatGPT 保留了歌词导入、双语对照、单词练习和错题复习，重新设计了界面和学习流程。

- **Visual hierarchy and progressive disclosure · 主次分明** — 参考 Nielsen Norman Group 的[视觉层级](https://www.nngroup.com/articles/principles-visual-design/)和[渐进式披露](https://www.nngroup.com/articles/progressive-disclosure/)，首页突出「开始试学」或「继续练习」，选歌和题量按需展开。
- **Clear actions · 让下一步一目了然** — 参考 Steve Krug 的 [*Don’t Make Me Think*](https://sensible.com/dont-make-me-think/)，用「加入曲库并练习」这样的按钮文字，让用户在点击前就知道会发生什么。

[Android preview · 下载安卓预览版](https://github.com/Passerby325/MelodyLingo/releases/tag/v2.0.0-6.3-astra.1)

</details>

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
