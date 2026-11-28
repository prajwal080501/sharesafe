"use client";
import { Cloud, Cpu, HardDrive } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { ONBOARDED_KEY, useStored } from "@/lib/storage";

const POINTS = [
  { icon: Cpu, tone: "text-emerald-300", title: "Stays on your device", body: "Your raw logs and screenshots. Gemini Nano, pattern rules and OCR all run locally, even offline." },
  { icon: Cloud, tone: "text-sky-300", title: "Goes to the cloud only if you approve", body: "The redacted text, so Gemini can write a GitHub issue. You see the exact text before it's sent." },
  { icon: HardDrive, tone: "text-zinc-300", title: "Kept in this browser", body: "Your settings and your last few redacted reports. Never the raw text." },
];

// First-visit explainer. On the server it renders closed, so returning visitors never see a flash.
export default function Onboarding() {
  const [seen, setSeen] = useStored(ONBOARDED_KEY, false, true);
  return (
    <Dialog open={!seen} onOpenChange={(o) => !o && setSeen(true)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Welcome to ShareSafe</DialogTitle>
          <DialogDescription>Share logs and screenshots without leaking secrets. Here&apos;s where your data goes.</DialogDescription>
        </DialogHeader>
        <ul className="space-y-3">
          {POINTS.map(({ icon: Icon, tone, title, body }, i) => (
            <li key={title} className="flex gap-3 animate-in fade-in slide-in-from-bottom-1 duration-300 fill-mode-both" style={{ animationDelay: `${i * 80}ms` }}>
              <span className="size-8 shrink-0 grid place-items-center rounded-lg bg-accent"><Icon className={`size-4 ${tone}`} /></span>
              <div>
                <p className="text-sm font-medium">{title}</p>
                <p className="text-xs text-muted-foreground">{body}</p>
              </div>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button className="w-full sm:w-auto" onClick={() => setSeen(true)}>Got it, let&apos;s try it</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
