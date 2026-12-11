import { expect, test } from "./helpers";

// The app needs no internet connection: everything, fonts included, comes
// from this computer.

test("every page works with requests outside this computer blocked", async ({ page }) => {
  const outside: string[] = [];
  await page.route("**/*", (route) => {
    const { hostname } = new URL(route.request().url());
    if (hostname === "localhost" || hostname === "127.0.0.1") return route.continue();
    outside.push(route.request().url());
    return route.abort();
  });

  for (const path of ["/", "/pipeline", "/organizations", "/contacts", "/deals"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }

  // The three brand fonts are bundled and loaded.
  await page.goto("/");
  await expect(page.getByTestId("revenue-chart")).toBeVisible();
  const families = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, ""));
  });
  for (const family of ["Instrument Sans", "Instrument Serif", "JetBrains Mono"]) {
    expect(families).toContain(family);
  }

  expect(outside).toEqual([]);
});
