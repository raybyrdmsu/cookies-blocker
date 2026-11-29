#!/usr/bin/env node
/**
 * Smoke-test Worker /health, /rules, /analyze against a running wrangler dev server.
 * Usage: node scripts/smoke-api.mjs [baseUrl]
 */
const base = (process.argv[2] || "http://127.0.0.1:8787").replace(/\/$/, "");

function timeoutSignal(ms) {
  return AbortSignal.timeout(ms);
}

async function check(name, fn) {
  try {
    await fn();
    console.log(`PASS ${name}`);
  } catch (err) {
    console.error(`FAIL ${name}:`, err.message || err);
    process.exitCode = 1;
  }
}

await check("GET /health", async () => {
  const res = await fetch(`${base}/health`, { signal: timeoutSignal(5000) });
  if (!res.ok) throw new Error(`status ${res.status}`);
  const data = await res.json();
  if (!data.ok) throw new Error("ok !== true");
});

await check("GET /rules", async () => {
  const res = await fetch(`${base}/rules`, { signal: timeoutSignal(5000) });
  if (!res.ok) throw new Error(`status ${res.status}`);
  const pack = await res.json();
  if (!pack.version || !Array.isArray(pack.rules) || pack.rules.length < 5) {
    throw new Error("invalid rules pack");
  }
  const etag = res.headers.get("etag");
  if (!etag) throw new Error("missing ETag");
  const res2 = await fetch(`${base}/rules`, {
    headers: { "If-None-Match": etag },
    signal: timeoutSignal(5000),
  });
  if (res2.status !== 304) throw new Error(`expected 304, got ${res2.status}`);
});

await check("POST /analyze (heuristic)", async () => {
  const res = await fetch(`${base}/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      hostname: "demo.local",
      snippet:
        '<div id="cookie-banner" class="cookie-banner" role="dialog"><p>We use cookies</p><button>Accept all</button><button>Reject all</button></div>',
      textExcerpt: "We use cookies Accept all Reject all",
    }),
    signal: timeoutSignal(10000),
  });
  if (!res.ok) throw new Error(`status ${res.status}`);
  const data = await res.json();
  if (!data.plan || !Array.isArray(data.plan.actions) || !data.plan.actions.length) {
    throw new Error("missing plan.actions");
  }
  const bad = data.plan.actions.find(
    (a) =>
      a.type === "click" &&
      a.textIncludes &&
      /accept all|allow all/i.test(a.textIncludes),
  );
  if (bad) throw new Error("plan tried to click accept");
});

await check("POST /analyze rejects oversized", async () => {
  const res = await fetch(`${base}/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      hostname: "demo.local",
      snippet: "x".repeat(20_000),
    }),
    signal: timeoutSignal(5000),
  });
  if (res.status !== 413) throw new Error(`expected 413, got ${res.status}`);
});

await check("POST /rules/propose", async () => {
  const res = await fetch(`${base}/rules/propose`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      rule: {
        id: "dyn-smoke-test",
        cmp: "dynamic",
        priority: 55,
        match: { selectors: ["#cookie-banner"] },
        actions: [
          {
            type: "click",
            selector: "button",
            textIncludes: "reject",
            textExcludes: ["accept"],
          },
        ],
        cleanup: [{ type: "hide", selector: "#cookie-banner" }],
      },
    }),
    signal: timeoutSignal(5000),
  });
  if (!res.ok) throw new Error(`status ${res.status}`);
  const data = await res.json();
  if (!data.ok) throw new Error("propose not ok");
  const rules = await fetch(`${base}/rules`, { signal: timeoutSignal(5000) });
  const pack = await rules.json();
  if (!pack.rules.some((r) => r.id === "dyn-smoke-test")) {
    throw new Error("proposed rule missing from /rules");
  }
});

if (!process.exitCode) console.log("\nAll API smoke checks passed.");
else process.exit(process.exitCode);
