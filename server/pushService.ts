import fs from "node:fs";
import http2 from "node:http2";
import { google } from "googleapis";
import { importPKCS8, SignJWT } from "jose";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const MAX_BATCH_SIZE = 100;

export type ExpoPushMessage = { to: string; title: string; body: string; data?: Record<string, unknown> };
export type NativePushMessage = ExpoPushMessage & { platform: "ios" | "android" | "web" };
type ExpoTicket = { status: "ok" | "error"; details?: { error?: string } };
export type PushResult = { sent: number; invalidTokens: string[]; errors: string[] };
const emptyResult = (): PushResult => ({ sent: 0, invalidTokens: [], errors: [] });

export function isExpoPushToken(token: string) { return /^(Expo|Exponent)PushToken\[.+\]$/.test(token); }

export async function sendExpoPushNotifications(messages: ExpoPushMessage[]): Promise<PushResult> {
  const result = emptyResult();
  for (let offset = 0; offset < messages.length; offset += MAX_BATCH_SIZE) {
    const batch = messages.slice(offset, offset + MAX_BATCH_SIZE);
    const response = await fetch(EXPO_PUSH_URL, { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(batch.map(message => ({ ...message, sound: "default" }))) });
    if (!response.ok) throw new Error(`Expo push request failed (${response.status})`);
    const payload = await response.json() as { data?: ExpoTicket[] };
    (payload.data ?? []).forEach((ticket, index) => {
      if (ticket.status === "ok") result.sent += 1;
      else if (ticket.details?.error === "DeviceNotRegistered" && batch[index]?.to) result.invalidTokens.push(batch[index].to);
      else result.errors.push(ticket.details?.error || "Expo push rejected");
    });
  }
  return result;
}

function readServiceAccount() {
  const raw = process.env.FCM_SERVICE_ACCOUNT_JSON;
  if (raw) return JSON.parse(raw) as { project_id: string; client_email: string; private_key: string };
  const file = process.env.FCM_SERVICE_ACCOUNT_FILE;
  if (file && fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8")) as { project_id: string; client_email: string; private_key: string };
  return null;
}

async function sendFcm(messages: NativePushMessage[]): Promise<PushResult> {
  const result = emptyResult();
  const serviceAccount = readServiceAccount();
  if (!serviceAccount?.project_id || !serviceAccount.client_email || !serviceAccount.private_key) { result.errors.push("FCM credentials are not configured (FCM_SERVICE_ACCOUNT_JSON or FCM_SERVICE_ACCOUNT_FILE)."); return result; }
  const auth = new google.auth.GoogleAuth({ credentials: serviceAccount, scopes: ["https://www.googleapis.com/auth/firebase.messaging"] });
  const client = await auth.getClient();
  const accessToken = await client.getAccessToken();
  if (!accessToken.token) throw new Error("FCM OAuth access token was not issued");
  for (const message of messages) {
    const response = await fetch(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(serviceAccount.project_id)}/messages:send`, { method: "POST", headers: { authorization: `Bearer ${accessToken.token}`, "content-type": "application/json" }, body: JSON.stringify({ message: { token: message.to, notification: { title: message.title, body: message.body }, data: Object.fromEntries(Object.entries(message.data ?? {}).map(([key, value]) => [key, String(value)])) } }) });
    if (response.ok) result.sent += 1; else if (response.status === 404 || response.status === 400) result.invalidTokens.push(message.to); else result.errors.push(`FCM request failed (${response.status})`);
  }
  return result;
}

async function sendApns(messages: NativePushMessage[]): Promise<PushResult> {
  const result = emptyResult();
  const keyId = process.env.APNS_KEY_ID; const teamId = process.env.APNS_TEAM_ID; const topic = process.env.APNS_TOPIC || "com.koreamall24.shop"; const keyFile = process.env.APNS_KEY_FILE;
  if (!keyId || !teamId || !keyFile || !fs.existsSync(keyFile)) { result.errors.push("APNs credentials are not configured (APNS_KEY_ID, APNS_TEAM_ID, APNS_KEY_FILE)."); return result; }
  const privateKey = await importPKCS8(fs.readFileSync(keyFile, "utf8"), "ES256");
  const jwt = await new SignJWT({ iss: teamId }).setProtectedHeader({ alg: "ES256", kid: keyId }).setIssuedAt().setExpirationTime("50m").sign(privateKey);
  const client = http2.connect(process.env.APNS_HOST || "https://api.push.apple.com");
  try {
    for (const message of messages) {
      const response = await new Promise<{ status: number; body: string }>((resolve, reject) => {
        const request = client.request({ ":method": "POST", ":path": `/3/device/${message.to}`, authorization: `bearer ${jwt}`, "apns-topic": topic, "apns-push-type": "alert", "apns-priority": "10", "content-type": "application/json" });
        let body = ""; request.setEncoding("utf8"); request.on("data", chunk => { body += chunk; }); request.on("response", headers => { request.on("end", () => resolve({ status: Number(headers[":status"]), body })); }); request.on("error", reject); request.end(JSON.stringify({ aps: { alert: { title: message.title, body: message.body }, sound: "default" }, ...(message.data ? { data: message.data } : {}) }));
      });
      if (response.status >= 200 && response.status < 300) result.sent += 1; else if (response.status === 400 || response.status === 410) result.invalidTokens.push(message.to); else result.errors.push(`APNs request failed (${response.status}): ${response.body}`);
    }
  } finally { client.close(); }
  return result;
}

export async function sendNativePushNotifications(messages: NativePushMessage[]): Promise<PushResult> {
  const result = emptyResult();
  const expo = messages.filter(message => isExpoPushToken(message.to));
  const android = messages.filter(message => message.platform === "android" && !isExpoPushToken(message.to));
  const ios = messages.filter(message => message.platform === "ios" && !isExpoPushToken(message.to));
  for (const part of await Promise.all([expo.length ? sendExpoPushNotifications(expo) : emptyResult(), android.length ? sendFcm(android) : emptyResult(), ios.length ? sendApns(ios) : emptyResult()])) { result.sent += part.sent; result.invalidTokens.push(...part.invalidTokens); result.errors.push(...part.errors); }
  return result;
}
