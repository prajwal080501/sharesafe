"use client";
import { useEffect, useRef, useState } from "react";
import { scanText } from "@/lib/scan";
import type { Finding } from "@/lib/regex";
import { CircleCheck, Download, ImageIcon, Loader2, ScanSearch, ShieldCheck, TriangleAlert, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Where, Source, Ran, Meter, CopyButton, NanoNotice } from "./ui";

// Box coords are [ymin, xmin, ymax, xmax] normalized to 0-1000.
type Coords = [number, number, number, number];
type Box = { type: string; value: string; box: Coords; by: "regex" | "nano" | "custom" | "manual" };
type OcrLine = { text: string; words: { text: string; box: Coords }[] };

function clampBox(b: number[]): Coords {
  const n = b.map((v) => Math.max(0, Math.min(1000, Number(v) || 0)));
  return [Math.min(n[0], n[2]), Math.min(n[1], n[3]), Math.max(n[0], n[2]), Math.max(n[1], n[3])];
}

function union(bs: Coords[]): Coords {
  return [
    Math.min(...bs.map((b) => b[0])), Math.min(...bs.map((b) => b[1])),
    Math.max(...bs.map((b) => b[2])), Math.max(...bs.map((b) => b[3])),
  ];
}

// OCR works best on dark text over a light background, so invert dark-theme screenshots.
function prepare(img: HTMLImageElement) {
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height);
  let sum = 0;
  for (let i = 0; i < d.data.length; i += 4) sum += 0.299 * d.data[i] + 0.587 * d.data[i + 1] + 0.114 * d.data[i + 2];
  if (sum / (d.data.length / 4) < 128) {
    for (let i = 0; i < d.data.length; i += 4) {
      d.data[i] = 255 - d.data[i];
      d.data[i + 1] = 255 - d.data[i + 1];
      d.data[i + 2] = 255 - d.data[i + 2];
    }
    ctx.putImageData(d, 0, 0);
  }
  return c;
}

// Find every place a finding's text appears, as word boxes. Matching ignores case, spaces and
// punctuation so small OCR differences (e.g. "user=jane@x.com" as one word) still line up.
function locate(lines: OcrLine[], value: string): Coords[] {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const target = norm(value);
  if (target.length < 3) return [];
  const out: Coords[] = [];
  for (const line of lines) {
    let s = "";
    const owner: number[] = [];
    line.words.forEach((w, wi) => {
      for (const ch of norm(w.text)) { s += ch; owner.push(wi); }
    });
    for (let at = s.indexOf(target); at !== -1; at = s.indexOf(target, at + target.length)) {
      const words = line.words.slice(owner[at], owner[at + target.length - 1] + 1);
      out.push(union(words.map((w) => w.box)));
    }
  }
  return out;
}

// Solid fill, not blur: blurred text can often be recovered.
function paint(c: HTMLCanvasElement, img: HTMLImageElement, boxes: Box[], masked: Record<number, boolean>, overlay: boolean) {
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const W = c.width, H = c.height;
  const pad = Math.max(2, Math.round(Math.min(W, H) * 0.004));
  const rect = (b: Coords): [number, number, number, number] => {
    const x = (b[1] * W) / 1000 - pad, y = (b[0] * H) / 1000 - pad;
    return [x, y, ((b[3] - b[1]) * W) / 1000 + 2 * pad, ((b[2] - b[0]) * H) / 1000 + 2 * pad];
  };
  boxes.forEach((b, i) => {
    if (masked[i]) {
      ctx.fillStyle = "#000";
      ctx.fillRect(...rect(b.box));
    } else if (overlay) {
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = Math.max(2, W / 500);
      ctx.strokeRect(...rect(b.box));
    }
  });
}

export default function ScreenshotRedactor({ active = true }: { active?: boolean }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [masked, setMasked] = useState<Record<number, boolean>>({});
  const [missed, setMissed] = useState<Finding[]>([]);
  const [status, setStatus] = useState("");
  const [src, setSrc] = useState("");
  const [scanned, setScanned] = useState<"" | "done" | "notext">("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !img) return;
    paint(c, img, boxes, masked, true);
    if (drag) {
      const ctx = c.getContext("2d")!;
      const [y0, x0, y1, x1] = clampBox([drag.y0, drag.x0, drag.y1, drag.x1]);
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = "#3b82f6";
      ctx.lineWidth = Math.max(2, c.width / 500);
      ctx.strokeRect((x0 * c.width) / 1000, (y0 * c.height) / 1000, ((x1 - x0) * c.width) / 1000, ((y1 - y0) * c.height) / 1000);
      ctx.setLineDash([]);
    }
  }, [img, boxes, masked, drag]);

  // Paste a screenshot from anywhere on the page (⌘⇧⌃4 then ⌘V) while this tab is open.
  useEffect(() => {
    if (!active) return;
    const onPaste = (e: ClipboardEvent) => {
      const f = e.clipboardData?.files[0];
      if (f?.type.startsWith("image/")) { e.preventDefault(); load(f); }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [active]);

  function load(file?: File) {
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    const i = new Image();
    i.onload = () => {
      URL.revokeObjectURL(url);
      setImg(i);
      setBoxes([]);
      setMasked({});
      setMissed([]);
      setStatus("");
      setSrc("");
      setScanned("");
      setErr("");
    };
    i.src = url;
  }

  async function scan() {
    if (!img) return;
    setBusy(true);
    setErr("");
    try {
      // 1. On-device OCR: exact pixel box for every word.
      setStatus("Reading text on device…");
      const { createWorker } = await import("tesseract.js");
      // Engine + language data are served from /public (see scripts/copy-ocr-assets.mjs): no CDN, works offline.
      const worker = await createWorker("eng", undefined, {
        workerPath: "/tesseract/worker.min.js",
        corePath: "/tesseract",
        langPath: "/tesseract/lang",
        logger: (m) => m.status === "recognizing text" && setStatus(`Reading text on device… ${Math.round(m.progress * 100)}%`),
      });
      const { data } = await worker.recognize(prepare(img), {}, { blocks: true });
      await worker.terminate();
      const W = img.naturalWidth, H = img.naturalHeight;
      const lines: OcrLine[] = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines)).map((l) => ({
        text: l.text,
        words: l.words.map((w) => ({
          text: w.text,
          box: clampBox([(w.bbox.y0 / H) * 1000, (w.bbox.x0 / W) * 1000, (w.bbox.y1 / H) * 1000, (w.bbox.x1 / W) * 1000]),
        })),
      }));
      const text = lines.map((l) => l.text).join("\n");
      if (!text.trim()) {
        setBoxes(boxes.filter((b) => b.by === "manual"));
        setMissed([]);
        setScanned("notext");
        setStatus("");
        return;
      }

      // 2. Decide what's sensitive: regex + Nano on the OCR text (same as the text flow).
      setStatus("Finding sensitive data on device…");
      const { findings, ran } = await scanText(text);

      // 3. Map each finding back onto the word boxes.
      const found: Box[] = [];
      const notFound: Finding[] = [];
      for (const f of findings) {
        const where = locate(lines, f.value);
        if (where.length === 0) notFound.push(f);
        where.forEach((box) => found.push({ type: f.type, value: f.value, box, by: f.by }));
      }
      const next = [...boxes.filter((b) => b.by === "manual"), ...found];
      setBoxes(next);
      setMasked(Object.fromEntries(next.map((_, i) => [i, true])));
      setMissed(notFound);
      setSrc(ran);
      setScanned("done");
      setStatus(`${found.length} region${found.length === 1 ? "" : "s"} found`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setStatus("");
    } finally {
      setBusy(false);
    }
  }

  // Manual boxes: drag on the image to cover anything the scan missed.
  function units(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 1000, y: ((e.clientY - r.top) / r.height) * 1000 };
  }
  function onDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = units(e);
    setDrag({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
  }
  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drag) return;
    const p = units(e);
    setDrag({ ...drag, x1: p.x, y1: p.y });
  }
  function onUp() {
    if (!drag) return;
    const box = clampBox([drag.y0, drag.x0, drag.y1, drag.x1]);
    setDrag(null);
    if (box[2] - box[0] < 5 || box[3] - box[1] < 5) return; // ignore clicks
    setMasked({ ...masked, [boxes.length]: true });
    setBoxes([...boxes, { type: "MANUAL", value: "drawn box", box, by: "manual" }]);
  }

  // Re-encoding through a canvas also strips EXIF/metadata.
  function redactedPng() {
    return new Promise<Blob>((resolve, reject) => {
      if (!img) return reject(new Error("no image"));
      const c = document.createElement("canvas");
      paint(c, img, boxes, masked, false);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), "image/png");
    });
  }

  async function download() {
    const blob = await redactedPng();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sharesafe-redacted.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const maskedCount = boxes.filter((_, i) => masked[i]).length;

  const picker = (
    <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => { load(e.target.files?.[0]); e.target.value = ""; }} />
  );

  return (
    <div className="space-y-3">
      <div className="grid lg:grid-cols-[1fr_340px] gap-4">
        {/* Left: the screenshot, read on this device only */}
        <section className="rounded-xl border bg-card flex flex-col min-w-0">
          <header className="flex items-center gap-2 px-4 h-12 border-b">
            <ImageIcon className="size-4 text-muted-foreground" />
            <h3 className="text-sm font-medium flex-1">Screenshot</h3>
            <Where at="device" />
          </header>
          <div className="p-4 flex-1 flex flex-col gap-3">
            {!img ? (
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); load(e.dataTransfer.files[0]); }}
                className="flex-1 min-h-72 grid place-items-center rounded-lg border-2 border-dashed hover:border-primary/50 hover:bg-accent/20 transition-colors cursor-pointer text-center p-6"
              >
                <div className="space-y-2">
                  <Upload className="size-8 mx-auto text-muted-foreground/70" />
                  <p className="text-sm">Drop, paste <kbd className="text-xs rounded border px-1 py-0.5 mx-0.5">⌘V</kbd> or click to add a screenshot</p>
                  <p className="text-xs text-muted-foreground">PNG or JPEG. It is read on this device and never uploaded.</p>
                </div>
                {picker}
              </label>
            ) : (
              <div
                className="flex-1 grid place-items-center rounded-lg bg-background/60 border p-2 animate-in fade-in duration-300"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); load(e.dataTransfer.files[0]); }}
              >
                <canvas
                  ref={canvasRef}
                  onPointerDown={onDown}
                  onPointerMove={onMove}
                  onPointerUp={onUp}
                  className="max-w-full max-h-[62vh] w-auto h-auto rounded cursor-crosshair touch-none"
                />
              </div>
            )}
            <div className="flex items-center gap-3 flex-wrap">
              <Button onClick={scan} disabled={!img || busy}>
                {busy ? <Loader2 className="animate-spin" /> : <ScanSearch />}
                {busy ? "Scanning on device…" : "Scan on device"}
              </Button>
              {img && (
                <Button variant="ghost" size="sm" asChild>
                  <label className="cursor-pointer">Replace image{picker}</label>
                </Button>
              )}
              {status && <span className="text-xs text-muted-foreground">{status}</span>}
              <Ran src={src} />
            </div>
            {img && <p className="text-xs text-muted-foreground -mt-1">Tip: drag on the image to black out anything the scan missed.</p>}
            {err && <p className="text-sm text-destructive">Scan failed: {err}</p>}
          </div>
        </section>

        {/* Right: redactions and export */}
        <section className="rounded-xl border bg-card flex flex-col">
          <header className="flex items-center gap-2 px-4 h-12 border-b">
            <ShieldCheck className="size-4 text-emerald-400" />
            <h3 className="text-sm font-medium flex-1">Redactions</h3>
            {boxes.length > 0 && <Badge variant="secondary" className="tabular-nums">{maskedCount}/{boxes.length} hidden</Badge>}
          </header>
          <div className="p-4 flex-1 flex flex-col gap-3">
            <NanoNotice src={src} />
            {scanned === "notext" && boxes.length === 0 ? (
              <div className="flex-1 grid place-items-center text-center py-8">
                <p className="text-sm text-muted-foreground max-w-56">No readable text in this image. If something is sensitive, drag over it on the image to black it out.</p>
              </div>
            ) : scanned === "done" && boxes.length === 0 ? (
              <div className="flex-1 grid place-items-center py-8">
                <div className="flex gap-2 items-start rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm max-w-64">
                  <CircleCheck className="size-4 text-emerald-300 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-emerald-200">No secrets found</p>
                    <p className="text-xs text-muted-foreground">Check the image yourself, and drag over anything you&apos;d rather hide.</p>
                  </div>
                </div>
              </div>
            ) : boxes.length === 0 ? (
              <div className="flex-1 grid place-items-center text-center py-8">
                <p className="text-sm text-muted-foreground max-w-56">
                  {img ? "Scan the screenshot to find emails, keys, tokens and names." : "Add a screenshot to get started."}
                </p>
              </div>
            ) : (
              <ul className="space-y-0.5 flex-1 max-h-80 overflow-auto -mx-1 pr-1">
                {boxes.map((b, i) => (
                  <li key={i} className="animate-in fade-in slide-in-from-bottom-1 duration-300 fill-mode-both" style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
                    <label className="flex gap-2.5 items-center text-sm rounded-md px-1 py-1.5 hover:bg-accent/50 cursor-pointer">
                      <Checkbox checked={!!masked[i]} onCheckedChange={() => setMasked({ ...masked, [i]: !masked[i] })} />
                      <span className="font-mono text-[11px] w-14 shrink-0 text-muted-foreground">{b.type}</span>
                      <span className={`font-mono text-xs truncate flex-1 transition-colors ${masked[i] ? "text-muted-foreground line-through" : "text-amber-300"}`}>{b.value}</span>
                      <Source by={b.by} />
                    </label>
                  </li>
                ))}
              </ul>
            )}
            {missed.length > 0 && (
              <p className="flex gap-2 text-xs text-amber-300 rounded-lg bg-amber-500/10 border border-amber-500/20 p-2.5">
                <TriangleAlert className="size-4 shrink-0" />
                <span>Found but not located on the image. Drag over these by hand: {missed.map((f) => f.value).join(", ")}</span>
              </p>
            )}
            {boxes.length > 0 && <Meter items={[
              { label: "regions hidden", value: `${maskedCount}`, good: maskedCount === boxes.length },
              { label: "bytes uploaded", value: "0", good: true },
              { label: "metadata", value: "stripped", good: true },
            ]} />}
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" onClick={download} disabled={maskedCount === 0}><Download /> Download</Button>
              <CopyButton label="Copy image" done="Redacted image copied: paste it into Slack or GitHub" get={redactedPng} disabled={maskedCount === 0} />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
