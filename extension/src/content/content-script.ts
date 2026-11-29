import { BOOTSTRAP_RULES, type RulesPack } from "@cookies-blocker/shared";
import {
  applyPlan,
  applyRule,
  findMatchingRules,
  looksLikeConsentUi,
  runAggressivePass,
  sanitizeBannerSnippet,
} from "./engine";

const AI_HOST_COOLDOWN_MS = 60_000;
const FORCE_EVENT = "cookie-consent-blocker:force";
const aiAttemptedHosts = new Map<string, number>();
let running = false;
let handled = false;

declare global {
  interface Window {
    __cookieConsentBlockerInjected?: boolean;
  }
}

async function loadRulesFromStorage(): Promise<RulesPack> {
  try {
    const stored = await chrome.storage.local.get(["rulesPack"]);
    if (stored.rulesPack && typeof stored.rulesPack === "object") {
      return stored.rulesPack as RulesPack;
    }
  } catch {
    // storage may be unavailable
  }
  return BOOTSTRAP_RULES;
}

async function getEnabledFlags(): Promise<{ enabled: boolean; aiFallback: boolean }> {
  try {
    const { settings } = await chrome.storage.sync.get("settings");
    if (settings && typeof settings === "object") {
      const s = settings as { enabled?: boolean; aiFallback?: boolean };
      return {
        enabled: s.enabled !== false,
        aiFallback: Boolean(s.aiFallback),
      };
    }
  } catch {
    // ignore
  }
  return { enabled: true, aiFallback: false };
}

async function bumpBlockedCount(): Promise<void> {
  try {
    await chrome.runtime.sendMessage({ type: "BLOCKED" });
  } catch {
    // extension context may be invalidated
  }
}

async function requestAiPlan(): Promise<boolean> {
  const host = location.hostname;
  const last = aiAttemptedHosts.get(host) ?? 0;
  if (Date.now() - last < AI_HOST_COOLDOWN_MS) return false;
  aiAttemptedHosts.set(host, Date.now());

  const sanitized = sanitizeBannerSnippet();
  if (!sanitized) return false;

  try {
    const response = await chrome.runtime.sendMessage({
      type: "ANALYZE",
      payload: {
        hostname: host,
        snippet: sanitized.snippet,
        textExcerpt: sanitized.textExcerpt,
      },
    });
    if (!response?.ok || !response.plan) return false;
    return applyPlan(response.plan);
  } catch {
    return false;
  }
}

async function tryHandle(force = false): Promise<boolean> {
  if (running) return false;
  if (handled && !force) return true;
  running = true;
  let success = false;
  try {
    const { enabled, aiFallback } = await getEnabledFlags();
    if (!enabled) return false;

    const rulesPack = await loadRulesFromStorage();
    const matches = findMatchingRules(rulesPack);

    for (const rule of matches) {
      if (rule.id === "generic-cookie-banner" && !looksLikeConsentUi()) continue;
      const ok = await applyRule(rule);
      if (ok) {
        success = true;
        break;
      }
    }

    if (!success && looksLikeConsentUi()) {
      success = await runAggressivePass();
    } else if (success) {
      await runAggressivePass();
    }

    if (!success && aiFallback && looksLikeConsentUi()) {
      success = await requestAiPlan();
      if (success) await runAggressivePass();
    }

    if (success) {
      handled = true;
      await bumpBlockedCount();
    }
    return success;
  } finally {
    running = false;
  }
}

function startObserver(): void {
  let debounce: number | undefined;
  const schedule = () => {
    if (handled) return;
    window.clearTimeout(debounce);
    debounce = window.setTimeout(() => void tryHandle(false), 200);
  };

  const observer = new MutationObserver(schedule);
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
  });

  void tryHandle(false);
  for (const ms of [500, 1500, 3000, 6000, 10000, 15000]) {
    window.setTimeout(() => void tryHandle(false), ms);
  }
}

if (window.__cookieConsentBlockerInjected) {
  window.dispatchEvent(new CustomEvent(FORCE_EVENT));
} else {
  window.__cookieConsentBlockerInjected = true;

  window.addEventListener(FORCE_EVENT, () => {
    handled = false;
    void tryHandle(true);
  });

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "FORCE_BLOCK") {
      handled = false;
      void tryHandle(true).then((ok) => sendResponse({ ok }));
      return true;
    }
    return false;
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startObserver, { once: true });
  } else {
    startObserver();
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if ((area === "local" && changes.rulesPack) || (area === "sync" && changes.settings)) {
      handled = false;
      void tryHandle(true);
    }
  });
}
