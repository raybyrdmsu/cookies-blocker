import { DEFAULT_SETTINGS, type ExtensionSettings } from "@cookies-blocker/shared";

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
  ($("workerBaseUrl") as HTMLInputElement).value = settings.workerBaseUrl;
  $("blockedCount").textContent = String(settings.blockedCount ?? 0);
  $("rulesVersion").textContent = settings.rulesVersion ?? "bundled";
  $("lastSyncAt").textContent = formatSync(settings.lastSyncAt);
}

async function load(): Promise<void> {
  const res = await chrome.runtime.sendMessage({ type: "GET_SETTINGS" });
  fill((res?.settings as ExtensionSettings) ?? DEFAULT_SETTINGS);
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

$("workerBaseUrl").addEventListener("change", (e) => {
  const value = (e.target as HTMLInputElement).value.trim() || DEFAULT_SETTINGS.workerBaseUrl;
  void savePartial({ workerBaseUrl: value.replace(/\/$/, "") });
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
