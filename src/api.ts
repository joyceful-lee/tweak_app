import { Capacitor, CapacitorHttp } from "@capacitor/core";
import { SecureStorage } from "@aparajita/capacitor-secure-storage";
import { Browser } from "@capacitor/browser";
import { App } from "@capacitor/app";
import type { User } from "./types";

export const native = Capacitor.isNativePlatform();
export const baseUrl = native
  ? "https://tweak.joyceful-lee.com"
  : window.location.origin;
let session: string | null = null;
let onSessionChange: () => void = () => {};
export class ApiError extends Error {
  constructor(
    message: string,
    public status = 0,
  ) {
    super(message);
  }
}
async function readSecret(key: string): Promise<string | null> {
  return native ? ((await SecureStorage.get(key)) as string | null) : null;
}
async function writeSecret(key: string, value: string | null) {
  if (native) {
    if (value === null) await SecureStorage.remove(key);
    else await SecureStorage.set(key, value);
  }
}
export function sessionListener(callback: () => void) {
  onSessionChange = callback;
  return () => {
    onSessionChange = () => {};
  };
}
export async function api<T = unknown>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  let status: number, data: unknown;
  if (native) {
    headers["X-Tweak-Client"] = "native";
    if (session) headers.Authorization = `Bearer ${session}`;
    const result = await CapacitorHttp.request({
      url: `${baseUrl}/api/${path}`,
      method,
      headers,
      data: body,
      connectTimeout: 30000,
      readTimeout: 45000,
    });
    status = result.status;
    data = result.data;
  } else {
    const result = await fetch(`/api/${path}`, {
      method,
      headers,
      credentials: "include",
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(45000),
    });
    status = result.status;
    try {
      data = await result.json();
    } catch {
      throw new ApiError(
        "The server returned an unexpected response. Please try again.",
        status,
      );
    }
  }
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      throw new ApiError("The server returned an unexpected response.", status);
    }
  }
  if (status >= 400) {
    if (status === 401 && path !== "session") onSessionChange();
    throw new ApiError(
      (data as { message?: string })?.message ||
        "The request failed. Please try again.",
      status,
    );
  }
  if (
    native &&
    data &&
    typeof data === "object" &&
    "mobileSession" in data &&
    typeof data.mobileSession === "string"
  ) {
    session = data.mobileSession;
    await writeSecret("tweak.session", session);
  }
  return data as T;
}
export async function currentUser(): Promise<User | null> {
  try {
    return (await api<{ user: User }>("session")).user;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
}
export async function signOut() {
  await api("auth/sign-out", "POST", {});
  session = null;
  await writeSecret("tweak.session", null);
}
function hex(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export async function googleSignIn() {
  if (!native) {
    window.location.assign("/api/auth/google");
    return;
  }
  const verifier = btoa(
    String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))),
  )
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
  const challenge = hex(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
  );
  const { url } = await api<{ url: string }>("auth/mobile/start", "POST", {
    challenge,
  });
  await writeSecret(
    "tweak.pending",
    JSON.stringify({
      request: new URL(url).searchParams.get("mobile"),
      verifier,
    }),
  );
  await Browser.open({ url });
}
async function handleLink(value: string) {
  const url = new URL(value);
  if (url.protocol !== "com.tweakapp:" || url.hostname !== "login") return;
  const pending = await readSecret("tweak.pending");
  if (!pending)
    throw new ApiError("This login request has expired. Please try again.");
  const saved = JSON.parse(pending) as { request: string; verifier: string };
  if (saved.request !== url.searchParams.get("request"))
    throw new ApiError("This login link does not match this device.");
  await api("auth/mobile/exchange", "POST", {
    ...saved,
    code: url.searchParams.get("code"),
  });
  await writeSecret("tweak.pending", null);
  await Browser.close().catch(() => {});
  onSessionChange();
}
export async function initialize(onError: (message: string) => void) {
  if (!native) return () => {};
  session = await readSecret("tweak.session");
  const handler = await App.addListener("appUrlOpen", ({ url }) => {
    handleLink(url).catch((e) => onError(errorMessage(e)));
  });
  const resume = await App.addListener("appStateChange", ({ isActive }) => {
    if (isActive) onSessionChange();
  });
  const launch = await App.getLaunchUrl();
  if (launch)
    await handleLink(launch.url).catch((e) => onError(errorMessage(e)));
  return () => {
    void handler.remove();
    void resume.remove();
  };
}
export function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}
export async function uploadPhoto(file: Blob): Promise<string> {
  if (file.size > 4194304)
    throw new ApiError("Choose a photo smaller than 4 MB.");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new ApiError("Choose a JPEG, PNG, or WebP image.");
  let status: number, data: { path?: string; message?: string };
  if (native) {
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = () => reject(new Error("Could not read photo."));
      reader.readAsDataURL(file);
    });
    const result = await CapacitorHttp.post({
      url: `${baseUrl}/api/photos`,
      headers: {
        "Content-Type": file.type,
        "X-Tweak-Client": "native",
        ...(session ? { Authorization: `Bearer ${session}` } : {}),
      },
      data: base64,
      dataType: "file",
      readTimeout: 45000,
    });
    status = result.status;
    data = result.data;
  } else {
    const result = await fetch("/api/photos", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": file.type },
      body: file,
      signal: AbortSignal.timeout(45000),
    });
    status = result.status;
    data = await result.json();
  }
  if (status >= 400 || !data.path)
    throw new ApiError(data.message || "Photo upload failed.", status);
  return data.path;
}
export async function photoSource(id: string): Promise<string> {
  if (!native) return `/api/photos/${encodeURIComponent(id)}`;
  const result = await CapacitorHttp.get({
    url: `${baseUrl}/api/photos/${encodeURIComponent(id)}`,
    headers: session ? { Authorization: `Bearer ${session}` } : {},
    responseType: "arraybuffer",
  });
  if (result.status !== 200)
    throw new ApiError("Photo could not load.", result.status);
  return `data:${result.headers["content-type"] || result.headers["Content-Type"] || "image/jpeg"};base64,${result.data}`;
}
