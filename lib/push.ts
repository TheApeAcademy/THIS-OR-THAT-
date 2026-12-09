"use client";

import { savePushSubscriptionAction, deletePushSubscriptionAction } from "@/lib/actions/push";

// Public half of the VAPID pair; the private half is a Supabase function secret.
export const VAPID_PUBLIC_KEY =
  "BLhkpv0GFIa-TQMcr9VVVTL2WWwUOLGdclDiL9IYDADCrpx7k3IF9wffYNxZVFkL-DrcrBdztOjhRXIJMnbmln8";

export type PushState = "unsupported" | "ios-install" | "denied" | "on" | "off";

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration() {
  return navigator.serviceWorker.getRegistration("/") ?? navigator.serviceWorker.ready;
}

export async function getPushState(): Promise<PushState> {
  if (typeof window === "undefined") return "unsupported";
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  // iPhone only allows web push once the app is added to the Home Screen.
  if (isIos() && !isStandalone()) return "ios-install";
  if (!supported) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

async function save(sub: PushSubscription) {
  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return { error: "This browser gave us a broken subscription." };
  return savePushSubscriptionAction({
    endpoint: json.endpoint,
    p256dh: json.keys.p256dh,
    auth: json.keys.auth,
    userAgent: navigator.userAgent,
  });
}

export async function enablePush(): Promise<{ error?: string }> {
  const state = await getPushState();
  if (state === "ios-install") return { error: "On iPhone, add This or That to your Home Screen first (Share → Add to Home Screen)." };
  if (state === "unsupported") return { error: "This browser doesn't support notifications." };
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return { error: "Notifications are blocked - allow them for this site in your browser settings." };
  }
  const reg = await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  const sub =
    existing ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) }));
  return save(sub);
}

export async function disablePush(): Promise<void> {
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await deletePushSubscriptionAction(sub.endpoint).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}

// On every app open: if this device has notifications on, make sure the
// server has its current subscription under the signed-in user (browsers
// rotate subscriptions, and a shared device may have changed hands).
export async function syncPush(): Promise<void> {
  if ((await getPushState()) !== "on") return;
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) await save(sub);
}
