const keyInput = document.getElementById('api-key');
const saveBtn = document.getElementById('save-key');
const statusEl = document.getElementById('status');

// The saved key is never put back on screen; the panel only says whether one exists.
async function showStatus() {
    const { geminiApiKey } = await chrome.storage.local.get('geminiApiKey');
    statusEl.textContent = geminiApiKey ? 'Key saved' : 'No key saved';
}

document.getElementById('key-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const key = keyInput.value.trim();
    if (!key) return;
    await chrome.storage.local.set({ geminiApiKey: key });
    keyInput.value = '';
    showStatus();
    saveBtn.textContent = 'Saved!';
    setTimeout(() => {
        saveBtn.textContent = 'Save Key';
        window.parent.postMessage('ft-key-saved', '*'); // Tells the floating window to close this panel
    }, 1000);
});

document.getElementById('remove-key').addEventListener('click', async () => {
    await chrome.storage.local.remove('geminiApiKey');
    showStatus();
});

// Follow the floating window's light/dark setting
const applyTheme = (theme) => document.body.classList.toggle('dark', theme === 'dark');
chrome.storage.sync.get('geminiTheme').then((data) => applyTheme(data.geminiTheme));
chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes.geminiTheme) applyTheme(changes.geminiTheme.newValue);
});

showStatus();
