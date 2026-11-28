import { scanner } from "./firebase";
import { regexScan, merge, parseCustomRules, type Finding } from "./regex";
import { getStored, SETTINGS_KEY, DEFAULT_SETTINGS } from "./storage";

// Regex always runs; Gemini Nano adds what regex can't see (names, passwords in prose).
// If Nano isn't available the scan still works, and `ran` says so.
export async function scanText(text: string): Promise<{ findings: Finding[]; ran: string }> {
  let nano: Finding[] = [];
  let ran = "regex only (Nano unavailable)";
  try {
    await scanner.initializeDeviceModel?.();
    const r = await scanner.generateContent(`Find sensitive data in this text. Return every finding.\n\n${text}`);
    ran = String(r.response.inferenceSource);
    nano = (JSON.parse(r.response.text()).findings ?? []).map((f: Omit<Finding, "by">) => ({ ...f, by: "nano" as const }));
  } catch (e) {
    console.warn("Nano scan failed, using regex only:", e);
  }
  // Regex and your custom rules first, so they win on duplicates.
  const { rules } = parseCustomRules(getStored(SETTINGS_KEY, DEFAULT_SETTINGS).rules);
  return { findings: merge(regexScan(text, rules), nano), ran };
}
