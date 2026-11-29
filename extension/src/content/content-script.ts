import { BOOTSTRAP_RULES, type RulesPack } from "@cookies-blocker/shared";
import {
  applyPlan,
  applyRule,
  findMatchingRules,
  looksLikeConsentUi,
  sanitizeBannerSnippet,
} from "./engine";

const AI_HOST_COOLDOWN_MS = 60_000;
const aiAttemptedHosts = new Map<string, number>();
let running = false;
let handled = false;
let rulesPack: RulesPack = BOOTSTRAP_RULES;

async function loadRulesFromStorage(): Promise<RulesPack> {
  try {
    const stored = await chrome.storage.local.get(["rulesPack"]);
    if (stored.rulesPack && typeof stored.rulesPack === "object") {
      return stored.rulesPack as RulesPack;
    }
  } catch {
    // storage may be unavailable in tests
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
    const ok = await applyPlan(response.plan);
    return ok;
  } catch {
    return false;
  }
}

async function tryHandle(): Promise<void> {
  if (running || handled) return;
  running = true;
  try {
    const { enabled, aiFallback } = await getEnabledFlags();
    if (!enabled) return;

    rulesPack = await loadRulesFromStorage();
    const matches = findMatchingRules(rulesPack);

    for (const rule of matches) {
      // Skip ultra-generic until we know there is consent UI.
      if (rule.id === "generic-cookie-banner" && !looksLikeConsentUi()) continue;
      const ok = await applyRule(rule);
      if (ok) {
        handled = true;
        await bumpBlockedCount();
        return;
      }
    }

    if (aiFallback && looksLikeConsentUi()) {
      const ok = await requestAiPlan();
      if (ok) {
        handled = true;
        await bumpBlockedCount();
      }
    }
  } finally {
    running = false;
  }
}

function startObserver(): void {
  const observer = new MutationObserver(() => {
    if (handled) return;
    void tryHandle();
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
  });

  void tryHandle();
  // Late-loading CMPs
  window.setTimeout(() => void tryHandle(), 1000);
  window.setTimeout(() => void tryHandle(), 3000);
  window.setTimeout(() => void tryHandle(), 8000);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startObserver, { once: true });
} else {
  startObserver();
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.rulesPack) {
    handled = false;
    void tryHandle();
  }
  if (area === "sync" && changes.settings) {
    handled = false;
    void tryHandle();
  }
});
