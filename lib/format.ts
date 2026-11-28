export type Issue = { title: string; body: string; labels: string[] };

// GitHub issue as plain Markdown (for pasting into an issue or comment).
export function toMarkdown(i: Issue) {
  const labels = i.labels?.length ? `\n\nLabels: ${i.labels.join(", ")}` : "";
  return `# ${i.title}\n\n${i.body}${labels}`;
}

// Slack uses its own "mrkdwn": *bold*, _italic_, <url|text>, no headings.
// Code blocks are left untouched so logs keep their formatting.
export function toSlack(i: Issue) {
  const convert = (s: string) =>
    s
      .split(/(```[\s\S]*?```)/g)
      .map((part) =>
        part.startsWith("```")
          ? part
          : part
            .replace(/^#{1,6}\s+(.+)$/gm, "*$1*")
            .replace(/\*\*(.+?)\*\*/g, "*$1*")
            .replace(/__(.+?)__/g, "*$1*")
            .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, "<$2|$1>")
            .replace(/^(\s*)[-*]\s+/gm, "$1• ")
      )
      .join("");
  const labels = i.labels?.length ? `\n\n${i.labels.map((l) => `\`${l}\``).join(" ")}` : "";
  return `:lock: *${i.title}*\n_Redacted with ShareSafe_\n\n${convert(i.body)}${labels}`;
}
