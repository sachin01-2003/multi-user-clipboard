// This script runs in the MAIN world context of the webpage.
// It intercepts programmatic writes to the clipboard (like copy buttons) and event hijacks.

(function() {
  console.log('[Multi-User Clipboard Inject] Injecting page-level interceptors.');

  const notifyExtension = (text) => {
    if (!text) return;
    try {
      window.postMessage({
        source: 'clipboard-sync-extension',
        action: 'clipboard_captured_write',
        text: text
      }, '*');
    } catch (e) {
      console.error('[Multi-User Clipboard Inject] Failed to postMessage:', e);
    }
  };

  // Helper to safely wrap functions
  const wrapFunction = (obj, prop, wrapper) => {
    if (obj && obj[prop]) {
      try {
        const original = obj[prop];
        obj[prop] = wrapper(original);
        console.log(`[Multi-User Clipboard Inject] Successfully wrapped ${prop}`);
      } catch (e) {
        console.error(`[Multi-User Clipboard Inject] Failed to wrap ${prop}:`, e);
      }
    }
  };

  // 1. Intercept Clipboard API: writeText
  const writeTextWrapper = (original) => {
    return function(text) {
      notifyExtension(text);
      return original.apply(this, arguments);
    };
  };

  if (window.Clipboard && Clipboard.prototype) {
    wrapFunction(Clipboard.prototype, 'writeText', writeTextWrapper);
  }
  if (navigator.clipboard) {
    wrapFunction(navigator.clipboard, 'writeText', writeTextWrapper);
  }

  // 2. Intercept Clipboard API: write (for ClipboardItem objects)
  const writeWrapper = (original) => {
    return function(data) {
      try {
        if (data && data.length > 0) {
          for (const item of data) {
            if (item.types.includes('text/plain')) {
              item.getType('text/plain')
                .then(blob => blob.text())
                .then(text => {
                  notifyExtension(text);
                })
                .catch(e => {
                  console.error('[Multi-User Clipboard Inject] Error reading ClipboardItem blob text:', e);
                });
            }
          }
        }
      } catch (err) {
        console.error('[Multi-User Clipboard Inject] Error parsing Clipboard.write call:', err);
      }
      return original.apply(this, arguments);
    };
  };

  if (window.Clipboard && Clipboard.prototype) {
    wrapFunction(Clipboard.prototype, 'write', writeWrapper);
  }
  if (navigator.clipboard) {
    wrapFunction(navigator.clipboard, 'write', writeWrapper);
  }

  // 3. Intercept DataTransfer.prototype.setData (for custom copy event handlers)
  wrapFunction(DataTransfer.prototype, 'setData', (original) => {
    return function(format, data) {
      if (format === 'text/plain' || format === 'text') {
        notifyExtension(data);
      }
      return original.apply(this, arguments);
    };
  });

  // 4. Intercept document.execCommand('copy') (for legacy copy button libraries)
  wrapFunction(document, 'execCommand', (original) => {
    return function(commandId, showUI, value) {
      if (commandId && commandId.toLowerCase() === 'copy') {
        try {
          let text = '';
          const selection = window.getSelection();
          if (selection && selection.rangeCount > 0) {
            text = selection.toString();
          }
          if (!text) {
            const activeEl = document.activeElement;
            if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) {
              const start = activeEl.selectionStart;
              const end = activeEl.selectionEnd;
              if (start !== undefined && end !== undefined && start !== end) {
                text = activeEl.value.substring(start, end);
              }
            }
          }
          notifyExtension(text);
        } catch (e) {
          console.error('[Multi-User Clipboard Inject] Error in execCommand copy interceptor:', e);
        }
      }
      return original.apply(this, arguments);
    };
  });
})();
