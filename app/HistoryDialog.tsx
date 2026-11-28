"use client";
import { useState } from "react";
import { ArrowLeft, History, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { useHistory, type HistoryItem } from "@/lib/storage";
import ShareActions from "./ShareActions";

function ago(t: number) {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString();
}

export default function HistoryDialog() {
  const [items, setItems] = useHistory();
  const [open, setOpen] = useState<HistoryItem | null>(null);

  return (
    <Dialog onOpenChange={() => setOpen(null)}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" aria-label="History">
          <History /><span className="hidden sm:inline">History</span>
          {items.length > 0 && <Badge variant="secondary" className="h-4 px-1.5 text-[10px] tabular-nums">{items.length}</Badge>}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        {open ? (
          <div className="space-y-4 animate-in fade-in duration-200">
            <DialogHeader>
              <Button variant="ghost" size="sm" className="w-fit -ml-2" onClick={() => setOpen(null)}><ArrowLeft /> All reports</Button>
              <DialogTitle className="text-left leading-snug">{open.issue.title}</DialogTitle>
              <DialogDescription>{ago(open.at)}</DialogDescription>
            </DialogHeader>
            <pre className="max-h-64 overflow-auto rounded-lg bg-background/60 border p-3 text-xs whitespace-pre-wrap font-mono text-zinc-300">{open.issue.body}</pre>
            <ShareActions issue={open.issue} />
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Recent reports</DialogTitle>
              <DialogDescription>
                Your last {items.length || "few"} redacted reports, kept in this browser so you can reopen or resend them. The raw text is never stored.
              </DialogDescription>
            </DialogHeader>
            {items.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">No reports yet. Write a GitHub issue and it will show up here.</p>
            ) : (
              <ul className="space-y-1.5 max-h-96 overflow-auto">
                {items.map((it) => (
                  <li key={it.id} className="group flex items-center gap-2 rounded-lg border hover:bg-accent/40 transition-colors">
                    <button className="flex-1 text-left p-3 min-w-0" onClick={() => setOpen(it)}>
                      <p className="text-sm font-medium truncate">{it.issue.title}</p>
                      <p className="text-xs text-muted-foreground">{ago(it.at)}{it.issue.labels?.length ? ` · ${it.issue.labels.join(", ")}` : ""}</p>
                    </button>
                    <Button variant="ghost" size="icon" className="mr-1 opacity-60 group-hover:opacity-100" aria-label="Delete report"
                      onClick={() => setItems(items.filter((x) => x.id !== it.id))}>
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {items.length > 0 && (
              <Button variant="ghost" size="sm" className="w-fit text-muted-foreground" onClick={() => setItems([])}>Clear all</Button>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
