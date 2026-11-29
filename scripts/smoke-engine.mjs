#!/usr/bin/env node
/**
 * Smoke-test content engine against fixtures/demo-banner.html via linkedom + esbuild.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseHTML } from "linkedom";
import * as esbuild from "esbuild";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(resolve(root, "fixtures/demo-banner.html"), "utf8");
const { window, document } = parseHTML(html);

globalThis.window = window;
globalThis.document = document;
globalThis.HTMLElement = window.HTMLElement;
globalThis.Element = window.Element;
globalThis.Node = window.Node;
globalThis.MutationObserver =
  window.MutationObserver ||
  class {
    observe() {}
    disconnect() {}
  };

window.getComputedStyle = () => ({
  display: "block",
  visibility: "visible",
  opacity: "1",
});
window.HTMLElement.prototype.getBoundingClientRect = function () {
  return { width: 100, height: 40, top: 0, left: 0, bottom: 40, right: 100 };
};

const outDir = resolve(root, "scripts/.tmp");
mkdirSync(outDir, { recursive: true });
const outFile = resolve(outDir, "engine.bundle.mjs");

await esbuild.build({
  entryPoints: [resolve(root, "extension/src/content/engine.ts")],
  bundle: true,
  outfile: outFile,
  format: "esm",
  platform: "browser",
  alias: {
    "@cookies-blocker/shared": resolve(root, "shared/dist/index.js"),
  },
});

const shared = await import(pathToFileURL(resolve(root, "shared/dist/index.js")).href);
const mod = await import(pathToFileURL(outFile).href);

const pack = shared.BOOTSTRAP_RULES;
const matches = mod.findMatchingRules(pack);
const generic = matches.find((r) => r.id === "generic-cookie-banner");
if (!generic) {
  console.error(
    "FAIL expected generic-cookie-banner match; got",
    matches.map((m) => m.id),
  );
  process.exit(1);
}

const before = document.getElementById("cookie-banner");
if (!before) {
  console.error("FAIL banner missing before apply");
  process.exit(1);
}

const ok = await mod.applyRule(generic);
if (!ok) {
  console.error("FAIL applyRule returned false");
  process.exit(1);
}

const banner = document.getElementById("cookie-banner");
const status = document.getElementById("status")?.textContent || "";
const rejected = status.includes("Rejected");
const hidden =
  !banner ||
  banner.style.display === "none" ||
  banner.getAttribute("aria-hidden") === "true";

if (!rejected && !hidden) {
  console.error("FAIL banner still visible and not rejected", {
    status,
    display: banner?.style?.display,
  });
  process.exit(1);
}

writeFileSync(
  resolve(outDir, "smoke-result.json"),
  JSON.stringify({ rejected, hidden, status, matched: matches.map((m) => m.id) }, null, 2),
);
console.log("PASS engine matched generic rule and applied reject/hide");
console.log("status:", status || "(hidden via cleanup)");
