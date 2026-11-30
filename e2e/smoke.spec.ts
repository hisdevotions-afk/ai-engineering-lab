import { expect, test } from '@playwright/test';

test('rotas principais carregam', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'AI Engineering Lab' })).toBeVisible();
  await page.goto('/labs');
  await expect(page.getByRole('heading', { name: 'Labs' })).toBeVisible();
});
