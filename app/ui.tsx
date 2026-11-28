"use client";
import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Cloud, Copy, Cpu, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Where({ at, className }: { at: "device" | "cloud"; className?: string }) {
  return at === "device" ? (
    <Badge variant="outline" className={cn("gap-1 border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-[10px] tracking-wider", className)}>
      <Cpu className="size-3" /> ON DEVICE
    </Badge>
  ) : (
    <Badge variant="outline" className={cn("gap-1 border-sky-500/30 bg-sky-500/10 text-sky-300 text-[10px] tracking-wider", className)}>
      <Cloud className="size-3" /> IN CLOUD
    </Badge>
  );
}

const SOURCE_STYLE: Record<string, string> = {
  nano: "bg-violet-500/15 text-violet-300",
  regex: "bg-zinc-700/60 text-zinc-300",
  manual: "bg-amber-500/15 text-amber-300",
  custom: "bg-sky-500/15 text-sky-300",
};
export function Source({ by }: { by: string }) {
  return <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${SOURCE_STYLE[by] ?? SOURCE_STYLE.regex}`}>{by}</span>;
}

// Shows the SDK's inferenceSource, so the video can prove where each step actually ran.
export function Ran({ src }: { src: string }) {
  if (!src) return null;
  const label = src === "on_device" ? "Gemini Nano · on device" : src === "in_cloud" ? "Gemini · cloud" : src;
  return (
    <span className="text-xs font-mono text-muted-foreground animate-in fade-in duration-300">
      ran: <span className={src === "in_cloud" ? "text-sky-300" : "text-emerald-300"}>{label}</span>
    </span>
  );
}

export function Notice({ children, tone = "warn" }: { children: React.ReactNode; tone?: "warn" | "error" }) {
  return (
    <div className={cn(
      "flex gap-2 rounded-lg border p-2.5 text-xs animate-in fade-in duration-300",
      tone === "warn" ? "border-amber-500/20 bg-amber-500/10 text-amber-200" : "border-red-500/25 bg-red-500/10 text-red-200",
    )}>
      <TriangleAlert className="size-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

// Shown when the scan fell back to regex only.
export function NanoNotice({ src }: { src: string }) {
  if (!src.startsWith("regex only")) return null;
  return (
    <Notice>
      Gemini Nano isn&apos;t available in this browser, so only pattern rules ran. Names and passwords written in plain
      prose may be missed: review carefully. For full protection, use Chrome with built-in AI (Gemini Nano) enabled.
    </Notice>
  );
}

export function Meter({ items }: { items: { label: string; value: string; good: boolean }[] }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {items.map((it) => (
        <div key={it.label} className="rounded-lg bg-background/60 border px-3 py-2">
          <div className={`text-base font-semibold tabular-nums ${it.good ? "text-emerald-300" : "text-amber-300"}`}>{it.value}</div>
          <div className="text-[11px] leading-tight text-muted-foreground">{it.label}</div>
        </div>
      ))}
    </div>
  );
}

// Copies text, or a PNG blob, to the clipboard and confirms with a toast.
export function CopyButton({ label, done, get, disabled, size = "sm", variant = "outline" }: {
  label: string;
  done: string;
  get: () => string | Promise<Blob>;
  disabled?: boolean;
  size?: "sm" | "default";
  variant?: "outline" | "ghost";
}) {
  async function copy() {
    try {
      const v = get();
      if (typeof v === "string") await navigator.clipboard.writeText(v);
      else await navigator.clipboard.write([new ClipboardItem({ "image/png": v })]);
      toast.success(done);
    } catch {
      toast.error("Couldn't copy to the clipboard");
    }
  }
  return (
    <Button variant={variant} size={size} onClick={copy} disabled={disabled}>
      <Copy /> {label}
    </Button>
  );
}

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}
export function useOnline() {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
}

export function OnlineBadge() {
  const online = useOnline();
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-normal", !online && "border-amber-500/40 bg-amber-500/10 text-amber-300")}>
      <span className={`size-1.5 rounded-full ${online ? "bg-emerald-400" : "bg-amber-400 animate-pulse"}`} />
      {online ? "Online" : "Offline · on-device still works"}
    </Badge>
  );
}

export const bytes = (s: string) => new TextEncoder().encode(s).length;
