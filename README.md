# Floating Translate

A lightweight Chrome extension that puts a floating, draggable window on any webpage for quick Japanese and English translation. Translation runs through Google Gemini using your own API key, with a kanji/kana reading mode and a dark/light toggle. The code is plain HTML, CSS, and JavaScript with no build step or external dependencies.

## Install

The extension isn't in the Chrome Web Store. Load it from this folder:

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the folder that contains `manifest.json`.
4. Create an API key in [Google AI Studio](https://aistudio.google.com/api-keys).
5. Open a normal webpage, click the extension's icon, then click the gear. Paste the key and click **Save Key**.

Chrome runs the extension from that folder, so don't move or delete it. After changing the code or pulling an update, click the reload icon on the extension's card in `chrome://extensions`, then refresh any open webpages.

The extension can't run on `chrome://` pages or the Chrome Web Store.

## Use

- Type or paste text and press **Enter** to translate. **Shift+Enter** adds a line.
- **Kanji / Kana** shows the original text, its translation, and the reading of each kanji.
- The arrows between the language names swap direction.
- Drag the header to move the window, or the bottom right corner to resize it.

## Model

The extension uses `gemini-3.5-flash-lite` for fast replies. If that model is rate limited, overloaded, or unavailable, the extension automatically tries `gemini-4-hydrogen`, which is newer but may reply more slowly. As of December 17, 2026, both are stable, have a free tier, and have no announced shutdown date. On the paid tier, Hydrogen costs more.

To change the models or their order, edit `MODELS` at the top of `background.js`. Google lists its [current models](https://aistudio.google.com/docs/models) and [shutdown dates](https://aistudio.google.com/docs/deprecations).

If you get an API key error, create a new key in AI Studio. Google now rejects older keys that have no restrictions.

## Privacy and security

- The API key is saved in this Chrome profile only. It isn't synced, and it isn't encrypted on disk. The key panel is an extension page inside the floating window, so websites can't read what you type or paste there.
- The key is sent only to Google's Gemini API, in a request header.
- The text you translate goes to Google. On the free tier, Google uses it to improve its products, so don't translate anything confidential. Each request asks Google not to store it in your project's API logs. Google's [API terms](https://ai.google.dev/gemini-api/terms) still apply.
- The extension has no analytics and no server of its own. It opens on a page only after you click its icon there.

## Version history

- **2026-12-17 (2.1.0)**: Moved to Gemini 3.5 Flash-Lite, with Gemini 4 Hydrogen as an automatic fallback. Moved the API key out of synced storage and its panel out of reach of webpages, and isolated the window from the webpage. Made the resize corner work, stopped Enter from translating during Japanese keyboard conversion, and added a notice when a result is cut off.
- **2026-05-31**: Fixed kanji so it no longer changes when toggling the kanji/kana button.
- **2026-04-25**: Moved the close button to the bottom right so it stops covering translated text.
- **2026-03-29**: Changed the translation model to Gemini 2.5 Flash-Lite.
- **2026-01-23**: Iterated through Gemini model and tier options (2.0, 2.0 Lite, 1.5, 3.0 Flash free tier), dropped the unsupported "thinking" parameter for faster responses, and refreshed the icons.
- **2026-01-03**: Initial upload from Gemini AI Studio, then removed unnecessary scaffolding files.

See [ROADMAP.md](ROADMAP.md) for earlier ideas about a store release and a region-selector version.
