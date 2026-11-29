const BOOTSTRAP_RULES = {
  version: "0.1.0",
  updatedAt: "2026-11-29T00:00:00.000Z",
  rules: [
    {
      id: "onetrust",
      cmp: "onetrust",
      description: "OneTrust / CookiePro banner",
      priority: 100,
      match: {
        selectors: [
          "#onetrust-banner-sdk",
          "#onetrust-consent-sdk",
          ".onetrust-pc-dark-filter",
          "#ot-sdk-btn"
        ],
        scriptSrcIncludes: ["cdn.cookielaw.org", "onetrust.com", "cookiepro.com"]
      },
      actions: [
        {
          type: "click",
          selector: "#onetrust-reject-all-handler, button#onetrust-reject-all-handler",
          textExcludes: ["accept"]
        },
        {
          type: "click",
          selector: "button.ot-pc-refuse-all-handler, #reject-all-handler, .ot-pc-refuse-all-handler",
          textExcludes: ["accept"]
        },
        {
          type: "click",
          selector: "#onetrust-pc-btn-handler, button#onetrust-pc-btn-handler, .ot-sdk-show-settings"
        },
        {
          type: "waitFor",
          selector: "#onetrust-pc-sdk, #ot-pc-content",
          timeoutMs: 2500
        },
        {
          type: "click",
          selector: "#onetrust-pc-sdk .ot-pc-refuse-all-handler, #onetrust-pc-sdk button[id*='reject'], #accept-recommended-container button.reject-all",
          textExcludes: ["accept all", "allow all"]
        }
      ],
      cleanup: [
        {
          type: "hide",
          selector: "#onetrust-banner-sdk, #onetrust-consent-sdk, .onetrust-pc-dark-filter, #ot-sdk-btn-floating"
        },
        {
          type: "setAttribute",
          selector: "body",
          attribute: "style",
          value: "overflow: auto !important;"
        }
      ]
    },
    {
      id: "cookiebot",
      cmp: "cookiebot",
      description: "Cookiebot by Usercentrics",
      priority: 95,
      match: {
        selectors: ["#CybotCookiebotDialog", "#CookiebotWidget", ".CybotCookiebotDialogBody"],
        scriptSrcIncludes: ["consent.cookiebot.com", "cookiebot.com"]
      },
      actions: [
        {
          type: "click",
          selector: "#CybotCookiebotDialogBodyButtonDecline, #CybotCookiebotDialogBodyLevelButtonLevelOptinAllowallSelection",
          textExcludes: ["accept all"]
        },
        {
          type: "click",
          selector: "button[id*='CybotCookiebotDialogBodyButtonDecline'], #CybotCookiebotDialogBodyLevelButtonDecline"
        }
      ],
      cleanup: [
        {
          type: "hide",
          selector: "#CybotCookiebotDialog, #CybotCookiebotDialogBodyUnderlay"
        }
      ]
    },
    {
      id: "quantcast",
      cmp: "quantcast",
      description: "Quantcast Choice",
      priority: 90,
      match: {
        selectors: [".qc-cmp2-container", "#qc-cmp2-ui", ".qc-cmp-cleanslate"],
        scriptSrcIncludes: ["quantcast.mgr.consensu.org", "quantcast.com/choice"]
      },
      actions: [
        {
          type: "click",
          selector: "button[mode='secondary'], .qc-cmp2-summary-buttons button[mode='secondary']",
          textIncludes: "reject"
        },
        {
          type: "click",
          selector: ".qc-cmp2-summary-buttons button",
          textIncludes: "reject",
          textExcludes: ["agree", "accept"]
        },
        {
          type: "click",
          selector: ".qc-cmp2-summary-buttons button",
          textIncludes: "more options"
        },
        {
          type: "waitFor",
          selector: ".qc-cmp2-buttons-desktop, .qc-cmp2-footer",
          timeoutMs: 2e3
        },
        {
          type: "click",
          selector: "button[mode='secondary']",
          textIncludes: "reject"
        }
      ],
      cleanup: [
        {
          type: "hide",
          selector: ".qc-cmp2-container, .qc-cmp-cleanslate, #qc-cmp2-main"
        }
      ]
    },
    {
      id: "didomi",
      cmp: "didomi",
      description: "Didomi consent notice",
      priority: 90,
      match: {
        selectors: ["#didomi-host", ".didomi-notice-banner", "#didomi-notice"],
        scriptSrcIncludes: ["sdk.privacy-center.org", "didomi.io"]
      },
      actions: [
        {
          type: "click",
          selector: "#didomi-notice-disagree-button, button#didomi-notice-disagree-button, .didomi-continue-without-agreeing"
        },
        {
          type: "click",
          selector: "button[aria-label*='Disagree'], button[aria-label*='Refuse']"
        }
      ],
      cleanup: [
        {
          type: "hide",
          selector: "#didomi-host, .didomi-popup-backdrop, #didomi-notice"
        }
      ]
    },
    {
      id: "trustarc",
      cmp: "trustarc",
      description: "TrustArc / TRUSTe",
      priority: 85,
      match: {
        selectors: ["#truste-consent-track", ".truste_overlay", "#trustarc-banner-overlay"],
        scriptSrcIncludes: ["consent.trustarc.com", "trustarc.com"]
      },
      actions: [
        {
          type: "click",
          selector: "a.required, .trustarc-reject-btn, #truste-consent-required, button.trustarc-agree-btn.reject",
          textExcludes: ["accept all"]
        },
        {
          type: "click",
          selector: "#truste-consent-buttons button, .pdynamicbutton a",
          textIncludes: "required"
        },
        {
          type: "click",
          selector: "#truste-consent-buttons button, .pdynamicbutton a",
          textIncludes: "reject"
        }
      ],
      cleanup: [
        {
          type: "hide",
          selector: "#truste-consent-track, .truste_overlay, .truste_box_overlay, #trustarc-banner-overlay"
        }
      ]
    },
    {
      id: "complianz",
      cmp: "complianz",
      description: "Complianz (WordPress)",
      priority: 80,
      match: {
        selectors: [".cmplz-cookiebanner", "#cmplz-cookiebanner-container", ".cmplz-consent-bar"],
        scriptSrcIncludes: ["complianz"]
      },
      actions: [
        {
          type: "click",
          selector: ".cmplz-btn.cmplz-deny, button.cmplz-deny, .cmplz-deny"
        },
        {
          type: "click",
          selector: ".cmplz-btn.cmplz-necessary, button.cmplz-necessary"
        }
      ],
      cleanup: [
        {
          type: "hide",
          selector: ".cmplz-cookiebanner, #cmplz-cookiebanner-container, .cmplz-blocked-content-notice"
        }
      ]
    },
    {
      id: "generic-cookie-banner",
      cmp: "generic",
      description: "Generic cookie / consent banner heuristics",
      priority: 10,
      match: {
        selectors: [
          "[aria-label*='cookie' i]",
          "[aria-label*='consent' i]",
          "[id*='cookie' i][role='dialog']",
          "[class*='cookie-banner' i]",
          "[class*='cookie-consent' i]",
          "[class*='consent-banner' i]",
          "#cookie-banner",
          "#cookieConsent",
          ".cookie-notice"
        ]
      },
      actions: [
        {
          type: "click",
          selector: "button, a[role='button'], [role='button']",
          textIncludes: "reject all",
          textExcludes: ["accept"]
        },
        {
          type: "click",
          selector: "button, a[role='button'], [role='button']",
          textIncludes: "reject",
          textExcludes: ["accept"]
        },
        {
          type: "click",
          selector: "button, a[role='button'], [role='button']",
          textIncludes: "decline",
          textExcludes: ["accept"]
        },
        {
          type: "click",
          selector: "button, a[role='button'], [role='button']",
          textIncludes: "necessary only",
          textExcludes: ["accept all"]
        },
        {
          type: "click",
          selector: "button, a[role='button'], [role='button']",
          textIncludes: "essential only",
          textExcludes: ["accept all"]
        },
        {
          type: "click",
          selector: "button, a[role='button'], [role='button']",
          textIncludes: "deny",
          textExcludes: ["accept"]
        }
      ],
      cleanup: [
        {
          type: "hide",
          selector: "[class*='cookie-banner' i], [class*='cookie-consent' i], [class*='consent-banner' i], #cookie-banner, #cookieConsent, .cookie-notice"
        }
      ]
    }
  ]
};
function mergeRules(...lists) {
  const map = /* @__PURE__ */ new Map();
  for (const list of lists) {
    for (const rule of list) {
      if (!rule?.id)
        continue;
      map.set(rule.id, rule);
    }
  }
  return Array.from(map.values()).sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
}
function mergePacks(base, extraRules) {
  return {
    version: bumpVersion(base.version),
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    rules: mergeRules(base.rules, extraRules)
  };
}
function bumpVersion(version) {
  const m = version.match(/^(.*?)(\d+)$/);
  if (m)
    return `${m[1]}${Number(m[2]) + 1}`;
  return `${version}+${Date.now()}`;
}
const DEFAULT_SETTINGS = {
  enabled: true,
  aiFallback: false,
  learnHosts: true,
  blockedCount: 0,
  lastSyncAt: null,
  rulesVersion: null,
  workerBaseUrl: "http://127.0.0.1:8787"
};
const MAX_BLOCK_HISTORY = 100;
const SYNC_ALARM = "rules-sync";
const SYNC_PERIOD_MINUTES = 60;
const sessionAiCache = /* @__PURE__ */ new Map();
const sessionAiRate = /* @__PURE__ */ new Map();
const AI_RATE_LIMIT_MS = 3e4;
async function getSettings() {
  const { settings } = await chrome.storage.sync.get("settings");
  return {
    ...DEFAULT_SETTINGS,
    ...settings
  };
}
async function saveSettings(partial) {
  const current = await getSettings();
  const next = { ...current, ...partial };
  await chrome.storage.sync.set({ settings: next });
  return next;
}
async function getDynamicRules() {
  const { dynamicRules } = await chrome.storage.local.get("dynamicRules");
  return Array.isArray(dynamicRules) ? dynamicRules : [];
}
async function setDynamicRules(rules) {
  await chrome.storage.local.set({ dynamicRules: rules });
}
async function rebuildEffectivePack(base) {
  const stored = await chrome.storage.local.get(["rulesPack", "remoteRulesPack"]);
  const foundation = base || stored.remoteRulesPack || (stored.rulesPack && !String(stored.rulesPack.version || "").includes("dyn") ? stored.rulesPack : void 0) || BOOTSTRAP_RULES;
  const remote = stored.remoteRulesPack || foundation;
  const dynamic = await getDynamicRules();
  const pack = mergePacks(remote, dynamic);
  pack.version = `${remote.version}+dyn${dynamic.length}`;
  await chrome.storage.local.set({ rulesPack: pack });
  return pack;
}
async function ensureBootstrapRules() {
  const { rulesPack, remoteRulesPack } = await chrome.storage.local.get([
    "rulesPack",
    "remoteRulesPack"
  ]);
  if (!remoteRulesPack) {
    await chrome.storage.local.set({ remoteRulesPack: BOOTSTRAP_RULES });
  }
  if (!rulesPack) {
    await rebuildEffectivePack(BOOTSTRAP_RULES);
  }
}
async function syncRules() {
  const settings = await getSettings();
  const base = settings.workerBaseUrl.replace(/\/$/, "");
  try {
    const existing = (await chrome.storage.local.get("remoteRulesPack")).remoteRulesPack;
    const headers = {};
    if (existing?.version) {
      headers["If-None-Match"] = `"${existing.version}"`;
    }
    const res = await fetch(`${base}/rules`, { headers });
    if (res.status === 304) {
      await saveSettings({ lastSyncAt: (/* @__PURE__ */ new Date()).toISOString() });
      await rebuildEffectivePack(existing);
      return;
    }
    if (!res.ok) throw new Error(`rules sync failed: ${res.status}`);
    const pack = await res.json();
    if (!pack?.rules || !Array.isArray(pack.rules)) {
      throw new Error("invalid rules pack");
    }
    await chrome.storage.local.set({ remoteRulesPack: pack });
    const effective = await rebuildEffectivePack(pack);
    await saveSettings({
      lastSyncAt: (/* @__PURE__ */ new Date()).toISOString(),
      rulesVersion: effective.version
    });
  } catch (err) {
    console.warn("[cookies-blocker] rules sync failed", err);
    await rebuildEffectivePack();
  }
}
async function proposeRuleToWorker(rule) {
  const settings = await getSettings();
  const base = settings.workerBaseUrl.replace(/\/$/, "");
  try {
    await fetch(`${base}/rules/propose`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rule, hostname: rule.id })
    });
  } catch (err) {
    console.warn("[cookies-blocker] propose failed", err);
  }
}
async function promoteRule(rule) {
  const settings = await getSettings();
  if (settings.learnHosts === false) {
    return { ok: false, count: 0, version: settings.rulesVersion || "n/a" };
  }
  const current = await getDynamicRules();
  const next = mergeRules(current, [rule]);
  await setDynamicRules(next);
  const pack = await rebuildEffectivePack();
  await saveSettings({ rulesVersion: pack.version });
  void proposeRuleToWorker(rule);
  return { ok: true, count: next.length, version: pack.version };
}
async function analyzeBanner(payload, force = false) {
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
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      return {
        plan: null,
        error: `Worker HTTP ${res.status} at ${base}/analyze`
      };
    }
    const data = await res.json();
    if (data.plan) {
      sessionAiCache.set(payload.hostname, data.plan);
    }
    return data;
  } catch (err) {
    return {
      plan: null,
      error: err instanceof Error ? `Cannot reach Worker at ${base} (${err.message}). Run: npm run dev:worker` : `Cannot reach Worker at ${base}`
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
async function getBlockHistory() {
  const { blockHistory } = await chrome.storage.local.get("blockHistory");
  return Array.isArray(blockHistory) ? blockHistory : [];
}
async function appendBlockEvent(partial) {
  const event = {
    id: crypto.randomUUID(),
    hostname: partial.hostname || "unknown",
    url: partial.url || "",
    via: partial.via || "unknown",
    at: partial.at || (/* @__PURE__ */ new Date()).toISOString()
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
            files: ["content.js"]
          });
          const result = await chrome.tabs.sendMessage(tab.id, { type: "FORCE_BLOCK" });
          sendResponse(result || { ok: false });
        } catch (err) {
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : "force failed"
          });
        }
      }
    })();
    return true;
  }
  if (message?.type === "ANALYZE") {
    void (async () => {
      const result = await analyzeBanner(
        message.payload,
        Boolean(message.force)
      );
      sendResponse({ ok: Boolean(result.plan), ...result });
    })();
    return true;
  }
  if (message?.type === "PROMOTE_RULE") {
    void (async () => {
      const result = await promoteRule(message.rule);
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
        dynamicRuleCount: dynamicRules.length
      });
    })();
    return true;
  }
  if (message?.type === "SAVE_SETTINGS") {
    void (async () => {
      const settings = await saveSettings(message.partial);
      sendResponse({ ok: true, settings });
    })();
    return true;
  }
  return false;
});
//# sourceMappingURL=background.js.map
