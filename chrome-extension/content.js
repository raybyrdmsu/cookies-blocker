(function() {
  "use strict";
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
  function sanitizeRuleId(raw) {
    return raw.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64);
  }
  const REJECT_LABEL_HINTS = [
    "reject all",
    "reject",
    "deny",
    "decline",
    "refuse",
    "necessary only",
    "essential only",
    "essentials only",
    "required only",
    "only necessary",
    "only essential",
    "only required",
    "save & exit",
    "save and exit",
    "confirm my choices",
    "confirm choices",
    "allow essential",
    "allow necessary",
    "disagree",
    "opt out",
    "opt-out",
    "no thanks",
    "manage preferences",
    // common non-English
    "ablehnen",
    "alles ablehnen",
    "nur notwendige",
    "refuser",
    "tout refuser",
    "refuser tout",
    "continuer sans accepter",
    "rechazar",
    "rechazar todo",
    "solo necesarias",
    "rifiuta",
    "rifiuta tutto",
    "solo necessari",
    "afwijzen",
    "alles afwijzen",
    "apenas necessárias",
    "rejeitar",
    "rejeitar tudo"
  ];
  const ACCEPT_LABEL_BLOCKLIST = [
    "accept all",
    "allow all",
    "agree and continue",
    "agree & continue",
    "i agree",
    "accept cookies",
    "allow cookies",
    "yes, i agree",
    "got it",
    "alle akzeptieren",
    "alles akzeptieren",
    "akzeptieren",
    "tout accepter",
    "accepter tout",
    "aceptar todo",
    "aceptar todas",
    "accetta tutto",
    "alles toestaan",
    "aceitar tudo"
  ];
  const CONSENT_TOPIC_HINTS = [
    "cookie",
    "cookies",
    "consent",
    "privacy",
    "gdpr",
    "tracking",
    "personal data",
    "datenschutz",
    "confidentialité",
    "privacidad",
    "privacybeleid",
    "politique de confidentialité",
    "we value your privacy",
    "we use cookies",
    "uses cookies",
    "store cookies"
  ];
  const ACCEPT_BLOCKLIST = ACCEPT_LABEL_BLOCKLIST.map((s) => s.toLowerCase());
  const REJECT_HINTS = [...REJECT_LABEL_HINTS].map((s) => s.toLowerCase());
  const TOPIC_HINTS = [...CONSENT_TOPIC_HINTS].map((s) => s.toLowerCase());
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  function normalizeText(el) {
    return (el.textContent ?? "").replace(/\s+/g, " ").trim().toLowerCase();
  }
  function isAcceptLabeled(text) {
    return ACCEPT_BLOCKLIST.some((blocked) => text.includes(blocked));
  }
  function deepQueryAll(selector, root = document) {
    const out = [];
    const visit = (node) => {
      try {
        out.push(...Array.from(node.querySelectorAll(selector)));
      } catch {
      }
      let els = [];
      try {
        if ("querySelectorAll" in node) {
          els = Array.from(node.querySelectorAll("*"));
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
  function queryAll(selector, root = document) {
    return deepQueryAll(selector, root);
  }
  function elementVisible(el) {
    const html = el;
    if (!html.getBoundingClientRect) return true;
    const rect = html.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return false;
    try {
      const style = window.getComputedStyle(html);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
        return false;
      }
    } catch {
    }
    return true;
  }
  function dispatchClick(el) {
    const html = el;
    try {
      html.focus?.();
    } catch {
    }
    html.click();
    const MouseEvt = window.MouseEvent || globalThis.MouseEvent;
    if (MouseEvt) {
      for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
        html.dispatchEvent(
          new MouseEvt(type, { bubbles: true, cancelable: true, view: window, buttons: 1 })
        );
      }
    }
  }
  function pickClickTarget(action) {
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
  async function waitForSelector(selector, timeoutMs) {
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
  async function applyAction(action) {
    switch (action.type) {
      case "waitFor": {
        const el = await waitForSelector(action.selector, action.timeoutMs ?? 2e3);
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
          el.style.setProperty("display", "none", "important");
          el.style.setProperty("visibility", "hidden", "important");
          el.style.setProperty("pointer-events", "none", "important");
          el.setAttribute("aria-hidden", "true");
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
            el.style.cssText += action.value;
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
  async function applyActions(actions) {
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
  function scriptsMatch(includes) {
    const scripts = Array.from(document.scripts ?? document.querySelectorAll("script"));
    return includes.some(
      (needle) => scripts.some(
        (s) => (s.src || "").toLowerCase().includes(needle.toLowerCase())
      )
    );
  }
  function iframesMatch(hosts) {
    const frames = Array.from(document.querySelectorAll("iframe"));
    return hosts.some(
      (host) => frames.some(
        (f) => (f.src || "").toLowerCase().includes(host.toLowerCase())
      )
    );
  }
  function selectorsMatch(selectors) {
    return selectors.some((sel) => queryAll(sel).some(elementVisible));
  }
  function ruleMatches(rule) {
    const m = rule.match;
    if (m.selectors?.length && selectorsMatch(m.selectors)) return true;
    if (m.scriptSrcIncludes?.length && scriptsMatch(m.scriptSrcIncludes)) return true;
    if (m.iframeHosts?.length && iframesMatch(m.iframeHosts)) return true;
    return false;
  }
  function findMatchingRules(pack) {
    return pack.rules.filter(ruleMatches).sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  }
  async function applyRule(rule) {
    const applied = await applyActions(rule.actions);
    if (rule.cleanup?.length) {
      await applyActions(rule.cleanup);
    }
    return applied > 0;
  }
  async function applyPlan(plan) {
    const applied = await applyActions(plan.actions);
    if (plan.cleanup?.length) {
      await applyActions(plan.cleanup);
    }
    return applied > 0;
  }
  const KEEP_ATTRS = /* @__PURE__ */ new Set([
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
    "data-testid"
  ]);
  function sanitizeNode(node, depth) {
    if (depth > 8) return "";
    if (node.nodeType === Node.TEXT_NODE) {
      const t = (node.textContent ?? "").replace(/\s+/g, " ").trim();
      return t ? t.slice(0, 200) : "";
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const el = node;
    const tag = el.tagName.toLowerCase();
    if (["script", "style", "noscript", "svg", "img", "video", "iframe"].includes(tag)) {
      return `<${tag}/>`;
    }
    const attrs = [];
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (KEEP_ATTRS.has(name) || name.startsWith("aria-")) {
        attrs.push(`${name}="${attr.value.slice(0, 120).replace(/"/g, "'")}"`);
      }
    }
    const children = Array.from(el.childNodes).slice(0, 40).map((c) => sanitizeNode(c, depth + 1)).join("");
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
    "[aria-modal='true']"
  ];
  function isFixedOrSticky(el) {
    try {
      const style = window.getComputedStyle(el);
      return style.position === "fixed" || style.position === "sticky";
    } catch {
      return false;
    }
  }
  function zIndexOf(el) {
    try {
      const z = Number.parseInt(window.getComputedStyle(el).zIndex || "0", 10);
      return Number.isFinite(z) ? z : 0;
    } catch {
      return 0;
    }
  }
  function hasAcceptAndReject(root) {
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
  function detectConsentOverlay() {
    const pool = /* @__PURE__ */ new Set();
    for (const sel of BANNER_HINT_SELECTORS) {
      for (const el of queryAll(sel).filter(elementVisible)) pool.add(el);
    }
    for (const el of Array.from(document.body?.querySelectorAll("div,section,aside,dialog,form") ?? [])) {
      if (!elementVisible(el)) continue;
      if (!isFixedOrSticky(el) && zIndexOf(el) < 1e3) continue;
      pool.add(el);
    }
    let best = null;
    for (const root of pool) {
      const text = normalizeText(root);
      if (text.length < 20 || text.length > 6e3) continue;
      const reasons = [];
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
      const idClass = `${root.id} ${root.className || ""}`.toLowerCase();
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
  function findSuspectBannerRoot() {
    const dynamic = detectConsentOverlay();
    if (dynamic) return dynamic.root;
    for (const sel of BANNER_HINT_SELECTORS) {
      const el = queryAll(sel).find(elementVisible);
      if (el) return el;
    }
    return null;
  }
  function sanitizeBannerSnippet(root = findSuspectBannerRoot(), opts) {
    if (root) {
      const snippet2 = sanitizeNode(root, 0).slice(0, 12e3);
      const textExcerpt2 = normalizeText(root).slice(0, 1500);
      if (snippet2 && snippet2.length >= 20) return { snippet: snippet2, textExcerpt: textExcerpt2 };
    }
    if (!opts?.allowBodyFallback || !document.body) return null;
    const fixed = Array.from(document.body.querySelectorAll("div,section,aside,form")).filter(elementVisible).filter((el) => {
      const t = normalizeText(el);
      return t.length > 40 && t.length < 2500 && (t.includes("cookie") || t.includes("consent") || t.includes("privacy"));
    }).slice(0, 3);
    if (fixed.length) {
      const snippet2 = fixed.map((el) => sanitizeNode(el, 0)).join("\n").slice(0, 12e3);
      const textExcerpt2 = fixed.map((el) => normalizeText(el)).join(" ").slice(0, 1500);
      return { snippet: snippet2, textExcerpt: textExcerpt2 };
    }
    const snippet = sanitizeNode(document.body, 0).slice(0, 12e3);
    const textExcerpt = (document.body.innerText || "").replace(/\s+/g, " ").trim().slice(0, 1500);
    if (!snippet || snippet.length < 20) return null;
    return { snippet, textExcerpt };
  }
  function looksLikeConsentUi() {
    const overlay = detectConsentOverlay();
    if (overlay && overlay.score >= 35) return true;
    const bodyText = (document.body?.innerText ?? "").toLowerCase().slice(0, 8e3);
    const topic = TOPIC_HINTS.some((t) => bodyText.includes(t));
    const action = bodyText.includes("accept") || bodyText.includes("reject") || bodyText.includes("agree") || REJECT_HINTS.some((h) => bodyText.includes(h));
    return topic && action;
  }
  function clickableCandidates(root = document) {
    const sels = [
      "button",
      "a",
      "[role='button']",
      "input[type='button']",
      "input[type='submit']",
      "[onclick]"
    ];
    const set = /* @__PURE__ */ new Set();
    for (const sel of sels) {
      for (const el of queryAll(sel, root)) {
        if (elementVisible(el)) set.add(el);
      }
    }
    return Array.from(set);
  }
  function scoreRejectLabel(text) {
    if (!text || isAcceptLabeled(text)) return -1;
    let best = -1;
    for (const hint of REJECT_HINTS) {
      if (text === hint) best = Math.max(best, 100);
      else if (text.includes(hint)) best = Math.max(best, 50 + hint.length);
    }
    return best;
  }
  function aggressiveRejectByLabel() {
    const root = findSuspectBannerRoot() ?? document;
    const candidates = clickableCandidates(root instanceof Element ? root : document).map((el) => ({ el, score: scoreRejectLabel(normalizeText(el)) })).filter((c) => c.score >= 0).sort((a, b) => b.score - a.score);
    if (!candidates.length) return false;
    dispatchClick(candidates[0].el);
    return true;
  }
  function forceHideConsentChrome() {
    const sels = [
      ...BANNER_HINT_SELECTORS,
      "[class*='overlay' i]",
      "[class*='backdrop' i]",
      ".onetrust-pc-dark-filter",
      "#onetrust-consent-sdk"
    ];
    let hid = 0;
    for (const sel of sels) {
      for (const el of queryAll(sel).filter(elementVisible)) {
        const text = normalizeText(el);
        if (text.includes("cookie") || text.includes("consent") || text.includes("privacy") || sel.includes("onetrust") || sel.includes("cookie") || sel.includes("consent")) {
          el.style.setProperty("display", "none", "important");
          el.style.setProperty("visibility", "hidden", "important");
          el.style.setProperty("pointer-events", "none", "important");
          hid += 1;
        }
      }
    }
    document.documentElement.style.setProperty("overflow", "auto", "important");
    document.body?.style.setProperty("overflow", "auto", "important");
    return hid > 0;
  }
  async function runAggressivePass() {
    const clicked = aggressiveRejectByLabel();
    if (clicked) await sleep(250);
    const hid = forceHideConsentChrome();
    return clicked || hid;
  }
  function cssEscapeIdent(value) {
    if (typeof CSS !== "undefined" && typeof CSS.escape === "function") return CSS.escape(value);
    return value.replace(/[^a-zA-Z0-9_-]/g, "\\$&");
  }
  function buildDynamicRule(opts) {
    const overlay = opts.overlay ?? detectConsentOverlay();
    const root = overlay?.root ?? null;
    const matchSelectors = [];
    if (root) {
      if (root.id) matchSelectors.push(`#${cssEscapeIdent(root.id)}`);
      const classes = Array.from(root.classList).filter((c) => c && c.length < 40).slice(0, 3);
      if (classes.length) {
        matchSelectors.push(classes.map((c) => `.${cssEscapeIdent(c)}`).join(""));
      }
      const role = root.getAttribute("role");
      if (role) matchSelectors.push(`[role='${role}']`);
    }
    if (!matchSelectors.length) {
      matchSelectors.push(
        "[aria-label*='cookie' i]",
        "[class*='cookie' i]",
        "[id*='cookie' i]",
        "[role='dialog']"
      );
    }
    const rejectHint = opts.plan?.actions?.find((a) => a.type === "click" && a.textIncludes)?.textIncludes || "reject";
    const actions = opts.plan?.actions?.length && opts.plan.actions.length ? opts.plan.actions : [
      {
        type: "click",
        selector: "button, a[role='button'], [role='button'], input[type='button']",
        textIncludes: rejectHint,
        textExcludes: ["accept", "allow all", "agree"]
      },
      {
        type: "click",
        selector: "button, a[role='button'], [role='button']",
        textIncludes: "essential only",
        textExcludes: ["accept all"]
      }
    ];
    const cleanup = opts.plan?.cleanup?.length && opts.plan.cleanup.length ? opts.plan.cleanup : matchSelectors.slice(0, 2).map((selector) => ({ type: "hide", selector }));
    const host = sanitizeRuleId(opts.hostname || "local") || "local";
    const via = sanitizeRuleId(opts.via || "dynamic") || "dynamic";
    return {
      id: `dyn-${host}-${via}`,
      cmp: opts.plan?.cmp || "dynamic",
      description: `Auto-learned on ${opts.hostname} via ${opts.via}`,
      priority: 60,
      match: { selectors: matchSelectors },
      actions,
      cleanup
    };
  }
  const AI_HOST_COOLDOWN_MS = 45e3;
  const FORCE_EVENT = "cookie-consent-blocker:force";
  const aiAttemptedHosts = /* @__PURE__ */ new Map();
  let running = false;
  let handled = false;
  async function loadRulesFromStorage() {
    try {
      const stored = await chrome.storage.local.get(["rulesPack"]);
      if (stored.rulesPack && typeof stored.rulesPack === "object") {
        return stored.rulesPack;
      }
    } catch {
    }
    return BOOTSTRAP_RULES;
  }
  async function getFlags() {
    try {
      const { settings } = await chrome.storage.sync.get("settings");
      if (settings && typeof settings === "object") {
        const s = settings;
        return {
          enabled: s.enabled !== false,
          aiFallback: Boolean(s.aiFallback),
          learnHosts: s.learnHosts !== false
        };
      }
    } catch {
    }
    return { enabled: true, aiFallback: false, learnHosts: true };
  }
  async function loadHostPlan(hostname) {
    try {
      const { hostPlans } = await chrome.storage.local.get("hostPlans");
      const map = hostPlans || {};
      return map[hostname] ?? null;
    } catch {
      return null;
    }
  }
  async function saveHostPlan(hostname, plan) {
    try {
      const { hostPlans } = await chrome.storage.local.get("hostPlans");
      const map = { ...hostPlans || {}, [hostname]: plan };
      await chrome.storage.local.set({ hostPlans: map });
    } catch {
    }
  }
  function eventHostname() {
    if (location.protocol === "chrome-extension:") return "test-banner";
    return location.hostname || "unknown";
  }
  async function recordBlock(via) {
    try {
      await chrome.runtime.sendMessage({
        type: "BLOCKED",
        event: {
          hostname: eventHostname(),
          url: location.href,
          via: via || "unknown",
          at: (/* @__PURE__ */ new Date()).toISOString()
        }
      });
    } catch {
    }
  }
  async function promoteLearnedRule(via, plan, learnHosts) {
    if (!learnHosts) return;
    if (via.startsWith("rule:") && !via.includes("dyn-") && !via.includes("generic")) return;
    if (via === "learned-host") return;
    const overlay = detectConsentOverlay();
    const rule = buildDynamicRule({
      hostname: location.hostname || "local",
      via,
      plan,
      overlay
    });
    if (!rule) return;
    try {
      await chrome.runtime.sendMessage({ type: "PROMOTE_RULE", rule });
    } catch {
    }
  }
  async function requestAiPlan(force = false) {
    const host = location.hostname || "local";
    if (!force) {
      const last = aiAttemptedHosts.get(host) ?? 0;
      if (Date.now() - last < AI_HOST_COOLDOWN_MS) {
        return { ok: false, error: "AI cooldown — use Block on this page" };
      }
    }
    aiAttemptedHosts.set(host, Date.now());
    const overlay = detectConsentOverlay();
    const sanitized = sanitizeBannerSnippet(overlay?.root ?? null, {
      allowBodyFallback: force || Boolean(overlay)
    });
    if (!sanitized) {
      return { ok: false, error: "No banner HTML found to send to AI" };
    }
    try {
      const response = await chrome.runtime.sendMessage({
        type: "ANALYZE",
        payload: {
          hostname: host,
          snippet: sanitized.snippet,
          textExcerpt: sanitized.textExcerpt
        },
        force
      });
      if (!response?.ok || !response.plan) {
        return {
          ok: false,
          error: response?.error || "AI returned no plan (is the Worker running?)"
        };
      }
      const applied = await applyPlan(response.plan);
      return applied ? { ok: true, plan: response.plan } : { ok: false, error: "AI plan returned but actions did not match the page" };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "AI request failed"
      };
    }
  }
  async function tryHandle(force = false) {
    if (running) return { ok: false, error: "already running" };
    if (handled && !force) return { ok: true, via: "cached" };
    running = true;
    let success = false;
    let via = "";
    let error;
    let score;
    try {
      const { enabled, aiFallback, learnHosts } = await getFlags();
      if (!enabled) return { ok: false, error: "Extension disabled in popup" };
      const host = location.hostname || "local";
      const overlay = detectConsentOverlay();
      score = overlay?.score;
      const suspicious = Boolean(overlay) || looksLikeConsentUi() || force;
      const rulesPack = await loadRulesFromStorage();
      for (const rule of findMatchingRules(rulesPack)) {
        if (rule.id === "generic-cookie-banner" && !suspicious) continue;
        if (await applyRule(rule)) {
          success = true;
          via = `rule:${rule.id}`;
          break;
        }
      }
      if (!success && learnHosts) {
        const learned = await loadHostPlan(host);
        if (learned?.actions?.length) {
          if (await applyPlan(learned)) {
            success = true;
            via = "learned-host";
          }
        }
      }
      let learnedPlan = null;
      if (!success && suspicious || success) {
        const agg = await runAggressivePass();
        if (!success && agg) {
          success = true;
          via = `dynamic:${overlay?.reasons?.slice(0, 3).join("+") || "heuristic"}`;
          learnedPlan = {
            cmp: "dynamic",
            confidence: Math.min(1, (overlay?.score ?? 40) / 100),
            actions: [
              {
                type: "click",
                selector: "button, a[role='button'], [role='button']",
                textIncludes: "reject",
                textExcludes: ["accept"]
              }
            ],
            cleanup: [
              {
                type: "hide",
                selector: "[role='dialog'], [aria-modal='true'], [class*='cookie' i], [id*='cookie' i]"
              }
            ]
          };
          if (learnHosts) await saveHostPlan(host, learnedPlan);
        }
      }
      const shouldAskAi = !success && aiFallback && (force || overlay && overlay.score >= 45 || looksLikeConsentUi());
      if (shouldAskAi) {
        const ai = await requestAiPlan(force);
        if (ai.ok && ai.plan) {
          success = true;
          via = "ai";
          learnedPlan = ai.plan;
          await runAggressivePass();
          if (learnHosts) await saveHostPlan(host, ai.plan);
        } else {
          error = ai.error;
        }
      } else if (!success && !aiFallback && force) {
        error = "Turn on AI fallback + run Worker for unknown banners";
      } else if (!success && !suspicious && force) {
        error = "No consent-like overlay scored on this page";
      }
      if (success) {
        handled = true;
        await recordBlock(via);
        await promoteLearnedRule(via, learnedPlan, learnHosts);
        const statusEl = document.getElementById("status");
        if (statusEl && location.protocol === "chrome-extension:") {
          statusEl.textContent = `Blocked via ${via}.`;
        }
      }
      return { ok: success, via, error, score };
    } finally {
      running = false;
    }
  }
  function startObserver() {
    let debounce;
    const schedule = () => {
      if (handled) return;
      window.clearTimeout(debounce);
      debounce = window.setTimeout(() => void tryHandle(false), 200);
    };
    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true
    });
    void tryHandle(false);
    for (const ms of [400, 1200, 2500, 5e3, 9e3, 15e3]) {
      window.setTimeout(() => void tryHandle(false), ms);
    }
  }
  if (window.__cookieConsentBlockerInjected) {
    window.dispatchEvent(new CustomEvent(FORCE_EVENT));
  } else {
    window.__cookieConsentBlockerInjected = true;
    window.addEventListener(FORCE_EVENT, () => {
      handled = false;
      void tryHandle(true);
    });
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message?.type === "FORCE_BLOCK") {
        handled = false;
        void tryHandle(true).then((result) => sendResponse(result));
        return true;
      }
      return false;
    });
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", startObserver, { once: true });
    } else {
      startObserver();
    }
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && (changes.rulesPack || changes.hostPlans) || area === "sync" && changes.settings) {
        handled = false;
        void tryHandle(true);
      }
    });
  }
})();
//# sourceMappingURL=content.js.map
