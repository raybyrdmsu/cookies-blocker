import type { RulesPack } from "./index.js";

/** Bundled offline-first rules for major CMPs. */
export const BOOTSTRAP_RULES: RulesPack = {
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
          "#ot-sdk-btn",
        ],
        scriptSrcIncludes: ["cdn.cookielaw.org", "onetrust.com", "cookiepro.com"],
      },
      actions: [
        {
          type: "click",
          selector: "#onetrust-reject-all-handler, button#onetrust-reject-all-handler",
          textExcludes: ["accept"],
        },
        {
          type: "click",
          selector:
            "button.ot-pc-refuse-all-handler, #reject-all-handler, .ot-pc-refuse-all-handler",
          textExcludes: ["accept"],
        },
        {
          type: "click",
          selector:
            "#onetrust-pc-btn-handler, button#onetrust-pc-btn-handler, .ot-sdk-show-settings",
        },
        {
          type: "waitFor",
          selector: "#onetrust-pc-sdk, #ot-pc-content",
          timeoutMs: 2500,
        },
        {
          type: "click",
          selector:
            "#onetrust-pc-sdk .ot-pc-refuse-all-handler, #onetrust-pc-sdk button[id*='reject'], #accept-recommended-container button.reject-all",
          textExcludes: ["accept all", "allow all"],
        },
      ],
      cleanup: [
        {
          type: "hide",
          selector:
            "#onetrust-banner-sdk, #onetrust-consent-sdk, .onetrust-pc-dark-filter, #ot-sdk-btn-floating",
        },
        {
          type: "setAttribute",
          selector: "body",
          attribute: "style",
          value: "overflow: auto !important;",
        },
      ],
    },
    {
      id: "cookiebot",
      cmp: "cookiebot",
      description: "Cookiebot by Usercentrics",
      priority: 95,
      match: {
        selectors: ["#CybotCookiebotDialog", "#CookiebotWidget", ".CybotCookiebotDialogBody"],
        scriptSrcIncludes: ["consent.cookiebot.com", "cookiebot.com"],
      },
      actions: [
        {
          type: "click",
          selector:
            "#CybotCookiebotDialogBodyButtonDecline, #CybotCookiebotDialogBodyLevelButtonLevelOptinAllowallSelection",
          textExcludes: ["accept all"],
        },
        {
          type: "click",
          selector:
            "button[id*='CybotCookiebotDialogBodyButtonDecline'], #CybotCookiebotDialogBodyLevelButtonDecline",
        },
      ],
      cleanup: [
        {
          type: "hide",
          selector: "#CybotCookiebotDialog, #CybotCookiebotDialogBodyUnderlay",
        },
      ],
    },
    {
      id: "quantcast",
      cmp: "quantcast",
      description: "Quantcast Choice",
      priority: 90,
      match: {
        selectors: [".qc-cmp2-container", "#qc-cmp2-ui", ".qc-cmp-cleanslate"],
        scriptSrcIncludes: ["quantcast.mgr.consensu.org", "quantcast.com/choice"],
      },
      actions: [
        {
          type: "click",
          selector: "button[mode='secondary'], .qc-cmp2-summary-buttons button[mode='secondary']",
          textIncludes: "reject",
        },
        {
          type: "click",
          selector: ".qc-cmp2-summary-buttons button",
          textIncludes: "reject",
          textExcludes: ["agree", "accept"],
        },
        {
          type: "click",
          selector: ".qc-cmp2-summary-buttons button",
          textIncludes: "more options",
        },
        {
          type: "waitFor",
          selector: ".qc-cmp2-buttons-desktop, .qc-cmp2-footer",
          timeoutMs: 2000,
        },
        {
          type: "click",
          selector: "button[mode='secondary']",
          textIncludes: "reject",
        },
      ],
      cleanup: [
        {
          type: "hide",
          selector: ".qc-cmp2-container, .qc-cmp-cleanslate, #qc-cmp2-main",
        },
      ],
    },
    {
      id: "didomi",
      cmp: "didomi",
      description: "Didomi consent notice",
      priority: 90,
      match: {
        selectors: ["#didomi-host", ".didomi-notice-banner", "#didomi-notice"],
        scriptSrcIncludes: ["sdk.privacy-center.org", "didomi.io"],
      },
      actions: [
        {
          type: "click",
          selector:
            "#didomi-notice-disagree-button, button#didomi-notice-disagree-button, .didomi-continue-without-agreeing",
        },
        {
          type: "click",
          selector: "button[aria-label*='Disagree'], button[aria-label*='Refuse']",
        },
      ],
      cleanup: [
        {
          type: "hide",
          selector: "#didomi-host, .didomi-popup-backdrop, #didomi-notice",
        },
      ],
    },
    {
      id: "trustarc",
      cmp: "trustarc",
      description: "TrustArc / TRUSTe",
      priority: 85,
      match: {
        selectors: ["#truste-consent-track", ".truste_overlay", "#trustarc-banner-overlay"],
        scriptSrcIncludes: ["consent.trustarc.com", "trustarc.com"],
      },
      actions: [
        {
          type: "click",
          selector:
            "a.required, .trustarc-reject-btn, #truste-consent-required, button.trustarc-agree-btn.reject",
          textExcludes: ["accept all"],
        },
        {
          type: "click",
          selector: "#truste-consent-buttons button, .pdynamicbutton a",
          textIncludes: "required",
        },
        {
          type: "click",
          selector: "#truste-consent-buttons button, .pdynamicbutton a",
          textIncludes: "reject",
        },
      ],
      cleanup: [
        {
          type: "hide",
          selector:
            "#truste-consent-track, .truste_overlay, .truste_box_overlay, #trustarc-banner-overlay",
        },
      ],
    },
    {
      id: "complianz",
      cmp: "complianz",
      description: "Complianz (WordPress)",
      priority: 80,
      match: {
        selectors: [".cmplz-cookiebanner", "#cmplz-cookiebanner-container", ".cmplz-consent-bar"],
        scriptSrcIncludes: ["complianz"],
      },
      actions: [
        {
          type: "click",
          selector: ".cmplz-btn.cmplz-deny, button.cmplz-deny, .cmplz-deny",
        },
        {
          type: "click",
          selector: ".cmplz-btn.cmplz-necessary, button.cmplz-necessary",
        },
      ],
      cleanup: [
        {
          type: "hide",
          selector: ".cmplz-cookiebanner, #cmplz-cookiebanner-container, .cmplz-blocked-content-notice",
        },
      ],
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
          ".cookie-notice",
        ],
      },
      actions: [
        {
          type: "click",
          selector:
            "button, a[role='button'], [role='button']",
          textIncludes: "reject all",
          textExcludes: ["accept"],
        },
        {
          type: "click",
          selector: "button, a[role='button'], [role='button']",
          textIncludes: "reject",
          textExcludes: ["accept"],
        },
        {
          type: "click",
          selector: "button, a[role='button'], [role='button']",
          textIncludes: "decline",
          textExcludes: ["accept"],
        },
        {
          type: "click",
          selector: "button, a[role='button'], [role='button']",
          textIncludes: "necessary only",
          textExcludes: ["accept all"],
        },
        {
          type: "click",
          selector: "button, a[role='button'], [role='button']",
          textIncludes: "essential only",
          textExcludes: ["accept all"],
        },
        {
          type: "click",
          selector: "button, a[role='button'], [role='button']",
          textIncludes: "deny",
          textExcludes: ["accept"],
        },
      ],
      cleanup: [
        {
          type: "hide",
          selector:
            "[class*='cookie-banner' i], [class*='cookie-consent' i], [class*='consent-banner' i], #cookie-banner, #cookieConsent, .cookie-notice",
        },
      ],
    },
  ],
};
