const keyInput = document.getElementById('api-key');
const statusEl = document.getElementById('status');

// The saved key is never put back on screen; the page only says whether one exists.
async function showStatus(prefix = '') {
    const { geminiApiKey } = await chrome.storage.local.get('geminiApiKey');
    statusEl.textContent = prefix + (geminiApiKey ? 'A key is saved.' : 'No key is saved.');
}

document.getElementById('key-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const key = keyInput.value.trim();
    if (!key) return;
    await chrome.storage.local.set({ geminiApiKey: key });
    keyInput.value = '';
    showStatus('Done. ');
});

document.getElementById('remove-key').addEventListener('click', async () => {
    await chrome.storage.local.remove('geminiApiKey');
    showStatus('Done. ');
});

showStatus();
