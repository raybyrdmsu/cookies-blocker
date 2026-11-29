import type { ActionPlan, Rule, RuleAction, RulesPack } from "@cookies-blocker/shared";
import {
  ACCEPT_LABEL_BLOCKLIST,
  CONSENT_TOPIC_HINTS,
  REJECT_LABEL_HINTS,
  sanitizeRuleId,
} from "@cookies-blocker/shared";

const ACCEPT_BLOCKLIST = ACCEPT_LABEL_BLOCKLIST.map((s) => s.toLowerCase());
const REJECT_HINTS = [...REJECT_LABEL_HINTS].map((s) => s.toLowerCase());
const TOPIC_HINTS = [...CONSENT_TOPIC_HINTS].map((s) => s.toLowerCase());

export interface OverlayCandidate {
  root: Element;
  score: number;
  reasons: string[];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeText(el: Element): string {
  return (el.textContent ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}

function isAcceptLabeled(text: string): boolean {
  return ACCEPT_BLOCKLIST.some((blocked) => text.includes(blocked));
}

/** Deep query that pierces open shadow roots. */
export function deepQueryAll(selector: string, root: ParentNode = document): Element[] {
  const out: Element[] = [];
  const visit = (node: ParentNode) => {
    try {
      out.push(...Array.from(node.querySelectorAll(selector)));
    } catch {
      // invalid selector
    }
    let els: Element[] = [];
    try {
      if ("querySelectorAll" in node) {
        els = Array.from((node as ParentNode & { querySelectorAll: typeof document.querySelectorAll }).querySelectorAll("*"));
      }
    } catch {
      els = [];
    }
    for (const el of els) {
      if (el.shadowRoot) visit(el.shadowRoot);
    }
  };
  visit(root);
  return out;
}

function queryAll(selector: string, root: ParentNode = document): Element[] {
  return deepQueryAll(selector, root);
}

function elementVisible(el: Element): boolean {
  const html = el as HTMLElement;
  if (!html.getBoundingClientRect) return true;
  const rect = html.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return false;
  try {
    const style = window.getComputedStyle(html);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
      return false;
    }
  } catch {
    // ignore
  }
  return true;
}

function dispatchClick(el: Element): void {
  const html = el as HTMLElement;
  try {
    html.focus?.();
  } catch {
    // ignore
  }
  html.click();
  const MouseEvt = window.MouseEvent || (globalThis as unknown as { MouseEvent: typeof MouseEvent }).MouseEvent;
  if (MouseEvt) {
    for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"] as const) {
      html.dispatchEvent(
        new MouseEvt(type, { bubbles: true, cancelable: true, view: window, buttons: 1 }),
      );
    }
  }
}

function pickClickTarget(action: RuleAction): Element | null {
  const candidates = queryAll(action.selector).filter(elementVisible);
  for (const el of candidates) {
    const text = normalizeText(el);
    if (action.textExcludes?.some((ex) => text.includes(ex.toLowerCase()))) continue;
    if (isAcceptLabeled(text) && !action.textIncludes) continue;
    if (action.textIncludes && !text.includes(action.textIncludes.toLowerCase())) continue;
    if (isAcceptLabeled(text) && action.textIncludes) {
      if (ACCEPT_BLOCKLIST.some((b) => text === b || text.startsWith(b))) continue;
    }
    return el;
  }
  return null;
}

async function waitForSelector(selector: string, timeoutMs: number): Promise<Element | null> {
  const existing = queryAll(selector).find(elementVisible);
  if (existing) return existing;

  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      observer.disconnect();
      resolve(queryAll(selector).find(elementVisible) ?? null);
    }, timeoutMs);

    const observer = new MutationObserver(() => {
      const found = queryAll(selector).find(elementVisible);
      if (found) {
        window.clearTimeout(timer);
        observer.disconnect();
        resolve(found);
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  });
}

export async function applyAction(action: RuleAction): Promise<boolean> {
  switch (action.type) {
    case "waitFor": {
      const el = await waitForSelector(action.selector, action.timeoutMs ?? 2000);
      return Boolean(el);
    }
    case "click": {
      const el = pickClickTarget(action);
      if (!el) return false;
      const text = normalizeText(el);
      if (isAcceptLabeled(text) && !action.textIncludes?.toLowerCase().includes("reject")) {
        if (ACCEPT_BLOCKLIST.some((b) => text.includes(b) && !text.includes("reject"))) {
          return false;
        }
      }
      dispatchClick(el);
      return true;
    }
    case "hide": {
      const els = queryAll(action.selector);
      for (const el of els) {
        (el as HTMLElement).style.setProperty("display", "none", "important");
        (el as HTMLElement).style.setProperty("visibility", "hidden", "important");
        (el as HTMLElement).style.setProperty("pointer-events", "none", "important");
        (el as HTMLElement).setAttribute("aria-hidden", "true");
      }
      return els.length > 0;
    }
    case "remove": {
      const els = queryAll(action.selector);
      for (const el of els) el.remove();
      return els.length > 0;
    }
    case "setAttribute": {
      if (!action.attribute) return false;
      const els = queryAll(action.selector);
      for (const el of els) {
        if (action.attribute === "style" && action.value) {
          (el as HTMLElement).style.cssText += action.value;
        } else {
          el.setAttribute(action.attribute, action.value ?? "");
        }
      }
      return els.length > 0;
    }
    default:
      return false;
  }
}

export async function applyActions(actions: RuleAction[]): Promise<number> {
  let applied = 0;
  for (const action of actions) {
    const ok = await applyAction(action);
    if (ok && action.type !== "waitFor") applied += 1;
    if (action.type === "click" && ok) {
      await sleep(200);
    }
  }
  return applied;
}

function scriptsMatch(includes: string[]): boolean {
  const scripts = Array.from(document.scripts ?? document.querySelectorAll("script"));
  return includes.some((needle) =>
    scripts.some((s) =>
      ((s as HTMLScriptElement).src || "").toLowerCase().includes(needle.toLowerCase()),
    ),
  );
}

function iframesMatch(hosts: string[]): boolean {
  const frames = Array.from(document.querySelectorAll("iframe"));
  return hosts.some((host) =>
    frames.some((f) =>
      ((f as HTMLIFrameElement).src || "").toLowerCase().includes(host.toLowerCase()),
    ),
  );
}

function selectorsMatch(selectors: string[]): boolean {
  return selectors.some((sel) => queryAll(sel).some(elementVisible));
}

export function ruleMatches(rule: Rule): boolean {
  const m = rule.match;
  if (m.selectors?.length && selectorsMatch(m.selectors)) return true;
  if (m.scriptSrcIncludes?.length && scriptsMatch(m.scriptSrcIncludes)) return true;
  if (m.iframeHosts?.length && iframesMatch(m.iframeHosts)) return true;
  return false;
}

export function findMatchingRules(pack: RulesPack): Rule[] {
  return pack.rules
    .filter(ruleMatches)
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
}

export async function applyRule(rule: Rule): Promise<boolean> {
  const applied = await applyActions(rule.actions);
  if (rule.cleanup?.length) {
    await applyActions(rule.cleanup);
  }
  return applied > 0;
}

export async function applyPlan(plan: ActionPlan): Promise<boolean> {
  const applied = await applyActions(plan.actions);
  if (plan.cleanup?.length) {
    await applyActions(plan.cleanup);
  }
  return applied > 0;
}

const KEEP_ATTRS = new Set([
  "id",
  "class",
  "role",
  "name",
  "type",
  "href",
  "aria-label",
  "aria-labelledby",
  "aria-describedby",
  "aria-modal",
  "aria-hidden",
  "data-testid",
]);

function sanitizeNode(node: Node, depth: number): string {
  if (depth > 8) return "";
  if (node.nodeType === Node.TEXT_NODE) {
    const t = (node.textContent ?? "").replace(/\s+/g, " ").trim();
    return t ? t.slice(0, 200) : "";
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (["script", "style", "noscript", "svg", "img", "video", "iframe"].includes(tag)) {
    return `<${tag}/>`;
  }
  const attrs: string[] = [];
  for (const attr of Array.from(el.attributes)) {
    const name = attr.name.toLowerCase();
    if (KEEP_ATTRS.has(name) || name.startsWith("aria-")) {
      attrs.push(`${name}="${attr.value.slice(0, 120).replace(/"/g, "'")}"`);
    }
  }
  const children = Array.from(el.childNodes)
    .slice(0, 40)
    .map((c) => sanitizeNode(c, depth + 1))
    .join("");
  return `<${tag}${attrs.length ? " " + attrs.join(" ") : ""}>${children}</${tag}>`;
}

const BANNER_HINT_SELECTORS = [
  "[aria-label*='cookie' i]",
  "[aria-label*='consent' i]",
  "[id*='cookie' i]",
  "[class*='cookie' i]",
  "[class*='consent' i]",
  "[id*='consent' i]",
  "[class*='cmp' i]",
  "[id*='cmp' i]",
  "[class*='gdpr' i]",
  "[id*='gdpr' i]",
  "[class*='cc-banner' i]",
  "[class*='qc-cmp' i]",
  "#onetrust-banner-sdk",
  "#CybotCookiebotDialog",
  "[role='dialog']",
  "[aria-modal='true']",
];

function isFixedOrSticky(el: Element): boolean {
  try {
    const style = window.getComputedStyle(el as HTMLElement);
    return style.position === "fixed" || style.position === "sticky";
  } catch {
    return false;
  }
}

function zIndexOf(el: Element): number {
  try {
    const z = Number.parseInt(window.getComputedStyle(el as HTMLElement).zIndex || "0", 10);
    return Number.isFinite(z) ? z : 0;
  } catch {
    return 0;
  }
}

function hasAcceptAndReject(root: Element): { accept: boolean; reject: boolean } {
  let accept = false;
  let reject = false;
  for (const el of clickableCandidates(root)) {
    const text = normalizeText(el);
    if (isAcceptLabeled(text) || text.includes("accept") || text.includes("agree") || text.includes("allow")) {
      accept = true;
    }
    if (scoreRejectLabel(text) >= 0) reject = true;
  }
  return { accept, reject };
}

/**
 * Structural detector: finds consent-like overlays even when CMP selectors miss.
 * High score (>40) ≈ likely banner; (>70) ≈ very likely.
 */
export function detectConsentOverlay(): OverlayCandidate | null {
  const pool = new Set<Element>();
  for (const sel of BANNER_HINT_SELECTORS) {
    for (const el of queryAll(sel).filter(elementVisible)) pool.add(el);
  }
  // Broad structural sweep for fixed/sticky high-z layers with buttons.
  for (const el of Array.from(document.body?.querySelectorAll("div,section,aside,dialog,form") ?? [])) {
    if (!elementVisible(el)) continue;
    if (!isFixedOrSticky(el) && zIndexOf(el) < 1000) continue;
    pool.add(el);
  }

  let best: OverlayCandidate | null = null;
  for (const root of pool) {
    const text = normalizeText(root);
    if (text.length < 20 || text.length > 6000) continue;
    const reasons: string[] = [];
    let score = 0;

    if (isFixedOrSticky(root)) {
      score += 18;
      reasons.push("fixed/sticky");
    }
    const z = zIndexOf(root);
    if (z >= 999) {
      score += 12;
      reasons.push("high-z");
    } else if (z >= 100) {
      score += 6;
    }

    const topicHits = TOPIC_HINTS.filter((t) => text.includes(t)).length;
    if (topicHits) {
      score += Math.min(30, topicHits * 10);
      reasons.push(`topic:${topicHits}`);
    }

    const { accept, reject } = hasAcceptAndReject(root);
    if (accept) {
      score += 16;
      reasons.push("accept-btn");
    }
    if (reject) {
      score += 22;
      reasons.push("reject-btn");
    }
    if (accept && reject) {
      score += 12;
      reasons.push("accept+reject");
    }

    const clickables = clickableCandidates(root).length;
    if (clickables >= 2 && clickables <= 8) {
      score += 8;
      reasons.push("btn-count");
    }

    const idClass = `${root.id} ${(root as HTMLElement).className || ""}`.toLowerCase();
    if (/cookie|consent|gdpr|cmp|privacy|ot-|onetrust|didomi|qc-cmp|cookiebot/.test(idClass)) {
      score += 20;
      reasons.push("id/class");
    }

    if (root.getAttribute("role") === "dialog" || root.getAttribute("aria-modal") === "true") {
      score += 10;
      reasons.push("dialog");
    }

    if (!best || score > best.score) best = { root, score, reasons };
  }

  return best && best.score >= 35 ? best : null;
}

export function findSuspectBannerRoot(): Element | null {
  const dynamic = detectConsentOverlay();
  if (dynamic) return dynamic.root;
  for (const sel of BANNER_HINT_SELECTORS) {
    const el = queryAll(sel).find(elementVisible);
    if (el) return el;
  }
  return null;
}

export function sanitizeBannerSnippet(
  root: Element | null = findSuspectBannerRoot(),
  opts?: { allowBodyFallback?: boolean },
): {
  snippet: string;
  textExcerpt: string;
} | null {
  if (root) {
    const snippet = sanitizeNode(root, 0).slice(0, 12_000);
    const textExcerpt = normalizeText(root).slice(0, 1500);
    if (snippet && snippet.length >= 20) return { snippet, textExcerpt };
  }
  if (!opts?.allowBodyFallback || !document.body) return null;
  // Broader fallback for force/AI when selectors miss the CMP.
  const fixed = Array.from(document.body.querySelectorAll("div,section,aside,form"))
    .filter(elementVisible)
    .filter((el) => {
      const t = normalizeText(el);
      return (
        t.length > 40 &&
        t.length < 2500 &&
        (t.includes("cookie") || t.includes("consent") || t.includes("privacy"))
      );
    })
    .slice(0, 3);
  if (fixed.length) {
    const snippet = fixed.map((el) => sanitizeNode(el, 0)).join("\n").slice(0, 12_000);
    const textExcerpt = fixed.map((el) => normalizeText(el)).join(" ").slice(0, 1500);
    return { snippet, textExcerpt };
  }
  const snippet = sanitizeNode(document.body, 0).slice(0, 12_000);
  const textExcerpt = (document.body.innerText || "").replace(/\s+/g, " ").trim().slice(0, 1500);
  if (!snippet || snippet.length < 20) return null;
  return { snippet, textExcerpt };
}

export function looksLikeConsentUi(): boolean {
  const overlay = detectConsentOverlay();
  if (overlay && overlay.score >= 35) return true;
  const bodyText = (document.body?.innerText ?? "").toLowerCase().slice(0, 8000);
  const topic = TOPIC_HINTS.some((t) => bodyText.includes(t));
  const action =
    bodyText.includes("accept") ||
    bodyText.includes("reject") ||
    bodyText.includes("agree") ||
    REJECT_HINTS.some((h) => bodyText.includes(h));
  return topic && action;
}

function clickableCandidates(root: ParentNode = document): Element[] {
  const sels = [
    "button",
    "a",
    "[role='button']",
    "input[type='button']",
    "input[type='submit']",
    "[onclick]",
  ];
  const set = new Set<Element>();
  for (const sel of sels) {
    for (const el of queryAll(sel, root)) {
      if (elementVisible(el)) set.add(el);
    }
  }
  return Array.from(set);
}

function scoreRejectLabel(text: string): number {
  if (!text || isAcceptLabeled(text)) return -1;
  let best = -1;
  for (const hint of REJECT_HINTS) {
    if (text === hint) best = Math.max(best, 100);
    else if (text.includes(hint)) best = Math.max(best, 50 + hint.length);
  }
  return best;
}

/** Last-resort: click the best Reject / Essential-only control by visible label. */
export function aggressiveRejectByLabel(): boolean {
  const root = findSuspectBannerRoot() ?? document;
  const candidates = clickableCandidates(root instanceof Element ? root : document)
    .map((el) => ({ el, score: scoreRejectLabel(normalizeText(el)) }))
    .filter((c) => c.score >= 0)
    .sort((a, b) => b.score - a.score);

  if (!candidates.length) return false;
  dispatchClick(candidates[0].el);
  return true;
}

/** Hide leftover consent overlays and unlock scrolling. */
export function forceHideConsentChrome(): boolean {
  const sels = [
    ...BANNER_HINT_SELECTORS,
    "[class*='overlay' i]",
    "[class*='backdrop' i]",
    ".onetrust-pc-dark-filter",
    "#onetrust-consent-sdk",
  ];
  let hid = 0;
  for (const sel of sels) {
    for (const el of queryAll(sel).filter(elementVisible)) {
      const text = normalizeText(el);
      if (
        text.includes("cookie") ||
        text.includes("consent") ||
        text.includes("privacy") ||
        sel.includes("onetrust") ||
        sel.includes("cookie") ||
        sel.includes("consent")
      ) {
        (el as HTMLElement).style.setProperty("display", "none", "important");
        (el as HTMLElement).style.setProperty("visibility", "hidden", "important");
        (el as HTMLElement).style.setProperty("pointer-events", "none", "important");
        hid += 1;
      }
    }
  }
  document.documentElement.style.setProperty("overflow", "auto", "important");
  document.body?.style.setProperty("overflow", "auto", "important");
  return hid > 0;
}

export async function runAggressivePass(): Promise<boolean> {
  const clicked = aggressiveRejectByLabel();
  if (clicked) await sleep(250);
  const hid = forceHideConsentChrome();
  return clicked || hid;
}

function cssEscapeIdent(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") return CSS.escape(value);
  return value.replace(/[^a-zA-Z0-9_-]/g, "\\$&");
}

/** Build a reusable rule from the current overlay + how we beat it. */
export function buildDynamicRule(opts: {
  hostname: string;
  via: string;
  plan?: ActionPlan | null;
  overlay?: OverlayCandidate | null;
}): Rule | null {
  const overlay = opts.overlay ?? detectConsentOverlay();
  const root = overlay?.root ?? null;
  const matchSelectors: string[] = [];

  if (root) {
    if (root.id) matchSelectors.push(`#${cssEscapeIdent(root.id)}`);
    const classes = Array.from(root.classList)
      .filter((c) => c && c.length < 40)
      .slice(0, 3);
    if (classes.length) {
      matchSelectors.push(classes.map((c) => `.${cssEscapeIdent(c)}`).join(""));
    }
    const role = root.getAttribute("role");
    if (role) matchSelectors.push(`[role='${role}']`);
  }

  // Host-scoped soft match via generic consent selectors when structure is thin.
  if (!matchSelectors.length) {
    matchSelectors.push(
      "[aria-label*='cookie' i]",
      "[class*='cookie' i]",
      "[id*='cookie' i]",
      "[role='dialog']",
    );
  }

  const rejectHint =
    opts.plan?.actions?.find((a) => a.type === "click" && a.textIncludes)?.textIncludes ||
    "reject";

  const actions: RuleAction[] =
    opts.plan?.actions?.length && opts.plan.actions.length
      ? opts.plan.actions
      : [
          {
            type: "click",
            selector: "button, a[role='button'], [role='button'], input[type='button']",
            textIncludes: rejectHint,
            textExcludes: ["accept", "allow all", "agree"],
          },
          {
            type: "click",
            selector: "button, a[role='button'], [role='button']",
            textIncludes: "essential only",
            textExcludes: ["accept all"],
          },
        ];

  const cleanup: RuleAction[] =
    opts.plan?.cleanup?.length && opts.plan.cleanup.length
      ? opts.plan.cleanup
      : matchSelectors.slice(0, 2).map((selector) => ({ type: "hide" as const, selector }));

  const host = sanitizeRuleId(opts.hostname || "local") || "local";
  const via = sanitizeRuleId(opts.via || "dynamic") || "dynamic";
  return {
    id: `dyn-${host}-${via}`,
    cmp: opts.plan?.cmp || "dynamic",
    description: `Auto-learned on ${opts.hostname} via ${opts.via}`,
    priority: 60,
    match: { selectors: matchSelectors },
    actions,
    cleanup,
  };
}
