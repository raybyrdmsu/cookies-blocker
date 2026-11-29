import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = resolve(root, "dist");

const entries = {
  background: {
    file: "src/background/service-worker.ts",
    format: "es",
  },
  content: {
    file: "src/content/content-script.ts",
    format: "iife",
  },
  popup: {
    file: "src/popup/popup.ts",
    format: "iife",
  },
};

async function buildEntry(name, emptyOutDir) {
  const spec = entries[name];
  await build({
    configFile: false,
    root,
    publicDir: false,
    build: {
      outDir: dist,
      emptyOutDir,
      sourcemap: true,
      target: "chrome120",
      minify: false,
      rollupOptions: {
        input: { [name]: resolve(root, spec.file) },
        output: {
          format: spec.format,
          entryFileNames: `${name}.js`,
          inlineDynamicImports: true,
          name: spec.format === "iife" ? `CookiesBlocker_${name}` : undefined,
        },
      },
    },
  });
}

await buildEntry("background", true);
await buildEntry("content", false);
await buildEntry("popup", false);

mkdirSync(resolve(dist, "icons"), { recursive: true });
cpSync(resolve(root, "public"), dist, { recursive: true });

let html = readFileSync(resolve(root, "src/popup/popup.html"), "utf8");
html = html
  .replace('href="./popup.css"', 'href="popup.css"')
  .replace('<script type="module" src="./popup.ts"></script>', '<script src="popup.js"></script>');
writeFileSync(resolve(dist, "popup.html"), html);
cpSync(resolve(root, "src/popup/popup.css"), resolve(dist, "popup.css"));

const manifestPath = resolve(dist, "manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
manifest.background = { service_worker: "background.js", type: "module" };
manifest.content_scripts = [
  {
    matches: ["http://*/*", "https://*/*"],
    js: ["content.js"],
    run_at: "document_idle",
    all_frames: true,
  },
];
manifest.action = { ...manifest.action, default_popup: "popup.html" };
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

// Stable folder for Chrome "Load unpacked" — always overwritten on build.
// After a one-time Load unpacked of this folder, Chrome Reload picks up updates.
const loadDir = resolve(root, "..", "chrome-extension");
mkdirSync(loadDir, { recursive: true });
for (const name of [
  "manifest.json",
  "background.js",
  "content.js",
  "popup.js",
  "popup.html",
  "popup.css",
  "test-banner.html",
]) {
  cpSync(resolve(dist, name), resolve(loadDir, name));
}
mkdirSync(resolve(loadDir, "icons"), { recursive: true });
cpSync(resolve(dist, "icons"), resolve(loadDir, "icons"), { recursive: true });
writeFileSync(
  resolve(loadDir, "README.txt"),
  [
    "Chrome: chrome://extensions → Developer mode ON",
    "Remove any old Cookie Consent Blocker",
    "Load unpacked → select THIS folder (chrome-extension)",
    "Later updates: just click Reload on the extension card",
    `Built version: ${manifest.version}`,
    "",
  ].join("\n"),
);

console.log("Extension built →", dist);
console.log("Chrome Load unpacked →", loadDir, `(v${manifest.version})`);
