import type { Rule, RulesPack } from "./index.js";

/** Merge rule lists; later entries with the same id win. */
export function mergeRules(...lists: Rule[][]): Rule[] {
  const map = new Map<string, Rule>();
  for (const list of lists) {
    for (const rule of list) {
      if (!rule?.id) continue;
      map.set(rule.id, rule);
    }
  }
  return Array.from(map.values()).sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
}

export function mergePacks(base: RulesPack, extraRules: Rule[]): RulesPack {
  return {
    version: bumpVersion(base.version),
    updatedAt: new Date().toISOString(),
    rules: mergeRules(base.rules, extraRules),
  };
}

export function bumpVersion(version: string): string {
  // Prefer semantic-ish bump of trailing number: 0.1.0 -> 0.1.1, else append timestamp.
  const m = version.match(/^(.*?)(\d+)$/);
  if (m) return `${m[1]}${Number(m[2]) + 1}`;
  return `${version}+${Date.now()}`;
}

export function sanitizeRuleId(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}
