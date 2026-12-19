import { afterEach, expect, it, vi } from "vitest";
import { api, currentUser, sessionListener, uploadPhoto } from "../../src/api";
afterEach(() => sessionListener(() => {})());
it("an unauthenticated session completes once without recursively refreshing itself", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue(
      new Response(JSON.stringify({ message: "Please sign in." }), {
        status: 401,
      }),
    );
  vi.stubGlobal("fetch", fetcher);
  const changed = vi.fn();
  const stop = sessionListener(changed);
  expect(await currentUser()).toBeNull();
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(changed).not.toHaveBeenCalled();
  stop();
});
it("a protected request reports expiration and triggers one session refresh", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ message: "Please sign in." }), {
          status: 401,
        }),
      ),
  );
  const changed = vi.fn();
  const stop = sessionListener(changed);
  await expect(api("dishes")).rejects.toThrow("Please sign in.");
  expect(changed).toHaveBeenCalledOnce();
  stop();
});
it("does not treat an HTML deployment page as a successful login response", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("<html>Sign in</html>")),
  );
  await expect(api("session")).rejects.toThrow("unexpected response");
});
it("uploads the actual image bytes with cookies and rejects oversized files before network access", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue(
      new Response(JSON.stringify({ path: "photo-id" }), { status: 201 }),
    );
  vi.stubGlobal("fetch", fetcher);
  const photo = new Blob([new Uint8Array([255, 216, 255, 0])], {
    type: "image/jpeg",
  });
  expect(await uploadPhoto(photo)).toBe("photo-id");
  expect(fetcher).toHaveBeenCalledWith(
    "/api/photos",
    expect.objectContaining({
      method: "POST",
      body: photo,
      credentials: "include",
    }),
  );
  await expect(
    uploadPhoto(new Blob([new Uint8Array(4194305)], { type: "image/jpeg" })),
  ).rejects.toThrow("4 MB");
  expect(fetcher).toHaveBeenCalledOnce();
});
