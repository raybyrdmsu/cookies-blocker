/** Shared types for rules packs and AI action plans. */

export type ActionType = "click" | "hide" | "remove" | "setAttribute" | "waitFor";

export interface RuleAction {
  type: ActionType;
  /** CSS selector for the target element. */
  selector: string;
  /** For setAttribute: attribute name. */
  attribute?: string;
  /** For setAttribute: attribute value. */
  value?: string;
  /** For waitFor: max wait in ms (default 2000). */
  timeoutMs?: number;
  /** Optional: only click if visible text matches (case-insensitive substring). */
  textIncludes?: string;
  /** Optional: skip click if text matches (guards against Accept buttons). */
  textExcludes?: string[];
}

export interface RuleMatch {
  /** Any of these CSS selectors present => candidate match. */
  selectors?: string[];
  /** Script src substrings that fingerprint a CMP. */
  scriptSrcIncludes?: string[];
  /** Iframe host substrings. */
  iframeHosts?: string[];
  /** Cookie name prefixes / exact names associated with the CMP. */
  cookieNames?: string[];
}

export interface Rule {
  id: string;
  cmp: string;
  description?: string;
  match: RuleMatch;
  /** Ordered actions to reject / minimize consent. */
  actions: RuleAction[];
  /** Optional post-cleanup: hide leftover overlays. */
  cleanup?: RuleAction[];
  priority?: number;
}

export interface RulesPack {
  version: string;
  updatedAt: string;
  rules: Rule[];
}

export interface ActionPlan {
  /** Suggested CMP name or "unknown". */
  cmp: string;
  confidence: number;
  actions: RuleAction[];
  cleanup?: RuleAction[];
  /** Optional sketch for promoting into a permanent rule. */
  proposedRule?: Partial<Rule>;
  notes?: string;
}

export interface AnalyzeRequest {
  hostname: string;
  /** Sanitized HTML snippet of the suspected consent UI. */
  snippet: string;
  /** Visible text excerpt for context. */
  textExcerpt?: string;
}

export interface AnalyzeResponse {
  plan: ActionPlan | null;
  error?: string;
}

export interface BlockEvent {
  id: string;
  hostname: string;
  url: string;
  via: string;
  at: string;
}

export interface ExtensionSettings {
  enabled: boolean;
  aiFallback: boolean;
  /** Persist successful AI/aggressive plans per hostname for next visit. */
  learnHosts: boolean;
  blockedCount: number;
  lastSyncAt: string | null;
  rulesVersion: string | null;
  workerBaseUrl: string;
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  enabled: true,
  aiFallback: false,
  learnHosts: true,
  blockedCount: 0,
  lastSyncAt: null,
  rulesVersion: null,
  workerBaseUrl: "http://127.0.0.1:8787",
};

/** Labels / phrases that indicate reject / minimize consent (multi-lingual). */
export const REJECT_LABEL_HINTS = [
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
  "rejeitar tudo",
] as const;

/** Labels that must never be clicked. */
export const ACCEPT_LABEL_BLOCKLIST = [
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
  "aceitar tudo",
] as const;

/** Topic words that often appear in consent copy (multi-lingual). */
export const CONSENT_TOPIC_HINTS = [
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
  "store cookies",
] as const;

export const ALLOWED_ACTION_TYPES: ActionType[] = [
  "click",
  "hide",
  "remove",
  "setAttribute",
  "waitFor",
];

export { BOOTSTRAP_RULES } from "./bootstrap-rules.js";
export { bumpVersion, mergePacks, mergeRules, sanitizeRuleId } from "./rules-merge.js";
