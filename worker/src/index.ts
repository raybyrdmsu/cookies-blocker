import {
  ALLOWED_ACTION_TYPES,
  BOOTSTRAP_RULES,
  mergePacks,
  mergeRules,
  type ActionPlan,
  type ActionType,
  type AnalyzeRequest,
  type AnalyzeResponse,
  type Rule,
  type RuleAction,
  type RulesPack,
} from "@cookies-blocker/shared";

export interface Env {
  OPENAI_API_KEY?: string;
  OPENAI_BASE_URL?: string;
  OPENAI_MODEL?: string;
  RULES_JSON?: string;
}

const MAX_SNIPPET_CHARS = 12_000;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 30;

const rateBuckets = new Map<string, { count: number; resetAt: number }>();
/** In-memory promoted rules (survive for the life of this Worker isolate). */
let proposedRules: Rule[] = [];

function corsHeaders(origin: string | null): HeadersInit {
  return {
    "Access-Control-Allow-Origin": origin || "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, If-None-Match",
    "Access-Control-Expose-Headers": "ETag",
  };
}

function json(data: unknown, init: ResponseInit = {}, origin: string | null = null): Response {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json; charset=utf-8");
  const cors = corsHeaders(origin);
  for (const [k, v] of Object.entries(cors)) headers.set(k, v as string);
  return new Response(JSON.stringify(data), { ...init, headers });
}

function clientIp(request: Request): string {
  return request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For") || "local";
}

function rateLimit(key: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (bucket.count >= RATE_MAX) return false;
  bucket.count += 1;
  return true;
}

function loadBaseRules(env: Env): RulesPack {
  if (env.RULES_JSON) {
    try {
      return JSON.parse(env.RULES_JSON) as RulesPack;
    } catch {
      // fall through
    }
  }
  return BOOTSTRAP_RULES;
}

function loadRules(env: Env): RulesPack {
  const base = loadBaseRules(env);
  if (!proposedRules.length) return base;
  const pack = mergePacks(base, proposedRules);
  pack.version = `${base.version}+p${proposedRules.length}`;
  return pack;
}

function sanitizeRule(raw: unknown): Rule | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "string" || !r.id.trim()) return null;
  if (typeof r.cmp !== "string" || !r.cmp.trim()) return null;
  if (!r.match || typeof r.match !== "object") return null;
  if (!Array.isArray(r.actions) || !r.actions.length) return null;
  const actions = r.actions.map(sanitizeAction).filter((x): x is RuleAction => Boolean(x));
  if (!actions.length) return null;
  const match = r.match as Record<string, unknown>;
  return {
    id: r.id.slice(0, 80),
    cmp: r.cmp.slice(0, 80),
    description: typeof r.description === "string" ? r.description.slice(0, 300) : undefined,
    priority: typeof r.priority === "number" ? r.priority : 55,
    match: {
      selectors: Array.isArray(match.selectors)
        ? match.selectors.filter((x): x is string => typeof x === "string").slice(0, 12)
        : undefined,
      scriptSrcIncludes: Array.isArray(match.scriptSrcIncludes)
        ? match.scriptSrcIncludes.filter((x): x is string => typeof x === "string").slice(0, 8)
        : undefined,
      iframeHosts: Array.isArray(match.iframeHosts)
        ? match.iframeHosts.filter((x): x is string => typeof x === "string").slice(0, 8)
        : undefined,
    },
    actions,
    cleanup: Array.isArray(r.cleanup)
      ? r.cleanup.map(sanitizeAction).filter((x): x is RuleAction => Boolean(x))
      : undefined,
  };
}

function isAllowedActionType(t: unknown): t is ActionType {
  return typeof t === "string" && (ALLOWED_ACTION_TYPES as string[]).includes(t);
}

function sanitizeAction(raw: unknown): RuleAction | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Record<string, unknown>;
  if (!isAllowedActionType(a.type)) return null;
  if (typeof a.selector !== "string" || !a.selector.trim()) return null;
  const action: RuleAction = {
    type: a.type,
    selector: a.selector.slice(0, 500),
  };
  if (typeof a.attribute === "string") action.attribute = a.attribute.slice(0, 100);
  if (typeof a.value === "string") action.value = a.value.slice(0, 500);
  if (typeof a.timeoutMs === "number" && Number.isFinite(a.timeoutMs)) {
    action.timeoutMs = Math.min(Math.max(0, a.timeoutMs), 10_000);
  }
  if (typeof a.textIncludes === "string") action.textIncludes = a.textIncludes.slice(0, 100);
  if (Array.isArray(a.textExcludes)) {
    action.textExcludes = a.textExcludes
      .filter((x): x is string => typeof x === "string")
      .map((x) => x.slice(0, 100))
      .slice(0, 10);
  }
  // Never allow clicking accept-like textIncludes
  if (
    action.type === "click" &&
    action.textIncludes &&
    /accept all|allow all|i agree|agree and continue/i.test(action.textIncludes)
  ) {
    return null;
  }
  return action;
}

function sanitizePlan(raw: unknown): ActionPlan | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  if (!Array.isArray(p.actions)) return null;
  const actions = p.actions.map(sanitizeAction).filter((x): x is RuleAction => Boolean(x));
  if (!actions.length) return null;
  const cleanup = Array.isArray(p.cleanup)
    ? p.cleanup.map(sanitizeAction).filter((x): x is RuleAction => Boolean(x))
    : undefined;
  return {
    cmp: typeof p.cmp === "string" ? p.cmp.slice(0, 80) : "unknown",
    confidence:
      typeof p.confidence === "number" && Number.isFinite(p.confidence)
        ? Math.min(1, Math.max(0, p.confidence))
        : 0.5,
    actions,
    cleanup,
    notes: typeof p.notes === "string" ? p.notes.slice(0, 500) : undefined,
    proposedRule:
      p.proposedRule && typeof p.proposedRule === "object"
        ? (p.proposedRule as ActionPlan["proposedRule"])
        : undefined,
  };
}

const SYSTEM_PROMPT = `You help a privacy browser extension reject cookie consent banners with the LEAST data sharing.
Return ONLY valid JSON matching this schema:
{
  "cmp": string,
  "confidence": number (0-1),
  "actions": [{"type":"click"|"hide"|"remove"|"setAttribute"|"waitFor","selector":string,"textIncludes"?:string,"textExcludes"?:string[],"attribute"?:string,"value"?:string,"timeoutMs"?:number}],
  "cleanup"?: same as actions,
  "notes"?: string,
  "proposedRule"?: object
}
Rules:
- Prefer Reject all / Deny / Decline / Essential only / Necessary only.
- NEVER click Accept all / Allow all / Agree.
- Prefer specific CSS selectors (ids/classes) over broad ones.
- Keep actions short (max 8).
- If no reject path exists, hide/remove the banner overlay and unlock body scroll.`;

async function callLlm(env: Env, req: AnalyzeRequest): Promise<ActionPlan | null> {
  if (!env.OPENAI_API_KEY) {
    return heuristicPlan(req);
  }
  const base = (env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = env.OPENAI_MODEL || "gpt-4o-mini";
  const userContent = JSON.stringify({
    hostname: req.hostname,
    textExcerpt: (req.textExcerpt || "").slice(0, 1500),
    snippet: req.snippet.slice(0, MAX_SNIPPET_CHARS),
  });

  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`LLM error ${res.status}: ${text.slice(0, 300)}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) return null;
  try {
    return sanitizePlan(JSON.parse(content));
  } catch {
    return null;
  }
}

/** Offline / no-key fallback: generic reject clicks from text hints. */
function heuristicPlan(req: AnalyzeRequest): ActionPlan {
  const text = (req.textExcerpt || "").toLowerCase();
  const actions: RuleAction[] = [];
  const hints = [
    "reject all",
    "reject",
    "decline",
    "deny",
    "essential only",
    "necessary only",
    "refuse",
  ];
  for (const hint of hints) {
    if (text.includes(hint)) {
      actions.push({
        type: "click",
        selector: "button, a[role='button'], [role='button'], input[type='button']",
        textIncludes: hint,
        textExcludes: ["accept", "allow all", "agree"],
      });
    }
  }
  actions.push({
    type: "hide",
    selector:
      "[role='dialog'], [aria-modal='true'], [class*='cookie' i], [id*='cookie' i], [class*='consent' i]",
  });
  return {
    cmp: "heuristic",
    confidence: actions.length > 1 ? 0.4 : 0.2,
    actions: actions.slice(0, 6),
    notes: "Generated without LLM (OPENAI_API_KEY not set).",
    proposedRule: {
      id: `auto-${req.hostname.replace(/[^a-z0-9.-]/gi, "-").slice(0, 40)}`,
      cmp: "unknown",
      match: { selectors: ["[role='dialog']", "[class*='cookie' i]"] },
      actions: actions.slice(0, 4),
    },
  };
}

async function handleAnalyze(request: Request, env: Env, origin: string | null): Promise<Response> {
  const ip = clientIp(request);
  if (!rateLimit(`analyze:${ip}`)) {
    return json({ plan: null, error: "rate limited" } satisfies AnalyzeResponse, { status: 429 }, origin);
  }

  let body: AnalyzeRequest;
  try {
    body = (await request.json()) as AnalyzeRequest;
  } catch {
    return json({ plan: null, error: "invalid json" } satisfies AnalyzeResponse, { status: 400 }, origin);
  }

  if (!body?.hostname || typeof body.hostname !== "string") {
    return json({ plan: null, error: "hostname required" } satisfies AnalyzeResponse, { status: 400 }, origin);
  }
  if (!body.snippet || typeof body.snippet !== "string") {
    return json({ plan: null, error: "snippet required" } satisfies AnalyzeResponse, { status: 400 }, origin);
  }
  if (body.snippet.length > MAX_SNIPPET_CHARS) {
    return json({ plan: null, error: "snippet too large" } satisfies AnalyzeResponse, { status: 413 }, origin);
  }

  try {
    const plan = await callLlm(env, {
      hostname: body.hostname.slice(0, 253),
      snippet: body.snippet,
      textExcerpt: body.textExcerpt?.slice(0, 2000),
    });
    if (plan?.proposedRule) {
      console.log(
        JSON.stringify({
          type: "rule_proposal",
          hostname: body.hostname,
          cmp: plan.cmp,
          confidence: plan.confidence,
          proposedRule: plan.proposedRule,
        }),
      );
    }
    return json({ plan } satisfies AnalyzeResponse, { status: 200 }, origin);
  } catch (err) {
    return json(
      {
        plan: null,
        error: err instanceof Error ? err.message : "analyze failed",
      } satisfies AnalyzeResponse,
      { status: 502 },
      origin,
    );
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({ ok: true, version: loadRules(env).version }, {}, origin);
    }

    if (url.pathname === "/rules" && request.method === "GET") {
      const pack = loadRules(env);
      const etag = `"${pack.version}"`;
      const inm = request.headers.get("If-None-Match");
      if (inm && inm === etag) {
        return new Response(null, {
          status: 304,
          headers: { ...corsHeaders(origin), ETag: etag },
        });
      }
      return json(pack, { headers: { ETag: etag, "Cache-Control": "public, max-age=300" } }, origin);
    }

    if (url.pathname === "/analyze" && request.method === "POST") {
      return handleAnalyze(request, env, origin);
    }

    if (url.pathname === "/rules/propose" && request.method === "POST") {
      const ip = clientIp(request);
      if (!rateLimit(`propose:${ip}`)) {
        return json({ ok: false, error: "rate limited" }, { status: 429 }, origin);
      }
      let body: { rule?: unknown };
      try {
        body = (await request.json()) as { rule?: unknown };
      } catch {
        return json({ ok: false, error: "invalid json" }, { status: 400 }, origin);
      }
      const rule = sanitizeRule(body.rule);
      if (!rule) {
        return json({ ok: false, error: "invalid rule" }, { status: 400 }, origin);
      }
      proposedRules = mergeRules(proposedRules, [rule]);
      console.log(
        JSON.stringify({
          type: "rule_promoted",
          id: rule.id,
          cmp: rule.cmp,
          totalProposed: proposedRules.length,
        }),
      );
      const pack = loadRules(env);
      return json(
        { ok: true, id: rule.id, version: pack.version, proposedCount: proposedRules.length },
        { status: 200 },
        origin,
      );
    }

    if (url.pathname === "/rules/proposed" && request.method === "GET") {
      return json({ rules: proposedRules, count: proposedRules.length }, {}, origin);
    }

    return json({ error: "not found" }, { status: 404 }, origin);
  },
};
