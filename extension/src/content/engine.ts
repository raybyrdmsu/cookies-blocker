import type { ActionPlan, Rule, RuleAction, RulesPack } from "@cookies-blocker/shared";
import { ACCEPT_LABEL_BLOCKLIST } from "@cookies-blocker/shared";

const ACCEPT_BLOCKLIST = ACCEPT_LABEL_BLOCKLIST.map((s) => s.toLowerCase());

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeText(el: Element): string {
  return (el.textContent ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}

function isAcceptLabeled(text: string): boolean {
  return ACCEPT_BLOCKLIST.some((blocked) => text.includes(blocked));
}

function queryAll(selector: string, root: ParentNode = document): Element[] {
  try {
    return Array.from(root.querySelectorAll(selector));
  } catch {
    return [];
  }
}

function elementVisible(el: Element): boolean {
  const html = el as HTMLElement;
  if (!html.getBoundingClientRect) return true;
  const rect = html.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return false;
  const style = window.getComputedStyle(html);
  if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
    return false;
  }
  return true;
}

function pickClickTarget(action: RuleAction): Element | null {
  const candidates = queryAll(action.selector).filter(elementVisible);
  for (const el of candidates) {
    const text = normalizeText(el);
    if (action.textExcludes?.some((ex) => text.includes(ex.toLowerCase()))) continue;
    if (isAcceptLabeled(text) && !action.textIncludes) continue;
    if (action.textIncludes && !text.includes(action.textIncludes.toLowerCase())) continue;
    if (isAcceptLabeled(text) && action.textIncludes) {
      // Still refuse pure accept labels even if somehow matched.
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
        // Hard safety: never click accept-all style controls.
        if (ACCEPT_BLOCKLIST.some((b) => text.includes(b) && !text.includes("reject"))) {
          return false;
        }
      }
      (el as HTMLElement).click();
      return true;
    }
    case "hide": {
      const els = queryAll(action.selector);
      for (const el of els) {
        (el as HTMLElement).style.setProperty("display", "none", "important");
        (el as HTMLElement).style.setProperty("visibility", "hidden", "important");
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
    if (ok) applied += 1;
    if (action.type === "click" && ok) {
      await sleep(150);
    }
  }
  return applied;
}

function scriptsMatch(includes: string[]): boolean {
  const scripts = Array.from(document.scripts ?? document.querySelectorAll("script"));
  return includes.some((needle) =>
    scripts.some((s) => ((s as HTMLScriptElement).src || "").toLowerCase().includes(needle.toLowerCase())),
  );
}

function iframesMatch(hosts: string[]): boolean {
  const frames = Array.from(document.querySelectorAll("iframe"));
  return hosts.some((host) =>
    frames.some((f) => ((f as HTMLIFrameElement).src || "").toLowerCase().includes(host.toLowerCase())),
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
  "[role='dialog']",
  "[aria-modal='true']",
];

export function findSuspectBannerRoot(): Element | null {
  for (const sel of BANNER_HINT_SELECTORS) {
    const el = queryAll(sel).find(elementVisible);
    if (el) return el;
  }
  return null;
}

export function sanitizeBannerSnippet(root: Element | null = findSuspectBannerRoot()): {
  snippet: string;
  textExcerpt: string;
} | null {
  if (!root) return null;
  const snippet = sanitizeNode(root, 0).slice(0, 12_000);
  const textExcerpt = normalizeText(root).slice(0, 1500);
  if (!snippet || snippet.length < 20) return null;
  return { snippet, textExcerpt };
}

export function looksLikeConsentUi(): boolean {
  if (findSuspectBannerRoot()) return true;
  const bodyText = (document.body?.innerText ?? "").toLowerCase().slice(0, 5000);
  return (
    bodyText.includes("cookie") &&
    (bodyText.includes("accept") || bodyText.includes("consent") || bodyText.includes("privacy"))
  );
}
