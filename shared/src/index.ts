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

export interface ExtensionSettings {
  enabled: boolean;
  aiFallback: boolean;
  blockedCount: number;
  lastSyncAt: string | null;
  rulesVersion: string | null;
  workerBaseUrl: string;
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  enabled: true,
  aiFallback: false,
  blockedCount: 0,
  lastSyncAt: null,
  rulesVersion: null,
  workerBaseUrl: "http://127.0.0.1:8787",
};

/** Labels / phrases that indicate reject / minimize consent. */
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
] as const;

export const ALLOWED_ACTION_TYPES: ActionType[] = [
  "click",
  "hide",
  "remove",
  "setAttribute",
  "waitFor",
];

export { BOOTSTRAP_RULES } from "./bootstrap-rules.js";
