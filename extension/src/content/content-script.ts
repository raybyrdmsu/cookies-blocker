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

async function requestAiPlan(force = false): Promise<{ ok: boolean; error?: string }> {
  const host = location.hostname || "local";
  if (!force) {
    const last = aiAttemptedHosts.get(host) ?? 0;
    if (Date.now() - last < AI_HOST_COOLDOWN_MS) {
      return { ok: false, error: "AI cooldown — try Block on this page" };
    }
  }
  aiAttemptedHosts.set(host, Date.now());

  const sanitized = sanitizeBannerSnippet(undefined, { allowBodyFallback: force });
  if (!sanitized) {
    return { ok: false, error: "No banner HTML found to send to AI" };
  }

  try {
    const response = await chrome.runtime.sendMessage({
      type: "ANALYZE",
      payload: {
        hostname: host,
        snippet: sanitized.snippet,
        textExcerpt: sanitized.textExcerpt,
      },
      force,
    });
    if (!response?.ok || !response.plan) {
      return {
        ok: false,
        error: response?.error || "AI returned no plan (is the Worker running?)",
      };
    }
    const applied = await applyPlan(response.plan);
    return applied
      ? { ok: true }
      : { ok: false, error: "AI plan returned but actions did not match the page" };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "AI request failed",
    };
  }
}

async function tryHandle(
  force = false,
): Promise<{ ok: boolean; via?: string; error?: string }> {
  if (running) return { ok: false, error: "already running" };
  if (handled && !force) return { ok: true, via: "cached" };
  running = true;
  let success = false;
  let via = "";
  let error: string | undefined;
  try {
    const { enabled, aiFallback } = await getEnabledFlags();
    if (!enabled) return { ok: false, error: "Extension disabled in popup" };

    const rulesPack = await loadRulesFromStorage();
    const matches = findMatchingRules(rulesPack);

    for (const rule of matches) {
      if (rule.id === "generic-cookie-banner" && !looksLikeConsentUi()) continue;
      const ok = await applyRule(rule);
      if (ok) {
        success = true;
        via = `rule:${rule.id}`;
        break;
      }
    }

    if (!success && (looksLikeConsentUi() || force)) {
      const agg = await runAggressivePass();
      if (agg) {
        success = true;
        via = "aggressive";
      }
    } else if (success) {
      await runAggressivePass();
    }

    // On force, always try AI if enabled — even when detection was weak.
    if (!success && aiFallback && (looksLikeConsentUi() || force)) {
      const ai = await requestAiPlan(force);
      if (ai.ok) {
        success = true;
        via = "ai";
        await runAggressivePass();
      } else {
        error = ai.error;
      }
    } else if (!success && !aiFallback && force) {
      error = "Turn on AI fallback in the popup, and run the Worker";
    }

    if (success) {
      handled = true;
      await bumpBlockedCount();
    }
    return { ok: success, via, error };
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
      void tryHandle(true).then((result) => sendResponse(result));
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
