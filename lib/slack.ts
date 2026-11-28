// Sends redacted text to Slack through our forwarding route (app/api/slack/route.ts).
export async function sendToSlack(url: string, text: string) {
  const r = await fetch("/api/slack", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, text }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? "Couldn't send to Slack.");
}
