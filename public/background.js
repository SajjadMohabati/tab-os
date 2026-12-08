// TabOS - Manifest V3 Background Service Worker
// Discovers & downloads the highest-resolution icon available for any URL (CORS-free)

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "FETCH_HD_ICON" && message?.url) {
    discoverBestIconDataUrl(message.url)
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true; // keep channel open for async response
  }

  if (message?.type === "ASK_AI_PROMPT" && message?.targetUrl && message?.prompt) {
    handleAskAiPrompt({
      engineId: String(message.engineId || ""),
      targetUrl: String(message.targetUrl),
      prompt: String(message.prompt),
      newTab: Boolean(message.newTab),
      workspaceGroupId:
        typeof message.workspaceGroupId === "number"
          ? message.workspaceGroupId
          : null,
      senderTabId: sender?.tab?.id,
    })
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (message?.type === "OPEN_IN_SIDE_PANEL" && message?.url) {
    handleOpenInSidePanel({
      url: String(message.url),
      title: String(message.title || ""),
      windowId: sender?.tab?.windowId,
    })
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (message?.type === "FETCH_SEARCH_SUGGESTIONS" && typeof message?.query === "string") {
    fetchGoogleSuggestions(message.query, message.lang === "fa" ? "fa" : "en")
      .then((suggestions) => sendResponse({ ok: true, suggestions }))
      .catch(() => sendResponse({ ok: false, suggestions: [] }));
    return true;
  }

  return false;
});

async function fetchGoogleSuggestions(query, lang) {
  const q = String(query || "").trim();
  if (!q) return [];
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2500);
  try {
    const url = `https://suggestqueries.google.com/complete/search?client=firefox&hl=${encodeURIComponent(lang)}&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) return [];
    const data = await res.json();
    if (Array.isArray(data) && Array.isArray(data[1])) {
      return data[1]
        .filter((s) => typeof s === "string" && s.trim().length > 0)
        .slice(0, 6);
    }
    return [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function handleOpenInSidePanel({ url, title, windowId }) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Unsupported protocol");
  }
  await chrome.storage.local.set({
    tabos_sidepanel_url: url,
    tabos_sidepanel_title: title || parsed.hostname,
  });
  if (chrome.sidePanel?.open && typeof windowId === "number") {
    await chrome.sidePanel.open({ windowId });
  }
}

/**
 * Opens an AI web app (Gemini, ChatGPT, Claude, Grok, DeepSeek, Copilot)
 * and automatically types + submits the user's prompt as soon as the editor mounts.
 */
async function handleAskAiPrompt({
  engineId,
  targetUrl,
  prompt,
  newTab,
  workspaceGroupId,
  senderTabId,
}) {
  const parsed = new URL(targetUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Unsupported protocol");
  }

  const openNew = newTab || typeof workspaceGroupId === "number";
  let tabId;
  if (!openNew && typeof senderTabId === "number") {
    const updated = await chrome.tabs.update(senderTabId, { url: targetUrl });
    tabId = updated?.id ?? senderTabId;
  } else {
    const created = await chrome.tabs.create({ url: targetUrl, active: true });
    tabId = created?.id;
    if (
      typeof tabId === "number" &&
      typeof workspaceGroupId === "number" &&
      workspaceGroupId >= 0 &&
      chrome.tabs?.group
    ) {
      try {
        await chrome.tabs.group({ tabIds: [tabId], groupId: workspaceGroupId });
      } catch {
        // ignore if group no longer exists
      }
    }
  }
  if (typeof tabId !== "number") return;

  let done = false;
  const cleanup = () => {
    if (done) return;
    done = true;
    chrome.tabs.onUpdated.removeListener(onUpdated);
    clearTimeout(safetyTimer);
  };

  const safetyTimer = setTimeout(cleanup, 25000);

  const onUpdated = (updatedId, changeInfo, tab) => {
    if (updatedId !== tabId || changeInfo.status !== "complete") return;
    if (!tab?.url || !tab.url.startsWith("http")) return;
    cleanup();

    chrome.scripting
      .executeScript({
        target: { tabId },
        func: injectAndSubmitAiPrompt,
        args: [engineId, prompt],
      })
      .catch(() => {});
  };

  chrome.tabs.onUpdated.addListener(onUpdated);
}

/**
 * Injected directly into the target AI tab via chrome.scripting.executeScript.
 * Must be 100% self-contained (no outer closures).
 */
function injectAndSubmitAiPrompt(engineId, promptText) {
  const PROFILES = {
    ai_gemini: {
      editors: [
        'div.ql-editor[contenteditable="true"]',
        'rich-textarea div[contenteditable="true"]',
        'div[contenteditable="true"][aria-label*="prompt" i]',
        'div[contenteditable="true"][role="textbox"]',
        'div[contenteditable="true"]',
      ],
      sends: [
        'button.send-button',
        'button[aria-label*="Send message" i]',
        'button[aria-label*="Send" i]',
        'button[aria-label*="ارسال"]',
        'button[mattooltip*="Send" i]',
      ],
    },
    ai_chatgpt: {
      editors: [
        '#prompt-textarea',
        'div.ProseMirror[contenteditable="true"]',
        'textarea[name="prompt-textarea"]',
        'div[contenteditable="true"]',
      ],
      sends: [
        'button[data-testid="send-button"]',
        'button[aria-label*="Send prompt" i]',
        'button[aria-label*="Send" i]',
      ],
    },
    ai_claude: {
      editors: [
        'div.ProseMirror[contenteditable="true"]',
        'fieldset div[contenteditable="true"]',
        'div[contenteditable="true"][role="textbox"]',
        'div[contenteditable="true"]',
      ],
      sends: [
        'button[aria-label*="Send Message" i]',
        'button[aria-label*="Send message" i]',
        'button[aria-label*="Send" i]',
      ],
    },
    ai_deepseek: {
      editors: [
        'textarea#chat-input',
        'textarea[placeholder*="DeepSeek" i]',
        'textarea',
      ],
      sends: [
        'div[role="button"][aria-disabled="false"]:has(svg)',
        'button[type="submit"]',
        'button[aria-label*="Send" i]',
      ],
    },
    ai_grok: {
      editors: [
        'textarea',
        'div.ProseMirror[contenteditable="true"]',
        'div[contenteditable="true"]',
      ],
      sends: [
        'button[aria-label*="Submit" i]',
        'button[aria-label*="Send" i]',
        'button[type="submit"]',
      ],
    },
    ai_copilot: {
      editors: [
        'textarea#userInput',
        'textarea[placeholder*="Message" i]',
        'textarea',
        'div[contenteditable="true"]',
      ],
      sends: [
        'button[aria-label*="Submit" i]',
        'button[aria-label*="Send" i]',
        'button[type="submit"]',
      ],
    },
  };

  const profile = PROFILES[engineId] || {
    editors: ['textarea', 'div[contenteditable="true"]'],
    sends: ['button[type="submit"]', 'button[aria-label*="Send" i]'],
  };

  const isVisible = (el) => {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 10 && rect.height > 10;
  };

  const findEditor = () => {
    for (const sel of profile.editors) {
      const candidates = document.querySelectorAll(sel);
      for (const el of candidates) {
        if (isVisible(el)) return el;
      }
    }
    return null;
  };

  const findEnabledSend = () => {
    for (const sel of profile.sends) {
      try {
        const candidates = document.querySelectorAll(sel);
        for (const btn of candidates) {
          if (!isVisible(btn)) continue;
          const disabled =
            btn.disabled ||
            btn.getAttribute("aria-disabled") === "true" ||
            btn.classList.contains("disabled");
          if (!disabled) return btn;
        }
      } catch {
        // ignore unsupported :has() selector on older engines
      }
    }
    return null;
  };

  const fillEditor = (el, text) => {
    el.focus();
    if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") {
      const proto =
        el.tagName === "TEXTAREA"
          ? window.HTMLTextAreaElement.prototype
          : window.HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
      if (setter) {
        setter.call(el, text);
      } else {
        el.value = text;
      }
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return;
    }

    // ContentEditable (Gemini Quill, ChatGPT/Claude ProseMirror)
    try {
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(el);
      sel?.removeAllRanges();
      sel?.addRange(range);
      const ok = document.execCommand("insertText", false, text);
      if (!ok || !el.textContent?.includes(text.slice(0, 12))) {
        el.textContent = text;
      }
    } catch {
      el.textContent = text;
    }
    el.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        cancelable: true,
        inputType: "insertText",
        data: text,
      })
    );
  };

  const triggerEnterFallback = (el) => {
    el.focus();
    const evInit = {
      key: "Enter",
      code: "Enter",
      keyCode: 13,
      which: 13,
      bubbles: true,
      cancelable: true,
    };
    el.dispatchEvent(new KeyboardEvent("keydown", evInit));
    el.dispatchEvent(new KeyboardEvent("keypress", evInit));
    el.dispatchEvent(new KeyboardEvent("keyup", evInit));
  };

  const deadline = Date.now() + 15000;
  let injected = false;

  const pollForEditor = () => {
    if (injected || Date.now() > deadline) return;
    const editor = findEditor();
    if (!editor) {
      setTimeout(pollForEditor, 250);
      return;
    }

    injected = true;
    // Slight settle delay for SPA hydration (especially Gemini Angular & Claude React)
    setTimeout(() => {
      fillEditor(editor, promptText);

      // Poll up to 2.5s for the Send button to become active, then click it!
      let attempts = 0;
      const trySubmit = () => {
        attempts += 1;
        const btn = findEnabledSend();
        if (btn) {
          btn.click();
          return;
        }
        if (attempts < 14) {
          setTimeout(trySubmit, 180);
        } else {
          triggerEnterFallback(editor);
        }
      };
      setTimeout(trySubmit, 280);
    }, 350);
  };

  pollForEditor();
}

function parseSizeValue(sizesAttr) {
  if (!sizesAttr) return 0;
  if (sizesAttr.toLowerCase() === "any") return 512;
  const parts = sizesAttr.split(/\s+/);
  let maxDim = 0;
  for (const part of parts) {
    const m = part.match(/(\d+)[x×](\d+)/i);
    if (m) {
      maxDim = Math.max(maxDim, parseInt(m[1], 10), parseInt(m[2], 10));
    }
  }
  return maxDim;
}

const ALLOWED_IMAGE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/x-icon",
  "image/vnd.microsoft.icon",
  "image/svg+xml",
  "image/avif",
]);

async function fetchAsDataUrl(targetUrl, timeoutMs = 4500) {
  const parsed = new URL(targetUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      credentials: "omit",
      cache: "force-cache",
    });
    if (!res.ok) return null;
    const rawType = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (
      !ALLOWED_IMAGE_MIMES.has(rawType) &&
      !targetUrl.toLowerCase().endsWith(".ico") &&
      !targetUrl.toLowerCase().endsWith(".png")
    ) {
      return null;
    }
    const blob = await res.blob();
    if (!blob || blob.size < 64 || blob.size > 1_500_000) return null;
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const mime = ALLOWED_IMAGE_MIMES.has(rawType) ? rawType : "image/png";
    return {
      dataUrl: `data:${mime};base64,${btoa(binary)}`,
      byteSize: blob.size,
      isSvg: mime === "image/svg+xml",
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function discoverBestIconDataUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { dataUrl: null, pageTitle: "" };
  }
  const origin = parsed.origin;
  const hostname = parsed.hostname;
  const candidates = [];
  let pageTitle = "";

  // 1. Try parsing the page HTML head for SVG, apple-touch-icon, or high-res PNG icons
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3800);
    const res = await fetch(origin, {
      signal: controller.signal,
      credentials: "omit",
    });
    clearTimeout(timer);
    if (res.ok) {
      const html = (await res.text()).slice(0, 120000);
      const titleMatch = html.match(/<title[^>]*>([^<]{1,180})<\/title>/i);
      if (titleMatch) {
        pageTitle = titleMatch[1].trim();
      }
      const linkRegex = /<link\b[^>]*>/gi;
      let match;
      while ((match = linkRegex.exec(html)) !== null) {
        const tag = match[0];
        const relMatch = tag.match(/\brel\s*=\s*["']([^"']+)["']/i);
        const hrefMatch = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i);
        if (!relMatch || !hrefMatch) continue;
        const rel = relMatch[1].toLowerCase();
        if (!rel.includes("icon")) continue;

        const sizesMatch = tag.match(/\bsizes\s*=\s*["']([^"']+)["']/i);
        const typeMatch = tag.match(/\btype\s*=\s*["']([^"']+)["']/i);
        const href = hrefMatch[1];
        try {
          const resolved = new URL(href, origin).href;
          let priority = parseSizeValue(sizesMatch ? sizesMatch[1] : "");
          if (
            (typeMatch && typeMatch[1].includes("svg")) ||
            resolved.toLowerCase().endsWith(".svg")
          ) {
            priority = 1000;
          } else if (rel.includes("apple-touch-icon") && priority === 0) {
            priority = 180;
          } else if (priority === 0) {
            priority = 64;
          }
          candidates.push({ url: resolved, priority });
        } catch {
          // ignore malformed href
        }
      }
    }
  } catch {
    // fallback to standard high-res paths & icon providers
  }

  // 2. Standard high-resolution conventions & HD aggregators
  candidates.push(
    { url: `${origin}/apple-touch-icon.png`, priority: 175 },
    { url: `https://icon.horse/icon/${hostname}`, priority: 160 },
    {
      url: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=256`,
      priority: 150,
    },
    { url: `https://icons.duckduckgo.com/ip3/${hostname}.ico`, priority: 90 },
    { url: `${origin}/favicon.ico`, priority: 50 }
  );

  candidates.sort((a, b) => b.priority - a.priority);

  // Deduplicate URLs
  const seen = new Set();
  const unique = candidates.filter((c) => {
    if (seen.has(c.url)) return false;
    seen.add(c.url);
    return true;
  });

  // Try top candidates in small batches and pick best crisp result
  for (const candidate of unique.slice(0, 6)) {
    const fetched = await fetchAsDataUrl(candidate.url);
    if (fetched && (fetched.isSvg || fetched.byteSize > 450)) {
      return {
        dataUrl: fetched.dataUrl,
        sourceUrl: candidate.url,
        pageTitle,
      };
    }
  }

  return { dataUrl: null, pageTitle };
}
