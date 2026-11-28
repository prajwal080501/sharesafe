import { initializeApp, getApps } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from 'firebase/ai';
import { Schema } from "firebase/ai";

const app = getApps()[0] ?? initializeApp({
  apiKey: process.env.NEXT_PUBLIC_FB_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FB_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FB_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FB_APP_ID,
});

if (typeof window !== 'undefined') {
  if (location.hostname === 'localhost') (self as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(process.env.NEXT_PUBLIC_RECAPTCHA_KEY!),
    isTokenAutoRefreshEnabled: true,
  });
}

const findingsSchema = Schema.object({
  properties: {
    findings: Schema.array({
      items: Schema.object({
        properties: {
          type: Schema.enumString({ enum: ["EMAIL", "PHONE", "API_KEY", "PASSWORD", "IP", "NAME", "URL", "OTHER"] }),
          value: Schema.string(),
          reason: Schema.string(),
        },
      }),
    }),
  },
});

const ai = getAI(app, { backend: new GoogleAIBackend() });
export const scanner = getGenerativeModel(ai, {
  mode: InferenceMode.ONLY_ON_DEVICE,
  onDeviceParams: { promptOptions: { responseConstraint: findingsSchema } },
});
const issueSchema = Schema.object({
  properties: {
    title: Schema.string(),
    body: Schema.string(),
    labels: Schema.array({ items: Schema.string() }),
  },
});

export const writer = getGenerativeModel(ai, {
  mode: InferenceMode.ONLY_IN_CLOUD,
  inCloudParams: {
    model: "gemini-3.5-flash-lite", // same as the SDK's hybrid default
    generationConfig: { responseMimeType: "application/json", responseSchema: issueSchema },
  },
});