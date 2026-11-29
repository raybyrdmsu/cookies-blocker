import {
  BOOTSTRAP_RULES,
  type ActionPlan,
  type RulesPack,
} from "@cookies-blocker/shared";
import {
  applyPlan,
  applyRule,
  buildDynamicRule,
  detectConsentOverlay,
  findMatchingRules,
  looksLikeConsentUi,
  runAggressivePass,
  sanitizeBannerSnippet,
} from "./engine";

const AI_HOST_COOLDOWN_MS = 45_000;
const FORCE_EVENT = "cookie-consent-blocker:force";
const aiAttemptedHosts = new Map<string, number>();
let running = false;
let handled = false;

declare global {
  interface Window {
    __cookieConsentBlockerInjected?: boolean;
  }
}

type HostPlanMap = Record<string, ActionPlan>;

async function loadRulesFromStorage(): Promise<RulesPack> {
  try {
    const stored = await chrome.storage.local.get(["rulesPack"]);
    if (stored.rulesPack && typeof stored.rulesPack === "object") {
      return stored.rulesPack as RulesPack;
    }
  } catch {
    // ignore
  }
  return BOOTSTRAP_RULES;
}

async function getFlags(): Promise<{
  enabled: boolean;
  aiFallback: boolean;
  learnHosts: boolean;
}> {
  try {
    const { settings } = await chrome.storage.sync.get("settings");
    if (settings && typeof settings === "object") {
      const s = settings as {
        enabled?: boolean;
        aiFallback?: boolean;
        learnHosts?: boolean;
      };
      return {
        enabled: s.enabled !== false,
        aiFallback: Boolean(s.aiFallback),
        learnHosts: s.learnHosts !== false,
      };
    }
  } catch {
    // ignore
  }
  return { enabled: true, aiFallback: false, learnHosts: true };
}

async function loadHostPlan(hostname: string): Promise<ActionPlan | null> {
  try {
    const { hostPlans } = await chrome.storage.local.get("hostPlans");
    const map = (hostPlans || {}) as HostPlanMap;
    return map[hostname] ?? null;
  } catch {
    return null;
  }
}

async function saveHostPlan(hostname: string, plan: ActionPlan): Promise<void> {
  try {
    const { hostPlans } = await chrome.storage.local.get("hostPlans");
    const map = { ...((hostPlans || {}) as HostPlanMap), [hostname]: plan };
    await chrome.storage.local.set({ hostPlans: map });
  } catch {
    // ignore
  }
}

function eventHostname(): string {
  if (location.protocol === "chrome-extension:") return "test-banner";
  return location.hostname || "unknown";
}

async function recordBlock(via: string): Promise<void> {
  try {
    await chrome.runtime.sendMessage({
      type: "BLOCKED",
      event: {
        hostname: eventHostname(),
        url: location.href,
        via: via || "unknown",
        at: new Date().toISOString(),
      },
    });
  } catch {
    // ignore
  }
}

async function promoteLearnedRule(
  via: string,
  plan: ActionPlan | null | undefined,
  learnHosts: boolean,
): Promise<void> {
  if (!learnHosts) return;
  // Don't re-promote curated CMP rule hits — only dynamic/AI/learned discoveries.
  if (via.startsWith("rule:") && !via.includes("dyn-") && !via.includes("generic")) return;
  if (via === "learned-host") return;

  const overlay = detectConsentOverlay();
  const rule = buildDynamicRule({
    hostname: location.hostname || "local",
    via,
    plan,
    overlay,
  });
  if (!rule) return;
  try {
    await chrome.runtime.sendMessage({ type: "PROMOTE_RULE", rule });
  } catch {
    // ignore
  }
}

async function requestAiPlan(
  force = false,
): Promise<{ ok: boolean; plan?: ActionPlan; error?: string }> {
  const host = location.hostname || "local";
  if (!force) {
    const last = aiAttemptedHosts.get(host) ?? 0;
    if (Date.now() - last < AI_HOST_COOLDOWN_MS) {
      return { ok: false, error: "AI cooldown — use Block on this page" };
    }
  }
  aiAttemptedHosts.set(host, Date.now());

  const overlay = detectConsentOverlay();
  const sanitized = sanitizeBannerSnippet(overlay?.root ?? null, {
    allowBodyFallback: force || Boolean(overlay),
  });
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
    const applied = await applyPlan(response.plan as ActionPlan);
    return applied
      ? { ok: true, plan: response.plan as ActionPlan }
      : { ok: false, error: "AI plan returned but actions did not match the page" };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "AI request failed",
    };
  }
}

/**
 * Pipeline for catching slip-throughs:
 * 1) curated rules
 * 2) learned per-host plan
 * 3) structural overlay detect + label reject
 * 4) AI (if enabled) when overlay score is high or forced
 */
async function tryHandle(
  force = false,
): Promise<{ ok: boolean; via?: string; error?: string; score?: number }> {
  if (running) return { ok: false, error: "already running" };
  if (handled && !force) return { ok: true, via: "cached" };
  running = true;
  let success = false;
  let via = "";
  let error: string | undefined;
  let score: number | undefined;
  try {
    const { enabled, aiFallback, learnHosts } = await getFlags();
    if (!enabled) return { ok: false, error: "Extension disabled in popup" };

    const host = location.hostname || "local";
    const overlay = detectConsentOverlay();
    score = overlay?.score;
    const suspicious = Boolean(overlay) || looksLikeConsentUi() || force;

    // 1) Curated CMP rules
    const rulesPack = await loadRulesFromStorage();
    for (const rule of findMatchingRules(rulesPack)) {
      if (rule.id === "generic-cookie-banner" && !suspicious) continue;
      if (await applyRule(rule)) {
        success = true;
        via = `rule:${rule.id}`;
        break;
      }
    }

    // 2) Learned plan from a previous AI/aggressive win on this host
    if (!success && learnHosts) {
      const learned = await loadHostPlan(host);
      if (learned?.actions?.length) {
        if (await applyPlan(learned)) {
          success = true;
          via = "learned-host";
        }
      }
    }

    let learnedPlan: ActionPlan | null = null;

    // 3) Structural + label-based dynamic catch (local, no network)
    if ((!success && suspicious) || success) {
      const agg = await runAggressivePass();
      if (!success && agg) {
        success = true;
        via = `dynamic:${overlay?.reasons?.slice(0, 3).join("+") || "heuristic"}`;
        learnedPlan = {
          cmp: "dynamic",
          confidence: Math.min(1, (overlay?.score ?? 40) / 100),
          actions: [
            {
              type: "click",
              selector: "button, a[role='button'], [role='button']",
              textIncludes: "reject",
              textExcludes: ["accept"],
            },
          ],
          cleanup: [
            {
              type: "hide",
              selector:
                "[role='dialog'], [aria-modal='true'], [class*='cookie' i], [id*='cookie' i]",
            },
          ],
        };
        if (learnHosts) await saveHostPlan(host, learnedPlan);
      }
    }

    // 4) AI only when still failing and (forced OR high-confidence unknown overlay)
    const shouldAskAi =
      !success &&
      aiFallback &&
      (force || (overlay && overlay.score >= 45) || looksLikeConsentUi());

    if (shouldAskAi) {
      const ai = await requestAiPlan(force);
      if (ai.ok && ai.plan) {
        success = true;
        via = "ai";
        learnedPlan = ai.plan;
        await runAggressivePass();
        if (learnHosts) await saveHostPlan(host, ai.plan);
      } else {
        error = ai.error;
      }
    } else if (!success && !aiFallback && force) {
      error = "Turn on AI fallback + run Worker for unknown banners";
    } else if (!success && !suspicious && force) {
      error = "No consent-like overlay scored on this page";
    }

    if (success) {
      handled = true;
      await recordBlock(via);
      await promoteLearnedRule(via, learnedPlan, learnHosts);
      // Update in-page test status if present
      const statusEl = document.getElementById("status");
      if (statusEl && location.protocol === "chrome-extension:") {
        statusEl.textContent = `Blocked via ${via}.`;
      }
    }
    return { ok: success, via, error, score };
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
  for (const ms of [400, 1200, 2500, 5000, 9000, 15000]) {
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
    if (
      (area === "local" && (changes.rulesPack || changes.hostPlans)) ||
      (area === "sync" && changes.settings)
    ) {
      handled = false;
      void tryHandle(true);
    }
  });
}
