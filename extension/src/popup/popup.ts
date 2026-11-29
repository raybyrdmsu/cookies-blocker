import {
  DEFAULT_SETTINGS,
  type BlockEvent,
  type ExtensionSettings,
} from "@cookies-blocker/shared";

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el;
}

function formatSync(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function fill(settings: ExtensionSettings): void {
  ($("enabled") as HTMLInputElement).checked = settings.enabled;
  ($("aiFallback") as HTMLInputElement).checked = settings.aiFallback;
  ($("learnHosts") as HTMLInputElement).checked = settings.learnHosts !== false;
  ($("workerBaseUrl") as HTMLInputElement).value = settings.workerBaseUrl;
  $("blockedCount").textContent = String(settings.blockedCount ?? 0);
  $("rulesVersion").textContent = settings.rulesVersion ?? "bundled";
  $("lastSyncAt").textContent = formatSync(settings.lastSyncAt);
}

function renderHistory(history: BlockEvent[]): void {
  const list = $("blockHistory");
  list.innerHTML = "";
  for (const event of history.slice(0, 40)) {
    const li = document.createElement("li");
    const host = document.createElement("div");
    host.className = "host";
    host.textContent = event.hostname || "(unknown host)";
    const meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = `${formatSync(event.at)} · via ${event.via}\n${event.url}`;
    li.append(host, meta);
    list.append(li);
  }
}

async function loadHistory(): Promise<void> {
  const res = await chrome.runtime.sendMessage({ type: "GET_BLOCK_HISTORY" });
  renderHistory((res?.history as BlockEvent[]) || []);
}

async function load(): Promise<void> {
  $("extVersion").textContent = `Version ${chrome.runtime.getManifest().version}`;
  const res = await chrome.runtime.sendMessage({ type: "GET_SETTINGS" });
  fill((res?.settings as ExtensionSettings) ?? DEFAULT_SETTINGS);
  $("dynamicRuleCount").textContent = String(res?.dynamicRuleCount ?? 0);
  await loadHistory();
}

async function savePartial(partial: Partial<ExtensionSettings>): Promise<void> {
  const res = await chrome.runtime.sendMessage({ type: "SAVE_SETTINGS", partial });
  if (res?.settings) fill(res.settings as ExtensionSettings);
}

function setStatus(msg: string, isError = false): void {
  const el = $("status");
  el.hidden = !msg;
  el.textContent = msg;
  el.classList.toggle("error", isError);
}

$("enabled").addEventListener("change", (e) => {
  void savePartial({ enabled: (e.target as HTMLInputElement).checked });
});

$("aiFallback").addEventListener("change", (e) => {
  void savePartial({ aiFallback: (e.target as HTMLInputElement).checked });
});

$("learnHosts").addEventListener("change", (e) => {
  void savePartial({ learnHosts: (e.target as HTMLInputElement).checked });
});

$("workerBaseUrl").addEventListener("change", (e) => {
  const value = (e.target as HTMLInputElement).value.trim() || DEFAULT_SETTINGS.workerBaseUrl;
  void savePartial({ workerBaseUrl: value.replace(/\/$/, "") });
});

$("clearHistory").addEventListener("click", () => {
  void (async () => {
    await chrome.runtime.sendMessage({ type: "CLEAR_BLOCK_HISTORY" });
    await loadHistory();
    setStatus("History cleared.");
  })();
});

$("blockNow").addEventListener("click", () => {
  setStatus("Scanning this tab…");
  void (async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) {
        setStatus("No active tab.", true);
        return;
      }
      if (!tab.url || !/^(https?:|chrome-extension:)/i.test(tab.url)) {
        setStatus("Open a normal http(s) site first.", true);
        return;
      }
      let result: { ok?: boolean; via?: string; error?: string; score?: number } | undefined;
      try {
        result = await chrome.tabs.sendMessage(tab.id, { type: "FORCE_BLOCK" });
      } catch {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id, allFrames: true },
          files: ["content.js"],
        });
        result = await chrome.tabs.sendMessage(tab.id, { type: "FORCE_BLOCK" });
      }
      await load();
      if (result?.ok) {
        const score =
          typeof result.score === "number" ? ` (score ${result.score})` : "";
        setStatus(`Blocked via ${result.via || "scan"}${score}.`);
      } else {
        const score =
          typeof result?.score === "number" ? ` Overlay score ${result.score}.` : "";
        setStatus(
          (result?.error || "Nothing blocked — enable AI fallback + start Worker") + score,
          true,
        );
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Block failed", true);
    }
  })();
});

$("openTest").addEventListener("click", () => {
  void (async () => {
    const url = chrome.runtime.getURL("test-banner.html");
    const tab = await chrome.tabs.create({ url });
    if (tab.id == null) return;

    // Wait for load, then force a scan (content.js also loads via <script> on the page).
    const tabId = tab.id;
    const tryForce = async () => {
      try {
        const result = await chrome.tabs.sendMessage(tabId, { type: "FORCE_BLOCK" });
        setStatus(
          result?.ok
            ? `Test page blocked via ${result.via || "scan"}.`
            : result?.error || "Test page opened — if banner remains, click Run blocker now.",
          !result?.ok,
        );
        await load();
      } catch {
        setStatus("Test page opened — click Run blocker now if needed.");
      }
    };

    const listener = (
      updatedTabId: number,
      info: chrome.tabs.TabChangeInfo,
    ) => {
      if (updatedTabId === tabId && info.status === "complete") {
        chrome.tabs.onUpdated.removeListener(listener);
        window.setTimeout(() => void tryForce(), 300);
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
    window.setTimeout(() => void tryForce(), 800);
  })();
});

$("syncNow").addEventListener("click", () => {
  setStatus("Syncing…");
  void (async () => {
    try {
      await chrome.runtime.sendMessage({ type: "SYNC_NOW" });
      await load();
      setStatus("Rules synced.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Sync failed", true);
    }
  })();
});

void load();
