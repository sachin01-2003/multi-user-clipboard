// Multi-User Clipboard Extension Content Script

console.log('[Multi-User Clipboard Extension] Content script injected successfully into page: ' + window.location.href);

// Automatically detect if we are on the Multi-User Clipboard web application and update API/App URL in extension settings.
try {
  const currentUrl = new URL(window.location.href);
  if (currentUrl.port === '3000' || currentUrl.hostname.includes('clipboard') || currentUrl.pathname.startsWith('/dashboard') || currentUrl.pathname.startsWith('/register')) {
    const derivedApiHost = `${currentUrl.protocol}//${currentUrl.hostname}:8000`;
    console.log(`[Multi-User Clipboard Extension] Detected web app. Updating extension storage with API URL: ${derivedApiHost} and App URL: ${currentUrl.origin}`);
    chrome.runtime.sendMessage({
      action: 'update_api_url',
      apiUrl: derivedApiHost,
      appUrl: currentUrl.origin
    });
  }
} catch (e) {
  // Ignore URL parsing errors
}

let lastCapturedFromPage = null;
let lastCapturedTime = 0;

// Listen to custom main world postMessage events (fires on any programmatic clipboard write)
window.addEventListener('message', (event) => {
  if (event.source === window && event.data && event.data.source === 'clipboard-sync-extension' && event.data.action === 'clipboard_captured_write') {
    const text = event.data.text;
    if (!text || !text.trim()) return;

    const trimmedText = text.trim();
    const now = Date.now();
    
    // Prevent duplicate syncs if we just synced this exact text within 500ms
    if (trimmedText === lastCapturedFromPage && (now - lastCapturedTime) < 500) {
      console.log('[Clipboard] Programmatic copy duplicate skipped.');
      return;
    }

    lastCapturedFromPage = trimmedText;
    lastCapturedTime = now;

    console.log('[ChatGPT Clipboard] Intercepted programmatic copy event');
    console.log(`[ChatGPT Clipboard] Text content: ${lastCapturedFromPage}`);
    sendSyncMessage(lastCapturedFromPage);
  }
});

// Listen to browser copy events occurring within web pages (fires synchronously on Ctrl+C)
document.addEventListener('copy', (event) => {
  console.log('[Clipboard] Copy event detected');

  // Check if we just captured it via the custom main world interceptor (within 500ms)
  if (lastCapturedFromPage && (Date.now() - lastCapturedTime) < 500) {
    console.log('[Clipboard] Standard copy skipped because custom event was intercepted.');
    return;
  }

  // Extract text selection synchronously from page content
  let copiedText = window.getSelection().toString();

  // Fallback: If no standard selection, check if selection is inside an input or textarea field
  if (!copiedText) {
    const activeEl = document.activeElement;
    if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) {
      try {
        const start = activeEl.selectionStart;
        const end = activeEl.selectionEnd;
        if (start !== undefined && end !== undefined && start !== end) {
          copiedText = activeEl.value.substring(start, end);
        }
      } catch (err) {
        // Ignore fallback errors
      }
    }
  }

  // Skip empty or whitespace-only copies
  if (!copiedText || !copiedText.trim()) {
    console.log('[Clipboard] Empty selection ignored.');
    return;
  }

  const finalContent = copiedText.trim();
  
  // Update state to prevent duplicate handling
  lastCapturedFromPage = finalContent;
  lastCapturedTime = Date.now();
  
  console.log(`[Clipboard] Captured text: ${finalContent}`);
  console.log('[ChatGPT Clipboard] Capture method: Ctrl+C');
  sendSyncMessage(finalContent);
});

function sendSyncMessage(content) {
  console.log('[Clipboard] Sending message to service worker');
  chrome.runtime.sendMessage({
    action: 'captured_copy',
    content: content
  });
}
