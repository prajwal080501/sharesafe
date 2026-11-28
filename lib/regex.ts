export type Finding = { type: string; value: string; reason: string; by: "regex" | "nano" | "custom" };
const RULES: [string, RegExp][] = [
  ["EMAIL", /[\w.+-]+@[\w-]+\.[\w.]+/g],
  ["IP", /\b(?:\d{1,3}\.){3}\d{1,3}\b/g],
  ["PHONE", /(?<![\w-])\+\d{1,3}[\s-]?\d{4,5}[\s-]?\d{4,6}\b|(?<![\w-])\(?\d{3}\)?[\s-]\d{3}[\s-]\d{4}\b/g],
  ["API_KEY", /\b(?:sk|pk|rk)_(?:test|live)_[A-Za-z0-9]+\b|\bAKIA[0-9A-Z]{16}\b/g],
  ["TOKEN", /[?&](?:token|key|secret|access_token)=[^\s&]+/gi],
  ["UUID", /\b[0-9a-f]{8}-[0-9a-z]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi],
  // Rules with a capture group redact only the value: "password=[PASSWORD]", "user [USERNAME]".
  ["PASSWORD", /\b(?:password|passwd|pwd|pass)\s*[=:]\s*([^\s,;'"]+)/gi],
  // "user=bob" / "login: bob", or "user priya_m" when the handle looks like one (has _ . or a digit),
  // so plain prose like "user not found" isn't flagged.
  ["USERNAME", /\b(?:user(?:name)?|login)(?:\s*[=:]\s*([\w.-]{2,})|\s+([A-Za-z]*[_.\d][\w.-]*))/gi],
];
// Team-specific rules from Settings, one per line: a plain word or phrase (whole word,
// case-insensitive), or /regex/flags. Invalid lines are reported, not thrown.
export function parseCustomRules(src: string): { rules: RegExp[]; invalid: string[] } {
  const rules: RegExp[] = [];
  const invalid: string[] = [];
  for (const line of src.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const m = line.match(/^\/(.+)\/([a-z]*)$/);
    try {
      if (m) rules.push(new RegExp(m[1], m[2].includes("g") ? m[2] : m[2] + "g"));
      else rules.push(new RegExp(`(?<!\\w)${line.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\w)`, "gi"));
    } catch {
      invalid.push(line);
    }
  }
  return { rules, invalid };
}

export function regexScan(text: string, custom: RegExp[] = []): Finding[] {
  const hits = (re: RegExp) => [...text.matchAll(re)].map((m) => m.slice(1).find(Boolean) ?? m[0]);
  return [
    ...RULES.flatMap(([type, re]) => hits(re).map((value) => ({ type, value, reason: "pattern match", by: "regex" as const }))),
    ...custom.flatMap((re) => hits(re).map((value) => ({ type: "CUSTOM", value, reason: "your rule", by: "custom" as const }))),
  ].filter((f) => f.value.trim().length > 0); // an empty match would wipe the whole text on redaction
}
export function merge(a: Finding[], b: Finding[]): Finding[] {
  const key = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");
  const out: Finding[] = [];
  for (const f of [...a, ...b]) {
    const k = key(f.value);
    const i = out.findIndex((o) => key(o.value).includes(k) || k.includes(key(o.value)));
    if (i === -1) out.push(f);
    else if (k.length > key(out[i].value).length) out[i] = f; // keep the longer match
  }
  return out;
}