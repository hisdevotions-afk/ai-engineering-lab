import { expect, test } from '@playwright/test';

test('rotas principais carregam', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'AI Engineering Lab' })).toBeVisible();
  await page.goto('/aprender/praticar');
  await expect(page.getByRole('heading', { name: /praticar/i })).toBeVisible();
});
