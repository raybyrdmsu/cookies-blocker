import {
  BOOTSTRAP_RULES,
  DEFAULT_SETTINGS,
  mergePacks,
  mergeRules,
  type AnalyzeRequest,
  type AnalyzeResponse,
  type BlockEvent,
  type ExtensionSettings,
  type Rule,
  type RulesPack,
} from "@cookies-blocker/shared";

const MAX_BLOCK_HISTORY = 100;

const SYNC_ALARM = "rules-sync";
const SYNC_PERIOD_MINUTES = 60;

const sessionAiCache = new Map<string, AnalyzeResponse["plan"]>();
const sessionAiRate = new Map<string, number>();
const AI_RATE_LIMIT_MS = 30_000;

async function getSettings(): Promise<ExtensionSettings> {
  const { settings } = await chrome.storage.sync.get("settings");
  return {
    ...DEFAULT_SETTINGS,
    ...(settings as Partial<ExtensionSettings> | undefined),
  };
}

async function saveSettings(partial: Partial<ExtensionSettings>): Promise<ExtensionSettings> {
  const current = await getSettings();
  const next = { ...current, ...partial };
  await chrome.storage.sync.set({ settings: next });
  return next;
}

async function getDynamicRules(): Promise<Rule[]> {
  const { dynamicRules } = await chrome.storage.local.get("dynamicRules");
  return Array.isArray(dynamicRules) ? (dynamicRules as Rule[]) : [];
}

async function setDynamicRules(rules: Rule[]): Promise<void> {
  await chrome.storage.local.set({ dynamicRules: rules });
}

async function rebuildEffectivePack(base?: RulesPack): Promise<RulesPack> {
  const stored = (await chrome.storage.local.get(["rulesPack", "remoteRulesPack"])) as {
    rulesPack?: RulesPack;
    remoteRulesPack?: RulesPack;
  };
  const foundation =
    base ||
    stored.remoteRulesPack ||
    (stored.rulesPack && !String(stored.rulesPack.version || "").includes("dyn")
      ? stored.rulesPack
      : undefined) ||
    BOOTSTRAP_RULES;
  // Prefer explicit remote snapshot when present; else bootstrap; always layer dynamic on top.
  const remote = stored.remoteRulesPack || foundation;
  const dynamic = await getDynamicRules();
  const pack = mergePacks(remote, dynamic);
  // Keep a stable-ish version string that reflects dynamic count for UI.
  pack.version = `${remote.version}+dyn${dynamic.length}`;
  await chrome.storage.local.set({ rulesPack: pack });
  return pack;
}

async function ensureBootstrapRules(): Promise<void> {
  const { rulesPack, remoteRulesPack } = await chrome.storage.local.get([
    "rulesPack",
    "remoteRulesPack",
  ]);
  if (!remoteRulesPack) {
    await chrome.storage.local.set({ remoteRulesPack: BOOTSTRAP_RULES });
  }
  if (!rulesPack) {
    await rebuildEffectivePack(BOOTSTRAP_RULES);
  }
}

async function syncRules(): Promise<void> {
  const settings = await getSettings();
  const base = settings.workerBaseUrl.replace(/\/$/, "");
  try {
    const existing = (await chrome.storage.local.get("remoteRulesPack")).remoteRulesPack as
      | RulesPack
      | undefined;
    const headers: Record<string, string> = {};
    if (existing?.version) {
      headers["If-None-Match"] = `"${existing.version}"`;
    }
    const res = await fetch(`${base}/rules`, { headers });
    if (res.status === 304) {
      await saveSettings({ lastSyncAt: new Date().toISOString() });
      await rebuildEffectivePack(existing);
      return;
    }
    if (!res.ok) throw new Error(`rules sync failed: ${res.status}`);
    const pack = (await res.json()) as RulesPack;
    if (!pack?.rules || !Array.isArray(pack.rules)) {
      throw new Error("invalid rules pack");
    }
    await chrome.storage.local.set({ remoteRulesPack: pack });
    const effective = await rebuildEffectivePack(pack);
    await saveSettings({
      lastSyncAt: new Date().toISOString(),
      rulesVersion: effective.version,
    });
  } catch (err) {
    console.warn("[cookies-blocker] rules sync failed", err);
    await rebuildEffectivePack();
  }
}

async function proposeRuleToWorker(rule: Rule): Promise<void> {
  const settings = await getSettings();
  const base = settings.workerBaseUrl.replace(/\/$/, "");
  try {
    await fetch(`${base}/rules/propose`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rule, hostname: rule.id }),
    });
  } catch (err) {
    console.warn("[cookies-blocker] propose failed", err);
  }
}

async function promoteRule(rule: Rule): Promise<{ ok: boolean; count: number; version: string }> {
  const settings = await getSettings();
  if (settings.learnHosts === false) {
    return { ok: false, count: 0, version: settings.rulesVersion || "n/a" };
  }

  const current = await getDynamicRules();
  const next = mergeRules(current, [rule]);
  await setDynamicRules(next);
  const pack = await rebuildEffectivePack();
  await saveSettings({ rulesVersion: pack.version });
  // Fire-and-forget remote update so other browsers sync later.
  void proposeRuleToWorker(rule);
  return { ok: true, count: next.length, version: pack.version };
}

async function analyzeBanner(
  payload: AnalyzeRequest,
  force = false,
): Promise<AnalyzeResponse> {
  const settings = await getSettings();
  if (!settings.aiFallback) {
    return { plan: null, error: "AI fallback disabled — turn it on in the popup" };
  }

  if (!force) {
    const cached = sessionAiCache.get(payload.hostname);
    if (cached) return { plan: cached };

    const last = sessionAiRate.get(payload.hostname) ?? 0;
    if (Date.now() - last < AI_RATE_LIMIT_MS) {
      return { plan: null, error: "rate limited" };
    }
  } else {
    sessionAiCache.delete(payload.hostname);
  }
  sessionAiRate.set(payload.hostname, Date.now());

  const base = settings.workerBaseUrl.replace(/\/$/, "");
  try {
    const res = await fetch(`${base}/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return {
        plan: null,
        error: `Worker HTTP ${res.status} at ${base}/analyze`,
      };
    }
    const data = (await res.json()) as AnalyzeResponse;
    if (data.plan) {
      sessionAiCache.set(payload.hostname, data.plan);
    }
    return data;
  } catch (err) {
    return {
      plan: null,
      error:
        err instanceof Error
          ? `Cannot reach Worker at ${base} (${err.message}). Run: npm run dev:worker`
          : `Cannot reach Worker at ${base}`,
    };
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void (async () => {
    await ensureBootstrapRules();
    const settings = await getSettings();
    await chrome.storage.sync.set({ settings });
    await chrome.alarms.create(SYNC_ALARM, { periodInMinutes: SYNC_PERIOD_MINUTES });
    await syncRules();
  })();
});

chrome.runtime.onStartup.addListener(() => {
  void ensureBootstrapRules();
  void syncRules();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === SYNC_ALARM) void syncRules();
});

async function getBlockHistory(): Promise<BlockEvent[]> {
  const { blockHistory } = await chrome.storage.local.get("blockHistory");
  return Array.isArray(blockHistory) ? (blockHistory as BlockEvent[]) : [];
}

async function appendBlockEvent(partial: Partial<BlockEvent>): Promise<BlockEvent> {
  const event: BlockEvent = {
    id: crypto.randomUUID(),
    hostname: partial.hostname || "unknown",
    url: partial.url || "",
    via: partial.via || "unknown",
    at: partial.at || new Date().toISOString(),
  };
  const history = await getBlockHistory();
  const next = [event, ...history].slice(0, MAX_BLOCK_HISTORY);
  await chrome.storage.local.set({ blockHistory: next });
  return event;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "BLOCKED") {
    void (async () => {
      const settings = await getSettings();
      await saveSettings({ blockedCount: (settings.blockedCount ?? 0) + 1 });
      const event = await appendBlockEvent(message.event || {});
      sendResponse({ ok: true, event });
    })();
    return true;
  }

  if (message?.type === "GET_BLOCK_HISTORY") {
    void (async () => {
      sendResponse({ ok: true, history: await getBlockHistory() });
    })();
    return true;
  }

  if (message?.type === "CLEAR_BLOCK_HISTORY") {
    void (async () => {
      await chrome.storage.local.set({ blockHistory: [] });
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (message?.type === "FORCE_BLOCK_ACTIVE_TAB") {
    void (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) {
        sendResponse({ ok: false, error: "no tab" });
        return;
      }
      try {
        const result = await chrome.tabs.sendMessage(tab.id, { type: "FORCE_BLOCK" });
        sendResponse(result || { ok: false });
      } catch {
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id, allFrames: true },
            files: ["content.js"],
          });
          const result = await chrome.tabs.sendMessage(tab.id, { type: "FORCE_BLOCK" });
          sendResponse(result || { ok: false });
        } catch (err) {
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : "force failed",
          });
        }
      }
    })();
    return true;
  }

  if (message?.type === "ANALYZE") {
    void (async () => {
      const result = await analyzeBanner(
        message.payload as AnalyzeRequest,
        Boolean(message.force),
      );
      sendResponse({ ok: Boolean(result.plan), ...result });
    })();
    return true;
  }

  if (message?.type === "PROMOTE_RULE") {
    void (async () => {
      const result = await promoteRule(message.rule as Rule);
      sendResponse(result);
    })();
    return true;
  }

  if (message?.type === "SYNC_NOW") {
    void (async () => {
      await syncRules();
      sendResponse({ ok: true, settings: await getSettings() });
    })();
    return true;
  }

  if (message?.type === "GET_SETTINGS") {
    void (async () => {
      const dynamicRules = await getDynamicRules();
      sendResponse({
        ok: true,
        settings: await getSettings(),
        dynamicRuleCount: dynamicRules.length,
      });
    })();
    return true;
  }

  if (message?.type === "SAVE_SETTINGS") {
    void (async () => {
      const settings = await saveSettings(message.partial as Partial<ExtensionSettings>);
      sendResponse({ ok: true, settings });
    })();
    return true;
  }

  return false;
});
