"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Settings as SettingsIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { parseCustomRules } from "@/lib/regex";
import { sendToSlack } from "@/lib/slack";
import { useSettings } from "@/lib/storage";

export default function SettingsDialog() {
  const [settings, setSettings] = useSettings();
  const [testing, setTesting] = useState(false);
  const { rules, invalid } = parseCustomRules(settings.rules);
  const webhookOk = !settings.slackWebhook || settings.slackWebhook.startsWith("https://hooks.slack.com/services/");

  async function test() {
    setTesting(true);
    try {
      await sendToSlack(settings.slackWebhook, ":white_check_mark: ShareSafe is connected. Redacted reports will appear here.");
      toast.success("Test message sent to Slack");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't send to Slack.");
    } finally {
      setTesting(false);
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" aria-label="Settings"><SettingsIcon /><span className="hidden sm:inline">Settings</span></Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>Saved in this browser only. Changes apply right away.</DialogDescription>
        </DialogHeader>

        <section className="space-y-2">
          <h4 className="text-sm font-medium">Your own rules</h4>
          <p className="text-xs text-muted-foreground">
            Words your team never wants shared, like company or customer names, internal domains and project codenames.
            One per line. Plain words match whole words, ignoring case. Use <code className="font-mono">/regex/</code> for patterns.
          </p>
          <textarea
            className="w-full h-28 rounded-md border bg-background/60 p-2.5 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-ring/40"
            placeholder={"AcmeCorp\nproject-falcon\n/[a-z0-9-]+\\.acme\\.internal/"}
            spellCheck={false}
            value={settings.rules}
            onChange={(e) => setSettings({ ...settings, rules: e.target.value })}
          />
          <p className="text-xs">
            <span className="text-emerald-300">{rules.length} rule{rules.length === 1 ? "" : "s"} active</span>
            {invalid.length > 0 && <span className="text-amber-300"> · not valid, skipped: {invalid.join(", ")}</span>}
          </p>
        </section>

        <section className="space-y-2 border-t pt-4">
          <h4 className="text-sm font-medium">Slack</h4>
          <p className="text-xs text-muted-foreground">
            Paste an Incoming Webhook URL for a channel (Slack → Apps → Incoming Webhooks). Only redacted reports are ever sent.
          </p>
          <div className="flex gap-2">
            <Input type="password" className="font-mono text-xs" placeholder="https://hooks.slack.com/services/…"
              value={settings.slackWebhook} onChange={(e) => setSettings({ ...settings, slackWebhook: e.target.value.trim() })} />
            <Button variant="outline" onClick={test} disabled={!settings.slackWebhook || !webhookOk || testing}>
              {testing && <Loader2 className="animate-spin" />} Test
            </Button>
          </div>
          {!webhookOk && <p className="text-xs text-amber-300">That doesn&apos;t look like a Slack incoming webhook URL.</p>}
        </section>
      </DialogContent>
    </Dialog>
  );
}
