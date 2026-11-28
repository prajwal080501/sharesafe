"use client";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowUpRight, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toMarkdown, toSlack, type Issue } from "@/lib/format";
import { sendToSlack } from "@/lib/slack";
import { useSettings } from "@/lib/storage";
import { CopyButton, useOnline } from "./ui";

export default function ShareActions({ issue }: { issue: Issue }) {
  const online = useOnline();
  const [settings, setSettings] = useSettings();
  const [sending, setSending] = useState(false);
  const repo = settings.githubRepo;
  const repoOk = /^[\w.-]+\/[\w.-]+$/.test(repo.trim());

  function githubUrl() {
    const q = new URLSearchParams({ title: issue.title, body: issue.body });
    if (issue.labels?.length) q.set("labels", issue.labels.join(","));
    return `https://github.com/${repo.trim()}/issues/new?${q}`;
  }

  async function slack() {
    setSending(true);
    try {
      await sendToSlack(settings.slackWebhook, toSlack(issue));
      toast.success("Sent to Slack");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't send to Slack.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-2 border-t pt-4">
      <div className="flex gap-2">
        <Input className="font-mono" placeholder="owner/repo" value={repo}
          onChange={(e) => setSettings({ ...settings, githubRepo: e.target.value })} />
        <Button asChild={repoOk} disabled={!repoOk}>
          {repoOk ? (
            <a href={githubUrl()} target="_blank" rel="noopener noreferrer">Open in GitHub <ArrowUpRight /></a>
          ) : (
            <span>Open in GitHub <ArrowUpRight className="inline size-4" /></span>
          )}
        </Button>
      </div>
      <div className="flex gap-2 flex-wrap items-center">
        <Button variant="outline" size="sm" onClick={slack} disabled={!settings.slackWebhook || sending || !online}>
          {sending ? <Loader2 className="animate-spin" /> : <Send />} Send to Slack
        </Button>
        <CopyButton label="Copy for Slack" done="Copied: paste it into Slack" get={() => toSlack(issue)} />
        <CopyButton label="Copy Markdown" done="Markdown copied" get={() => toMarkdown(issue)} />
      </div>
      {!settings.slackWebhook && (
        <p className="text-xs text-muted-foreground">To send straight to a channel, add a Slack webhook in Settings.</p>
      )}
    </div>
  );
}
