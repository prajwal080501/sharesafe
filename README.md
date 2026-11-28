# ShareSafe

**Share the bug, not the secrets.**

Developers leak secrets when they share logs and screenshots: in GitHub issues, AI chats, Slack and support tickets. ShareSafe finds and removes the sensitive parts **on your own device**, shows you exactly what will be shared, and only then lets a cloud model write the GitHub issue from the redacted copy.

Built for the Firebase Hybrid AI Hackathon with **Firebase AI Logic hybrid inference**: Gemini Nano in Chrome on the device, and Gemini in the cloud.

## What it does

| Step | Where it runs | What happens |
|---|---|---|
| 1. Scan | On device | Regex rules plus Gemini Nano find emails, phone numbers, API keys, tokens, IPs, passwords and names. |
| 2. Review | On device | Each finding shows which scanner caught it (`regex` or `nano`). Untick anything you want to keep. |
| 3. Consent | On device | The cloud button stays locked until you approve the exact redacted preview. |
| 4. Write | In the cloud | Gemini turns **only the redacted text** into a structured GitHub issue. One click opens it prefilled in your repo, or copies it formatted for Slack or as Markdown. |

**Screenshots** work the same way. On-device OCR (Tesseract.js, WebAssembly) finds every word and its position. Regex and Nano decide which words are sensitive, and those regions are filled solid black: blurred text can often be recovered, so ShareSafe doesn't blur. The downloaded PNG is re-encoded, which also strips EXIF metadata. The image is never uploaded.

### Privacy, shown rather than claimed

- Every step carries an **ON DEVICE** or **IN CLOUD** badge, and shows the SDK's own `inferenceSource` for each model call.
- The privacy meter counts the secrets that were masked and then **checks the exact payload sent to the cloud** for any of them.
- **Works offline.** Scanning text and screenshots needs no network. The OCR engine and language data are served from the app itself, not a CDN. Only the cloud-writing step needs a connection.

### Built for real teams

- **Your own rules.** In Settings, add words your team never wants shared, like company or customer names, internal domains and project codenames, or `/regex/` patterns. They run on the device alongside the built-in rules.
- **Send to Slack.** Paste a channel's Incoming Webhook URL in Settings, and the redacted issue posts straight to the channel. Webhooks reject browser requests, so a small forwarding route ([`app/api/slack/route.ts`](app/api/slack/route.ts)) passes the message on. It accepts only `hooks.slack.com` URLs and stores or logs nothing.
- **History.** Your last 8 redacted reports are kept in this browser to reopen or resend. Raw text is never stored.
- **Clear unhappy paths.** A first-visit explainer covers where data goes. There are clear messages for Nano unavailable (regex only), offline, cloud failures such as App Check or quota errors, and "no secrets found".

## How ShareSafe uses Firebase AI Logic hybrid inference

ShareSafe uses both sides of hybrid inference, and decides which side each step runs on based on the privacy boundary:

| Model | Mode | Why |
|---|---|---|
| `scanner` ([`lib/firebase.ts`](lib/firebase.ts)) | `InferenceMode.ONLY_ON_DEVICE`: Gemini Nano in Chrome, with a JSON `responseConstraint` | It reads the **raw** log, so it must never fall back to the cloud. If Nano isn't available, ShareSafe drops to regex only rather than sending raw data anywhere. |
| `writer` ([`lib/firebase.ts`](lib/firebase.ts)) | `InferenceMode.ONLY_IN_CLOUD`: Gemini, with a JSON `responseSchema` | It only ever sees the **redacted** text, after consent, and does the heavier writing job. |

We deliberately don't use `PREFER_ON_DEVICE` for the scanner. A silent cloud fallback would send raw secrets to the cloud, which is exactly what ShareSafe exists to prevent. The `inferenceSource` of every call is shown in the UI, so you can see where each step ran.

Firebase **App Check** (reCAPTCHA Enterprise) protects the AI Logic calls.

## Architecture

```mermaid
flowchart LR
  subgraph Device["Your browser (nothing leaves)"]
    In["Log text or screenshot"] --> OCR["Tesseract.js OCR<br/>(screenshots only)"]
    In --> Scan
    OCR --> Scan["Regex rules + Gemini Nano<br/>InferenceMode.ONLY_ON_DEVICE"]
    Scan --> Review["Review and untick<br/>(+ manual boxes)"]
    Review --> Redacted["Redacted text / PNG"]
    Redacted --> Consent{"User consents?"}
  end
  Consent -- "redacted text only" --> Cloud["Gemini via Firebase AI Logic<br/>InferenceMode.ONLY_IN_CLOUD<br/>JSON responseSchema"]
  Cloud --> Issue["Title, body, labels"]
  Issue --> GH["github.com/owner/repo/issues/new<br/>(prefilled)"]
  AppCheck["Firebase App Check<br/>reCAPTCHA Enterprise"] -.protects.-> Cloud
```

| File | Role |
|---|---|
| [`lib/firebase.ts`](lib/firebase.ts) | Firebase app, App Check, the on-device `scanner` and the cloud `writer` (both with JSON schemas) |
| [`lib/regex.ts`](lib/regex.ts) | Deterministic rules and the merge that removes duplicates between regex and Nano |
| [`lib/scan.ts`](lib/scan.ts) | Regex + Nano scan, falling back to regex only if Nano is unavailable |
| [`app/TextRedactor.tsx`](app/TextRedactor.tsx) | Text flow: scan, review, consent, write, open in GitHub |
| [`app/ScreenshotRedactor.tsx`](app/ScreenshotRedactor.tsx) | Screenshot flow: OCR, locate findings, black out, download |
| [`scripts/copy-ocr-assets.mjs`](scripts/copy-ocr-assets.mjs) | Copies the OCR engine into `public/` so it works offline |

## Run it locally

**Requirements:** Node 20+, and a Chrome version with the built-in Prompt API (Gemini Nano) enabled. Without Nano, scanning still works with regex only, and the UI says so.

1. Create a Firebase project. Enable **Firebase AI Logic** with the Gemini Developer API, and set up **App Check** with reCAPTCHA Enterprise.
2. Create `.env.local`:
   ```
   NEXT_PUBLIC_FB_API_KEY=
   NEXT_PUBLIC_FB_AUTH_DOMAIN=
   NEXT_PUBLIC_FB_PROJECT_ID=
   NEXT_PUBLIC_FB_APP_ID=
   NEXT_PUBLIC_RECAPTCHA_KEY=
   ```
3. Install and run:
   ```
   npm install
   npm run dev
   ```
4. On `localhost`, the browser console prints an App Check debug token. Register it under App Check → Apps → Manage debug tokens.

## Deploy (Vercel)

1. Import the repo into Vercel and add the five `NEXT_PUBLIC_*` variables above.
2. Add the Vercel domain to the reCAPTCHA Enterprise key's allowed domains. Production uses real App Check, and debug tokens are only enabled on `localhost`.
3. `npm run build` copies the OCR assets automatically (`prebuild`).

## Built during the submission period

The whole project was built during #BuildHybridAI 2026 (Nov 11–30, 2026), starting from the `create-next-app` template (the repo's first commit). Everything else was built during the contest: the on-device and cloud models, the regex rules and merge logic, the consent gate, the GitHub handoff, screenshot redaction, the privacy meter, offline support and the UI. It was built with the help of AI coding assistants.

## Open-source software used

| Package | License | Used for |
|---|---|---|
| [Next.js](https://nextjs.org), React, Tailwind CSS | MIT | App framework and styling |
| [Firebase JS SDK](https://github.com/firebase/firebase-js-sdk) | Apache-2.0 | Firebase AI Logic, App Check |
| [tesseract.js](https://github.com/naptha/tesseract.js) and tesseract.js-core | Apache-2.0 | On-device OCR for screenshots (word positions only) |
| [@tesseract.js-data/eng](https://www.npmjs.com/package/@tesseract.js-data/eng) | MIT | English OCR language data, served locally |

ShareSafe builds on top of these: OCR only provides word positions. Deciding what's sensitive, the review flow, the consent gate and the redaction are ShareSafe's own.

## License

[Apache-2.0](LICENSE)

## Limits

- Nano's findings depend on the model. Regex always runs as a safety net, and you can draw boxes on screenshots by hand.
- Text redaction replaces each finding's exact value. If Nano reports a value that doesn't match the text exactly, it won't be replaced: check the preview.
- GitHub applies prefilled labels only if they already exist in the repo and you have triage access.
