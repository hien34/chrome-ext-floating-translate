// Tried in order. Both are stable and have a free tier, checked against Google's docs on 2026-12-17.
// Current list: https://aistudio.google.com/docs/models
const MODELS = [
    { id: 'gemini-3.5-flash-lite' },
    // Gemini 4 thinks at a high level by default; low is its fastest setting.
    { id: 'gemini-4-hydrogen', thinkingConfig: { thinkingLevel: 'LOW' } }
];
// Model unavailable, rate limited, or overloaded. Other errors, such as a bad key, would fail on every model.
const FALLBACK_STATUSES = [404, 429, 500, 503];
const API_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

// The limit includes the model's thinking tokens, so leave room beyond the translation itself.
const MAX_OUTPUT_TOKENS = 8192;

// The key lives in local storage that only the extension's own pages and this worker can read.
async function prepareStorage() {
    await chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });

    // Versions before 2.1.0 kept the key in sync storage. Move it, then delete the synced copy.
    const { geminiApiKey: syncedKey } = await chrome.storage.sync.get('geminiApiKey');
    if (syncedKey === undefined) return;
    const { geminiApiKey: localKey } = await chrome.storage.local.get('geminiApiKey');
    if (!localKey && syncedKey) await chrome.storage.local.set({ geminiApiKey: syncedKey });
    await chrome.storage.sync.remove('geminiApiKey');
}
const storageReady = prepareStorage().catch((error) => console.error('Storage setup failed:', error));

async function getApiKey() {
    await storageReady;
    const { geminiApiKey } = await chrome.storage.local.get('geminiApiKey');
    return geminiApiKey || null;
}

function buildPrompt(action, sourceLang, targetLang) {
    const sourceLangText = sourceLang === 'ja' ? 'Japanese' : 'English';
    const targetLangText = targetLang === 'en' ? 'English' : 'Japanese';
    const direction = `${sourceLangText} to ${targetLangText}`;

    if (action === 'translateTextKanji') {
        return `You are a Japanese linguistic assistant. The user's source text is fixed and must not be altered or reinterpreted.

1. Output the source text EXACTLY as given, character-for-character. Do not substitute, normalize, simplify, or change any kanji. Do not paraphrase. Do not "correct" anything.
2. Add a new line, then output the ${targetLangText} translation of that text.
3. Add a new line, then list each kanji that appears in the original source text, one per line, in the format "Kanji = Hiragana". Use only kanji that literally appear in the source — do not invent or substitute kanji. If the source contains no kanji, omit this section.

The furigana list is supplementary reading help for the original text, not a new translation. Do not re-translate or reinterpret the source in this section.`;
    }
    return `You are a professional translator. Provide only the direct translation from ${direction}. No conversational filler.`;
}

function requestModel(model, request, apiKey, signal) {
    const { id, ...modelConfig } = model;
    return fetch(`${API_BASE_URL}/${id}:streamGenerateContent?alt=sse`, {
        method: 'POST',
        // Send the key as a header, not in the URL, so it stays out of logs.
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: request.text }] }],
            systemInstruction: { parts: [{ text: buildPrompt(request.action, request.sourceLang, request.targetLang) }] },
            generationConfig: { maxOutputTokens: MAX_OUTPUT_TOKENS, ...modelConfig },
            store: false // Ask Google not to keep this request in the project's API logs.
        }),
        signal
    });
}

async function streamTranslation(request, port, signal) {
    const apiKey = await getApiKey();
    if (!apiKey) {
        port.postMessage({ type: 'error', message: 'Missing API key. Click the gear icon to add one.' });
        return;
    }

    let response;
    let modelId;
    for (const model of MODELS) {
        modelId = model.id;
        response = await requestModel(model, request, apiKey, signal);
        if (response.ok || !FALLBACK_STATUSES.includes(response.status)) break;
        console.warn(`${modelId} returned ${response.status}`);
    }

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        port.postMessage({ type: 'error', message: `API Error ${response.status} (${modelId}): ${errorData.error?.message || response.statusText}` });
        return;
    }

    let gotText = false;
    let stopReason = null;

    const handleLine = (line) => {
        if (!line.startsWith('data:')) return;
        let data;
        try {
            data = JSON.parse(line.slice(5));
        } catch {
            return; // Skip malformed chunks
        }
        const candidate = data.candidates?.[0];
        const text = (candidate?.content?.parts || [])
            .filter((part) => part.text && !part.thought)
            .map((part) => part.text)
            .join('');
        if (text) {
            gotText = true;
            port.postMessage({ type: 'chunk', text });
        }
        stopReason = data.promptFeedback?.blockReason || candidate?.finishReason || stopReason;
    };

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop(); // Keep the incomplete line for the next read
        lines.forEach(handleLine);
    }
    handleLine(buffer + decoder.decode());

    if (stopReason && stopReason !== 'STOP') {
        const reason = stopReason === 'MAX_TOKENS' ? 'the result was too long' : stopReason;
        port.postMessage({ type: 'chunk', text: `${gotText ? '\n\n' : ''}[Stopped early: ${reason}]` });
    } else if (!gotText) {
        port.postMessage({ type: 'error', message: 'Gemini returned an empty result. Please try again.' });
        return;
    }
    port.postMessage({ type: 'done' });
}

chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== 'translate-stream') return;

    const controller = new AbortController();
    port.onDisconnect.addListener(() => controller.abort());

    port.onMessage.addListener(async (request) => {
        try {
            await streamTranslation(request, port, controller.signal);
        } catch (error) {
            if (controller.signal.aborted) return; // The page was closed or reloaded
            console.error('Translation Error:', error);
            port.postMessage({ type: 'error', message: error.message || 'Network error' });
        }
    });
});

// Content scripts can't open the options page themselves.
chrome.runtime.onMessage.addListener((request) => {
    if (request.action === 'openOptions') chrome.runtime.openOptionsPage();
});
