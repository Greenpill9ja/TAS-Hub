import { expect, test } from "@playwright/test";

const railLabels = [
    "Logo construction",
    "Colour palette",
    "Original hub icons",
    "Impact illustrations",
    "Colour logo files",
    "Monochrome logo files",
];

test.describe("mobile swipe without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("all six rails start in a horizontal row with the next card peeking", async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 812 });
        await page.goto("/brand");

        for (const label of railLabels) {
            const track = page.getByRole("list", { name: label, exact: true });
            await expect(track).toHaveCSS("display", "flex");
            await expect(track).toHaveCSS("overflow-x", "auto");
            const geometry = await track.evaluate(list => {
                const [first, second] = [...list.children].map(child => child.getBoundingClientRect());
                return {
                    scrollWidth: list.scrollWidth,
                    clientWidth: list.clientWidth,
                    peek: list.getBoundingClientRect().right - second.left,
                    offsetY: Math.abs(first.top - second.top),
                };
            });
            expect(geometry.scrollWidth, label).toBeGreaterThan(geometry.clientWidth);
            expect(geometry.peek, label).toBeGreaterThan(0);
            expect(geometry.offsetY, label).toBeLessThan(1);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    });
});

test("mobile brand cards can be browsed or expanded without widening the page", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/brand");

    const controls = page.getByRole("group", { name: "Original hub icons controls", exact: true });
    const track = page.getByRole("list", { name: "Original hub icons", exact: true });
    const previous = controls.getByRole("button", { name: /previous card/i });
    await expect(previous).toBeDisabled();
    await expect.poll(() => track.evaluate(list => list.scrollWidth - list.clientWidth)).toBeGreaterThan(0);

    await controls.getByRole("button", { name: /next card/i }).click();
    await expect.poll(() => track.evaluate(list => list.scrollLeft)).toBeGreaterThan(0);
    await previous.click();
    await expect.poll(() => track.evaluate(list => list.scrollLeft)).toBe(0);

    await controls.getByRole("button", { name: "View all", exact: true }).click();
    await expect(controls.getByRole("button", { name: "Back to swipe view" })).toHaveAttribute("aria-expanded", "true");
    await expect(track).toHaveCSS("display", "grid");
    await expect(track.getByRole("listitem")).toHaveCount(6);
    const lastDownload = track.getByRole("link", { name: "Download Hub infrastructure illustration (PNG)" });
    await lastDownload.scrollIntoViewIfNeeded();
    await expect(lastDownload).toBeInViewport();
    await expect.poll(() => track.evaluate(list => list.scrollWidth - list.clientWidth)).toBeLessThanOrEqual(1);
    await controls.getByRole("button", { name: "Back to swipe view" }).click();
    await expect.poll(() => track.evaluate(list => list.scrollWidth - list.clientWidth)).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});

test("desktop brand cards remain in a grid and the brand kit is downloadable", async ({ page, request }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/brand");

    const track = page.getByRole("list", { name: "Colour palette", exact: true });
    await expect(track.getByRole("listitem")).toHaveCount(4);
    await expect(track).toHaveCSS("display", "grid");
    await expect.poll(() => track.evaluate(list => list.scrollWidth - list.clientWidth)).toBeLessThanOrEqual(1);
    await expect(page.getByRole("group", { name: "Colour palette controls" })).toBeHidden();

    const kit = page.getByRole("link", { name: "Download full kit (ZIP)" });
    await expect(kit).toHaveAttribute("href", "/brand-assets/tas-brand-kit-v3.zip");
    const response = await request.get("/brand-assets/tas-brand-kit-v3.zip");
    expect(response.ok()).toBe(true);
    expect((await response.body()).readUInt32BE(0)).toBe(0x504b0304);
});
