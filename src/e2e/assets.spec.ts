import { test, expect } from '@playwright/test';

test('pages load fingerprinted scripts and styles with immutable caching', async ({ page, request }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const home = await page.goto('/home');
  expect(home?.headers()['cache-control']).toBe('no-cache');
  await page.waitForLoadState('networkidle');
  const urls = await page.locator('script[src^="/javascripts/"], link[href^="/stylesheets/"]').evaluateAll((elements) =>
    elements.map((element) => element.getAttribute('src') ?? element.getAttribute('href') ?? '')
  );
  expect(urls.length).toBeGreaterThan(0);
  for (const url of urls) {
    expect(url).toMatch(/\.[a-f0-9]{20}\.built\.(js|css)$/);
    const response = await request.get(url);
    expect(response.ok(), url).toBeTruthy();
    expect(response.headers()['cache-control']).toContain('immutable');
  }
  const original = await request.get('/javascripts/home.js', { maxRedirects: 0 });
  expect(original.status()).toBe(307);
  expect(original.headers()['cache-control']).toBe('no-store');
  expect(original.headers()['location']).toMatch(/home\.[a-f0-9]{20}\.built\.js$/);
  expect(errors).toEqual([]);
});
