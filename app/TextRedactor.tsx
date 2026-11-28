"use client";
import { useState } from "react";
import { CircleCheck, FileText, Loader2, ScanSearch, ShieldCheck, Sparkles } from "lucide-react";
import { writer } from "@/lib/firebase";
import { scanText } from "@/lib/scan";
import type { Finding } from "@/lib/regex";
import type { Issue } from "@/lib/format";
import { addToHistory } from "@/lib/storage";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Where, Source, Ran, Meter, CopyButton, Notice, NanoNotice, bytes, useOnline } from "./ui";
import ShareActions from "./ShareActions";

const SAMPLE = `2026-11-28 10:42:03 ERROR [checkout-service] Payment failed for user rahul.sharma@example.com
2026-11-28 10:42:03 DEBUG Connecting to db host 192.168.1.42:5432 as admin
2026-11-28 10:42:04 DEBUG Using STRIPE key sk_live_FAKE9xQ2mN7pL4vR8tY1
2026-11-28 10:42:05 WARN  Retrying webhook to https://api.example.com/hooks?token=abc123FAKE
2026-11-28 10:42:06 INFO  Customer Priya Mehta called support from +91 98765 43210
2026-11-28 10:42:07 ERROR password=Hunter2Fake! rejected for user priya_m`;

const PROMPT = `You are a senior engineer. Turn this redacted log into a GitHub issue.
Return JSON: {"title": string, "body": markdown string with Summary, Steps to reproduce, Expected vs Actual, Logs, "labels": string[]}.
Keep placeholders like [EMAIL] exactly as they are.

`;

// Plain-language versions of the errors people actually hit.
function friendlyCloudError(msg: string) {
  if (/app.?check/i.test(msg)) return "App Check rejected this browser. On localhost, register the debug token printed in the console under Firebase → App Check.";
  if (/quota|429|exhausted/i.test(msg)) return "The cloud model is over its quota right now. Wait a minute and try again.";
  if (/failed to fetch|network|offline/i.test(msg)) return "Couldn't reach the cloud. Check your connection and try again.";
  return msg;
}

export default function TextRedactor() {
  const online = useOnline();
  const [text, setText] = useState(SAMPLE);
  const [out, setOut] = useState<Finding[] | null>(null);
  const [src, setSrc] = useState("");
  const [masked, setMasked] = useState<Record<number, boolean>>({});
  const [consent, setConsent] = useState(false);
  const [issue, setIssue] = useState<Issue | null>(null);
  const [cloudSrc, setCloudSrc] = useState("");
  const [sent, setSent] = useState<string | null>(null); // exact payload that went to the cloud
  const [busy, setBusy] = useState<"" | "scan" | "write">("");
  const [err, setErr] = useState("");
  const [cloudErr, setCloudErr] = useState("");
  const [dialog, setDialog] = useState<"" | "consent" | "issue">("");

  function redacted() {
    let t = text;
    out?.forEach((f, i) => {
      if (masked[i]) t = t.split(f.value).join(`[${f.type}]`);
    });
    return t;
  }

  function resetCloud() {
    setConsent(false); // the preview changed, so consent must be given again
    setIssue(null);
    setCloudSrc("");
    setSent(null);
  }

  async function scan() {
    setBusy("scan");
    setErr("");
    try {
      const { findings, ran } = await scanText(text);
      setSrc(ran);
      setOut(findings);
      setMasked(Object.fromEntries(findings.map((_, i) => [i, true])));
      resetCloud();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy("");
    }
  }

  async function writeIssue() {
    setBusy("write");
    setCloudErr("");
    try {
      // The only thing that ever leaves the device: redacted(), never `text`.
      const payload = PROMPT + redacted();
      const r = await writer.generateContent(payload);
      setSent(payload);
      setCloudSrc(String(r.response.inferenceSource));
      // responseSchema on the writer returns plain JSON; fence-stripping is just a safety net
      const result: Issue = JSON.parse(r.response.text().replace(/```json|```/g, "").trim());
      if (!result?.title || !result?.body) throw new Error("The model returned an incomplete issue.");
      setIssue(result);
      addToHistory(result, redacted()); // redacted text only, never the raw log
      setDialog("issue");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setCloudErr(friendlyCloudError(msg));
    } finally {
      setBusy("");
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { setText(String(reader.result)); setOut(null); resetCloud(); };
    reader.readAsText(file);
  }


  const total = out?.length ?? 0;
  const maskedCount = out?.filter((_, i) => masked[i]).length ?? 0;
  // Verified, not assumed: count masked secrets that appear in the payload actually sent.
  const leaksIn = (payload: string) => out?.filter((f, i) => masked[i] && payload.includes(f.value)).length ?? 0;
  const preview = out ? redacted() : "";

  return (
    <div className="space-y-3">
      <div className="grid lg:grid-cols-2 gap-4">
        {/* Left: the original, which never leaves the device */}
        <section className="rounded-xl border bg-card flex flex-col">
          <header className="flex items-center gap-2 px-4 h-12 border-b">
            <FileText className="size-4 text-muted-foreground" />
            <h3 className="text-sm font-medium flex-1">Original log</h3>
            <Where at="device" />
          </header>
          <div className="p-4 flex-1 flex flex-col gap-3" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
            <textarea
              className="flex-1 min-h-64 w-full resize-none rounded-lg bg-background/60 border p-3 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring/40"
              value={text}
              spellCheck={false}
              onChange={(e) => { setText(e.target.value); setOut(null); resetCloud(); }}
            />
            <div className="flex items-center gap-3 flex-wrap">
              <Button onClick={scan} disabled={!!busy || !text.trim()}>
                {busy === "scan" ? <Loader2 className="animate-spin" /> : <ScanSearch />}
                {busy === "scan" ? "Scanning on device…" : "Scan on device"}
              </Button>
              <Ran src={src} />
              {!src && !busy && <span className="text-xs text-muted-foreground">Paste a log or drop a .log / .txt file</span>}
            </div>
          </div>
        </section>

        {/* Right: what would be shared */}
        <section className="rounded-xl border bg-card flex flex-col">
          <header className="flex items-center gap-2 px-4 h-12 border-b">
            <ShieldCheck className="size-4 text-emerald-400" />
            <h3 className="text-sm font-medium flex-1">Redacted: what can be shared</h3>
            {out && <Badge variant="secondary" className="tabular-nums">{maskedCount}/{total} hidden</Badge>}
          </header>

          {!out ? (
            <div className="flex-1 grid place-items-center p-8 text-center">
              <div className="space-y-2 max-w-xs">
                <ScanSearch className="size-8 mx-auto text-muted-foreground/60" />
                <p className="text-sm text-muted-foreground">Scan the log to see which secrets get hidden. Nothing leaves your device.</p>
              </div>
            </div>
          ) : (
            <div className="p-4 flex-1 flex flex-col gap-3 animate-in fade-in duration-300">
              <NanoNotice src={src} />
              {total === 0 ? (
                <div className="flex gap-2 items-start rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm">
                  <CircleCheck className="size-4 text-emerald-300 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-emerald-200">No secrets found</p>
                    <p className="text-xs text-muted-foreground">Nothing matched the built-in rules{src.startsWith("regex") ? "" : ", Gemini Nano"} or your own rules. Give it a quick read before sharing.</p>
                  </div>
                </div>
              ) : (
                <ul className="space-y-0.5 max-h-48 overflow-auto -mx-1 pr-1">
                  {out.map((f, i) => (
                    <li key={i} className="animate-in fade-in slide-in-from-bottom-1 duration-300 fill-mode-both" style={{ animationDelay: `${i * 40}ms` }}>
                      <label className="flex gap-3 items-center text-sm rounded-md px-1 py-1.5 hover:bg-accent/50 cursor-pointer">
                        <Checkbox checked={!!masked[i]} onCheckedChange={() => { setMasked({ ...masked, [i]: !masked[i] }); resetCloud(); }} />
                        <span className="font-mono text-[11px] w-16 text-muted-foreground">{f.type}</span>
                        <span className={`font-mono text-xs truncate flex-1 transition-colors ${masked[i] ? "text-muted-foreground line-through" : "text-amber-300"}`}>{f.value}</span>
                        <Source by={f.by} />
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              <pre className="flex-1 min-h-28 rounded-lg bg-background/60 border p-3 text-xs whitespace-pre-wrap font-mono">{preview}</pre>
              <div className="flex items-center gap-2 flex-wrap">
                <CopyButton label="Copy text" done="Redacted text copied" get={redacted} />
                <div className="flex-1" />
                {issue && (
                  <Button variant="outline" size="sm" onClick={() => setDialog("issue")}>View issue</Button>
                )}
                <Button size="sm" className="bg-sky-500 hover:bg-sky-400 text-zinc-950" onClick={() => setDialog("consent")} disabled={!!busy}>
                  <Sparkles /> Write GitHub issue
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>

      {err && <p className="text-sm text-destructive">Something went wrong: {err}</p>}

      {/* Consent: shows the exact payload before anything goes to the cloud */}
      <Dialog open={dialog === "consent"} onOpenChange={(o) => { if (!busy) { setDialog(o ? "consent" : ""); setCloudErr(""); } }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <div className="flex items-center gap-2"><DialogTitle>Send to the cloud?</DialogTitle><Where at="cloud" /></div>
            <DialogDescription>
              Gemini will write the issue from this redacted text, and nothing else. Your original log stays on this device.
            </DialogDescription>
          </DialogHeader>
          <Meter items={[
            { label: "secrets hidden", value: `${maskedCount} of ${total}`, good: maskedCount === total },
            { label: "raw log bytes sent", value: "0", good: true },
            { label: "secrets in this payload", value: String(leaksIn(preview)), good: leaksIn(preview) === 0 },
          ]} />
          <pre className="max-h-56 overflow-auto rounded-lg bg-background/60 border p-3 text-xs whitespace-pre-wrap font-mono">{preview}</pre>
          <label className="flex gap-3 items-start text-sm cursor-pointer">
            <Checkbox className="mt-0.5" checked={consent} onCheckedChange={(v) => setConsent(v === true)} />
            <span>I&apos;ve reviewed this. Send only this redacted text to the cloud.</span>
          </label>
          {!online && <Notice>You&apos;re offline. Scanning still works, but writing the issue needs a connection.</Notice>}
          {cloudErr && (
            <Notice tone="error">
              <span className="font-medium">Couldn&apos;t write the issue.</span> {cloudErr} Your original log never left this device.
            </Notice>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialog("")} disabled={!!busy}>Cancel</Button>
            <Button className="bg-sky-500 hover:bg-sky-400 text-zinc-950" onClick={writeIssue} disabled={!consent || !!busy || !online}>
              {busy === "write" ? <Loader2 className="animate-spin" /> : <Sparkles />}
              {busy === "write" ? "Writing…" : cloudErr ? "Try again" : "Send & write issue"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* The finished issue, and where to share it */}
      <Dialog open={dialog === "issue" && !!issue} onOpenChange={(o) => setDialog(o ? "issue" : "")}>
        <DialogContent className="sm:max-w-2xl">
          {issue && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2 flex-wrap"><Ran src={cloudSrc} /></div>
                <DialogTitle className="text-left leading-snug">{issue.title}</DialogTitle>
                {issue.labels?.length > 0 && (
                  <div className="flex gap-1.5 flex-wrap">
                    {issue.labels.map((l) => <Badge key={l} variant="secondary">{l}</Badge>)}
                  </div>
                )}
                <DialogDescription className="sr-only">Generated GitHub issue</DialogDescription>
              </DialogHeader>
              <pre className="max-h-72 overflow-auto rounded-lg bg-background/60 border p-3 text-xs whitespace-pre-wrap font-mono text-zinc-300">{issue.body}</pre>
              {sent && (
                <p className="text-xs text-muted-foreground">
                  <ShieldCheck className="inline size-3.5 text-emerald-400 mr-1 -mt-0.5" />
                  {bytes(sent)} bytes sent, containing <span className={leaksIn(sent) === 0 ? "text-emerald-300" : "text-amber-300"}>{leaksIn(sent)} hidden secrets</span>.
                </p>
              )}
              <ShareActions issue={issue} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
