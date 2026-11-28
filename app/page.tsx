"use client";
import { useState } from "react";
import { FileText, ImageIcon, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import TextRedactor from "./TextRedactor";
import ScreenshotRedactor from "./ScreenshotRedactor";
import { OnlineBadge, Where } from "./ui";
import HistoryDialog from "./HistoryDialog";
import SettingsDialog from "./SettingsDialog";
import Onboarding from "./Onboarding";

const HOW = [
  { at: "device", title: "Scan on device", body: "Regex and Gemini Nano find emails, keys, tokens, IPs and names in a log or a screenshot. Nothing is uploaded." },
  { at: "device", title: "You review", body: "Each finding shows which scanner caught it. Untick anything to keep, or drag a box over anything that was missed." },
  { at: "cloud", title: "You consent", body: "Before anything is sent, you see the exact redacted text. That text is the only thing that goes to the cloud." },
  { at: "cloud", title: "Cloud writes the issue", body: "Gemini turns it into a clean GitHub issue. Open it in GitHub, or copy it for Slack." },
] as const;

const USES = [
  ["Filing a GitHub issue", "Stack traces carry DB hosts, API keys and customer emails."],
  ["Asking an AI to debug", "Use cloud AI on your logs while the raw data stays on your laptop."],
  ["Sharing a screenshot", "Black out tokens, IPs and names before they reach Slack or a vendor."],
  ["Escalating a ticket", "Customer phone numbers and emails stay out of the handoff."],
];

function Logo() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
      <path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Z" className="fill-emerald-500/20 stroke-emerald-400" strokeWidth="1.5" />
      <rect x="8" y="9" width="8" height="2" rx="1" className="fill-emerald-300" />
      <rect x="8" y="13" width="5" height="2" rx="1" className="fill-emerald-300" />
    </svg>
  );
}

function HowItWorks() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" aria-label="How it works"><Info /><span className="hidden sm:inline">How it works</span></Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>How ShareSafe works</DialogTitle>
          <DialogDescription>
            Hybrid AI with a privacy boundary: Gemini Nano reads the raw data on your device, and the cloud only ever sees the redacted copy.
          </DialogDescription>
        </DialogHeader>
        <ol className="grid sm:grid-cols-2 gap-2">
          {HOW.map((h, i) => (
            <li key={h.title} className="rounded-lg border p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">0{i + 1}</span>
                <Where at={h.at} />
              </div>
              <h4 className="text-sm font-medium">{h.title}</h4>
              <p className="text-xs text-muted-foreground">{h.body}</p>
            </li>
          ))}
        </ol>
        <div className="space-y-2">
          <h4 className="text-sm font-medium">Why it matters</h4>
          <ul className="grid sm:grid-cols-2 gap-x-4 gap-y-2">
            {USES.map(([t, b]) => (
              <li key={t} className="text-xs"><span className="font-medium">{t}.</span> <span className="text-muted-foreground">{b}</span></li>
            ))}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Home() {
  const [tab, setTab] = useState("text");

  return (
    <div className="flex-1 flex flex-col">
      <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center gap-2.5">
          <Logo />
          <span className="font-semibold tracking-tight">ShareSafe</span>
          <span className="hidden md:inline text-sm text-muted-foreground ml-2">Share the bug, not the secrets.</span>
          <div className="ml-auto flex items-center gap-1">
            <HowItWorks />
            <HistoryDialog />
            <SettingsDialog />
            <span className="ml-1"><OnlineBadge /></span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 space-y-5">
        <div className="flex items-end justify-between gap-4 flex-wrap animate-in fade-in slide-in-from-bottom-2 duration-500">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
              Redact on your device. <span className="text-emerald-400">Share with confidence.</span>
            </h1>
            <p className="text-sm text-muted-foreground max-w-2xl">
              Gemini Nano finds the secrets locally. The cloud writes your GitHub issue from the redacted copy only, after you say yes.
            </p>
          </div>
        </div>

        <Tabs value={tab} onValueChange={setTab} className="gap-4">
          <TabsList>
            <TabsTrigger value="text"><FileText /> Text / log</TabsTrigger>
            <TabsTrigger value="image"><ImageIcon /> Screenshot</TabsTrigger>
          </TabsList>
          {/* forceMount keeps both mounted, so switching tabs doesn't lose work */}
          <TabsContent value="text" forceMount className="data-[state=inactive]:hidden animate-in fade-in duration-300">
            <TextRedactor />
          </TabsContent>
          <TabsContent value="image" forceMount className="data-[state=inactive]:hidden animate-in fade-in duration-300">
            <ScreenshotRedactor active={tab === "image"} />
          </TabsContent>
        </Tabs>

        {/* The pitch, below the tool so the demo stays front and center */}
        <section id="how" className="pt-16 space-y-6 scroll-mt-20">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium tracking-wider text-emerald-400">HOW IT WORKS</p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">Share the bug, not the secrets.</h2>
            <p className="text-muted-foreground">
              Developers leak keys, customer emails and internal hosts every time they paste a log into an issue, a chat or an AI tool.
              ShareSafe cleans it first, on your own device, and shows you exactly what will leave.
            </p>
          </div>
          <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {HOW.map((h, i) => (
              <li key={h.title} className="rounded-xl border bg-card p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground tabular-nums">0{i + 1}</span>
                  <Where at={h.at} />
                </div>
                <h3 className="font-medium">{h.title}</h3>
                <p className="text-sm text-muted-foreground">{h.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="pt-12 grid lg:grid-cols-2 gap-4">
          <div className="rounded-xl border bg-card p-5 space-y-3">
            <p className="text-xs font-medium tracking-wider text-emerald-400">HYBRID AI, WITH A PRIVACY BOUNDARY</p>
            <h3 className="text-lg font-semibold">Each model runs where it should</h3>
            <div className="space-y-3 text-sm">
              <div className="flex gap-3">
                <Where at="device" className="shrink-0 h-fit" />
                <p className="text-muted-foreground">
                  <span className="text-foreground font-medium">Gemini Nano</span> reads the raw log or screenshot. It is pinned on-device and never falls back to the cloud. Without Nano, ShareSafe drops to regex only.
                </p>
              </div>
              <div className="flex gap-3">
                <Where at="cloud" className="shrink-0 h-fit" />
                <p className="text-muted-foreground">
                  <span className="text-foreground font-medium">Gemini</span> only ever sees the redacted copy, after you consent, and turns it into a structured GitHub issue.
                </p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Built on Firebase AI Logic hybrid inference and protected by App Check.</p>
          </div>
          <div className="rounded-xl border bg-card p-5 space-y-3">
            <p className="text-xs font-medium tracking-wider text-emerald-400">WHO IT&apos;S FOR</p>
            <h3 className="text-lg font-semibold">Anywhere you share technical details</h3>
            <ul className="space-y-2.5">
              {USES.map(([t, b]) => (
                <li key={t} className="text-sm">
                  <span className="font-medium">{t}.</span> <span className="text-muted-foreground">{b}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="py-16 text-center space-y-3">
          <h2 className="text-xl font-semibold tracking-tight">Try it with your own log or screenshot</h2>
          <p className="text-sm text-muted-foreground">It works offline too. Only the issue writer needs a connection.</p>
          <Button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Back to the tool</Button>
        </section>
      </main>

      <Onboarding />

      <footer className="border-t py-4 text-center text-xs text-muted-foreground">
        On-device scanning with Gemini Nano · cloud writing with Gemini · via Firebase AI Logic
      </footer>
    </div>
  );
}
