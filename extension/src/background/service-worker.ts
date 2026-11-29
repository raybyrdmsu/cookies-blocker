import {
  BOOTSTRAP_RULES,
  DEFAULT_SETTINGS,
  type AnalyzeRequest,
  type AnalyzeResponse,
  type ExtensionSettings,
  type RulesPack,
} from "@cookies-blocker/shared";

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

async function ensureBootstrapRules(): Promise<void> {
  const { rulesPack } = await chrome.storage.local.get("rulesPack");
  if (!rulesPack) {
    await chrome.storage.local.set({ rulesPack: BOOTSTRAP_RULES });
  }
}

async function syncRules(): Promise<void> {
  const settings = await getSettings();
  const base = settings.workerBaseUrl.replace(/\/$/, "");
  try {
    const existing = (await chrome.storage.local.get("rulesPack")).rulesPack as
      | RulesPack
      | undefined;
    const headers: Record<string, string> = {};
    if (existing?.version) {
      headers["If-None-Match"] = `"${existing.version}"`;
    }
    const res = await fetch(`${base}/rules`, { headers });
    if (res.status === 304) {
      await saveSettings({ lastSyncAt: new Date().toISOString() });
      return;
    }
    if (!res.ok) throw new Error(`rules sync failed: ${res.status}`);
    const pack = (await res.json()) as RulesPack;
    if (!pack?.rules || !Array.isArray(pack.rules)) {
      throw new Error("invalid rules pack");
    }
    await chrome.storage.local.set({ rulesPack: pack });
    await saveSettings({
      lastSyncAt: new Date().toISOString(),
      rulesVersion: pack.version,
    });
  } catch (err) {
    console.warn("[cookies-blocker] rules sync failed", err);
  }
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

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "BLOCKED") {
    void (async () => {
      const settings = await getSettings();
      await saveSettings({ blockedCount: (settings.blockedCount ?? 0) + 1 });
      sendResponse({ ok: true });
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

  if (message?.type === "SYNC_NOW") {
    void (async () => {
      await syncRules();
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (message?.type === "GET_SETTINGS") {
    void (async () => {
      sendResponse({ ok: true, settings: await getSettings() });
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
