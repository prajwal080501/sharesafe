// Forwards an already-redacted message to a Slack incoming webhook.
// Slack webhooks reject browser requests (CORS), so this hop is needed.
// Nothing is stored or logged here: not the webhook URL, not the message.

const SLACK_WEBHOOK = /^https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9_/-]+$/;

export async function POST(req: Request) {
  let body: { url?: unknown; text?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }
  const { url, text } = body;
  // Only real Slack webhook URLs, so this can't be used to call anything else.
  if (typeof url !== "string" || !SLACK_WEBHOOK.test(url)) {
    return Response.json({ error: "That isn't a Slack incoming webhook URL." }, { status: 400 });
  }
  if (typeof text !== "string" || !text.trim() || text.length > 35_000) {
    return Response.json({ error: "Nothing to send." }, { status: 400 });
  }
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) {
      const reason = r.status === 404 || r.status === 403 ? "the webhook is invalid or was revoked" : `Slack returned ${r.status}`;
      return Response.json({ error: `Slack didn't accept the message: ${reason}.` }, { status: 502 });
    }
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Couldn't reach Slack. Check your connection and try again." }, { status: 502 });
  }
}
