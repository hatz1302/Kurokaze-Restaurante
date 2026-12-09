// Run from frontend after installing @playwright/test locally (no-save).
// npx playwright test tests/signature.spec.cjs --workers=1
const { test, expect } = require('@playwright/test');
const url = process.env.KURO_QR_URL;
for (const width of [320, 390, 768, 1440]) {
  test('Signature menu at ' + width + 'px', async ({ page }) => {
    test.skip(!url, 'Set KURO_QR_URL to the local test table menu URL');
    await page.setViewportSize({ width, height: 850 });
    await page.goto(url);
    await expect(page.locator('.signature-category').first()).toBeVisible();
    const noOverflow = async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBeTruthy();
    };
    await noOverflow();
    await page.locator('.signature-category').first().click();
    await expect(page.locator('.signature-product').first()).toBeVisible();
    await noOverflow();
    await page.locator('.signature-product').first().click();
    await expect(page.locator('.signature-title')).toBeVisible();
    await noOverflow();
    const add = page.locator('.signature-add');
    if (await add.isVisible() && await add.isEnabled()) {
      const increase = page.getByRole('button', { name: 'Aumentar cantidad', exact: true });
      if (await increase.isEnabled()) {
        await increase.click();
        await expect(page.locator('.signature-quantity strong')).toHaveText('2');
      }
      await add.click();
      await page.getByRole('button', { name: /Mi orden \(/ }).click();
      await expect(page.locator('.signature-cart')).toBeVisible();
      await expect(page.locator('.signature-cart-line').first()).toBeVisible();
      await noOverflow();
    }
    await page.screenshot({ path: test.info().outputPath('signature.png'), fullPage: true });
  });
}
