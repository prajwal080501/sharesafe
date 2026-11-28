import { scanner } from "./firebase";
import { regexScan, merge, type Finding } from "./regex";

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
  // regex first, so it wins on duplicates
  return { findings: merge(regexScan(text), nano), ran };
}
