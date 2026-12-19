import { beforeEach, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";
const mock = vi.hoisted(() => ({
  request: vi.fn(),
  post: vi.fn(),
  get: vi.fn(),
  storageGet: vi.fn(),
  storageSet: vi.fn(),
  remove: vi.fn(),
  open: vi.fn(),
  listeners: new Map<string, (event: any) => void>(),
}));
vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => true },
  CapacitorHttp: { request: mock.request, post: mock.post, get: mock.get },
}));
vi.mock("@aparajita/capacitor-secure-storage", () => ({
  SecureStorage: {
    get: mock.storageGet,
    set: mock.storageSet,
    remove: mock.remove,
  },
}));
vi.mock("@capacitor/browser", () => ({
  Browser: { open: mock.open, close: vi.fn().mockResolvedValue(undefined) },
}));
vi.mock("@capacitor/app", () => ({
  App: {
    addListener: vi.fn(async (name: string, handler: (event: any) => void) => {
      mock.listeners.set(name, handler);
      return { remove: vi.fn() };
    }),
    getLaunchUrl: vi.fn().mockResolvedValue(undefined),
  },
}));
beforeEach(() => {
  vi.resetModules();
  mock.listeners.clear();
  for (const fn of [
    mock.request,
    mock.post,
    mock.get,
    mock.storageGet,
    mock.storageSet,
    mock.remove,
    mock.open,
  ])
    fn.mockReset();
  mock.storageSet.mockResolvedValue(undefined);
  mock.remove.mockResolvedValue(true);
  mock.storageGet.mockImplementation(async (key: string) =>
    key === "tweak.session" ? "stored-provider-session" : null,
  );
});
it("native requests load secure storage and send credentials only in the authorization header", async () => {
  const { initialize, api } = await import("../../src/api");
  await initialize(() => {});
  mock.request.mockResolvedValue({
    status: 200,
    data: { user: { id: "user" } },
  });
  await api("session");
  expect(mock.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: "https://tweak.joyceful-lee.com/api/session",
      headers: expect.objectContaining({
        Authorization: "Bearer stored-provider-session",
        "X-Tweak-Client": "native",
      }),
    }),
  );
  expect(mock.request.mock.calls[0][0].headers).not.toHaveProperty("origin");
});
it("native login sessions returned by the server are saved in secure device storage", async () => {
  const { initialize, api } = await import("../../src/api");
  await initialize(() => {});
  mock.request.mockResolvedValue({
    status: 200,
    data: { mobileSession: "new-provider-session" },
  });
  await api("auth/sign-in/email", "POST", {
    email: "test@example.invalid",
    password: "synthetic-test-password",
  });
  expect(mock.storageSet).toHaveBeenCalledWith(
    "tweak.session",
    "new-provider-session",
  );
});
it("native Google sign-in binds the return to a device verifier kept in secure storage", async () => {
  vi.stubGlobal("crypto", webcrypto);
  const { initialize, googleSignIn } = await import("../../src/api");
  await initialize(() => {});
  mock.request.mockResolvedValue({
    status: 200,
    data: {
      url: "https://tweak.joyceful-lee.com/api/auth/google?mobile=request-id",
    },
  });
  mock.open.mockResolvedValue(undefined);
  await googleSignIn();
  expect(mock.request.mock.calls[0][0].data.challenge).toMatch(
    /^[a-f0-9]{64}$/,
  );
  const pending = JSON.parse(mock.storageSet.mock.calls[0][1]);
  expect(pending.request).toBe("request-id");
  expect(pending.verifier.length).toBeGreaterThanOrEqual(43);
  expect(mock.open).toHaveBeenCalledWith({
    url: "https://tweak.joyceful-lee.com/api/auth/google?mobile=request-id",
  });
});
it("native photo uploads use binary transport rather than sending base64 text as an image", async () => {
  const { initialize, uploadPhoto } = await import("../../src/api");
  await initialize(() => {});
  mock.post.mockResolvedValue({ status: 201, data: { path: "new-photo" } });
  expect(
    await uploadPhoto(
      new Blob([new Uint8Array([255, 216, 255, 0])], { type: "image/jpeg" }),
    ),
  ).toBe("new-photo");
  expect(mock.post).toHaveBeenCalledWith(
    expect.objectContaining({
      dataType: "file",
      data: "/9j/AA==",
      headers: expect.objectContaining({ "Content-Type": "image/jpeg" }),
    }),
  );
});
