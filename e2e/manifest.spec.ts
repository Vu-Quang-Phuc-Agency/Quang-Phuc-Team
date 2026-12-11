import { expect, test } from "@playwright/test";

test("manifest có icon, shortcut và splash", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.status()).toBe(200);

  const manifest = await response.json();
  expect(manifest.icons).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ src: "/icons/icon-192.png", sizes: "192x192" }),
      expect.objectContaining({ src: "/icons/icon-512.png", sizes: "512x512" }),
      expect.objectContaining({ src: "/icons/maskable-512.png", purpose: "maskable" }),
    ]),
  );
  expect(manifest.start_url).toBe("/overview");
  expect(manifest.shortcuts).toHaveLength(3);

  const login = await request.get("/login");
  expect(login.status()).toBe(200);
  const html = await login.text();
  expect(html).toContain("apple-splash-1290x2796.png");
  expect(html).toContain('rel="apple-touch-startup-image"');
});
