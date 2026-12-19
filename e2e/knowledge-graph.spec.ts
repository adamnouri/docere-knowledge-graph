import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';

interface ErrorCollector {
  consoleErrors: string[];
  pageErrors: string[];
}

function attachErrorListeners(page: Page): ErrorCollector {
  const collector: ErrorCollector = {
    consoleErrors: [],
    pageErrors: [],
  };

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      collector.consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    collector.pageErrors.push(err.message);
  });

  return collector;
}

function assertNoRuntimeErrors(collector: ErrorCollector): void {
  expect(collector.consoleErrors, `Console errors: ${collector.consoleErrors.join('; ')}`).toEqual(
    [],
  );
  expect(collector.pageErrors, `Page errors: ${collector.pageErrors.join('; ')}`).toEqual([]);
}

async function getModeButton(page: Page, label: 'Curriculum' | 'Mastery' | 'Intervention'): Promise<Locator> {
  const tab = page.getByRole('tab', { name: new RegExp(`^\\s*${label}`, 'i') });
  if ((await tab.count()) > 0) {
    return tab.first();
  }
  return page.getByRole('button', { name: new RegExp(`^\\s*${label}(\\s+mode)?\\s*$`, 'i') }).first();
}

async function getStudentSelect(page: Page): Promise<Locator> {
  const selects = page.locator('select');
  const count = await selects.count();
  for (let i = 0; i < count; i += 1) {
    const candidate = selects.nth(i);
    const optionTexts = await candidate.locator('option').allTextContents();
    if (optionTexts.some((text) => /all students|classroom/i.test(text))) {
      return candidate;
    }
  }
  if (count >= 2) {
    return selects.nth(1);
  }
  return selects.first();
}

async function assertCanvasHealthy(page: Page): Promise<{ width: number; height: number }> {
  const canvas = page.locator('canvas').first();
  await expect(canvas).toBeVisible({ timeout: 15000 });

  let metrics = { cssWidth: 0, cssHeight: 0, bufferWidth: 0, bufferHeight: 0 };
  await expect
    .poll(
      async () => {
        metrics = await canvas.evaluate((el) => {
          const canvasEl = el as HTMLCanvasElement;
          const rect = canvasEl.getBoundingClientRect();
          return {
            cssWidth: rect.width,
            cssHeight: rect.height,
            bufferWidth: canvasEl.width,
            bufferHeight: canvasEl.height,
          };
        });
        return metrics.cssWidth > 300 && metrics.cssHeight > 250 && metrics.bufferWidth > 300;
      },
      { timeout: 10000, message: 'Expected R3F canvas to resize beyond default 300x150' },
    )
    .toBe(true);

  const cssAspect = metrics.cssWidth / metrics.cssHeight;
  const bufferAspect = metrics.bufferWidth / metrics.bufferHeight;
  expect(Math.abs(cssAspect - bufferAspect)).toBeLessThan(0.2);

  return { width: metrics.cssWidth, height: metrics.cssHeight };
}

test.describe('Docere 3D Knowledge Graph E2E & Performance', () => {
  test('renders WebGL canvas cleanly with healthy aspect ratio on desktop and tablet viewports', async ({
    page,
  }) => {
    const errors = attachErrorListeners(page);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await assertCanvasHealthy(page);

    await page.setViewportSize({ width: 1024, height: 768 });
    await page.waitForTimeout(250);
    await assertCanvasHealthy(page);

    assertNoRuntimeErrors(errors);
  });

  test('switches all 3 modes (Curriculum, Mastery, Intervention) and updates students dynamically', async ({
    page,
  }) => {
    const errors = attachErrorListeners(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await assertCanvasHealthy(page);

    const masteryBtn = await getModeButton(page, 'Mastery');
    await masteryBtn.click();
    await expect(page.getByText(/mastered|developing|needs attention/i).first()).toBeVisible();

    const studentSelect = await getStudentSelect(page);
    const options = await studentSelect.locator('option').evaluateAll((opts) =>
      opts.map((opt) => ({
        value: (opt as HTMLOptionElement).value,
        label: opt.textContent ?? '',
      })),
    );
    const nonEmptyStudents = options.filter((opt) => opt.value !== '' && opt.value !== 'all');
    expect(nonEmptyStudents.length).toBeGreaterThanOrEqual(2);

    const firstStudent = nonEmptyStudents[0];
    const secondStudent = nonEmptyStudents[1];
    if (firstStudent && secondStudent) {
      await studentSelect.selectOption(firstStudent.value);
      const firstBodyText = await page.locator('body').innerText();

      await studentSelect.selectOption(secondStudent.value);
      await page.waitForTimeout(150);
      const secondBodyText = await page.locator('body').innerText();
      expect(secondBodyText).not.toEqual(firstBodyText);
    }

    const interventionBtn = await getModeButton(page, 'Intervention');
    await interventionBtn.click();
    await expect(page.getByText(/intervention|bottleneck|hypothesis|review/i).first()).toBeVisible();

    const curriculumBtn = await getModeButton(page, 'Curriculum');
    await curriculumBtn.click();
    await expect(page.getByText(/curriculum|prerequisite/i).first()).toBeVisible();

    assertNoRuntimeErrors(errors);
  });

  test('toggles Perspective, Orthographic, and 2D Accessible modes and inspects selected concepts', async ({
    page,
  }) => {
    const errors = attachErrorListeners(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await assertCanvasHealthy(page);

    const orthoBtn = page.getByRole('button', { name: /orthographic/i }).first();
    await orthoBtn.click();
    await assertCanvasHealthy(page);

    const accessibleBtn = page.getByRole('button', { name: /2d|accessible/i }).first();
    await accessibleBtn.click();

    const recursionNode = page.getByRole('button', { name: /recursion/i }).first();
    await expect(recursionNode).toBeVisible();
    await recursionNode.click();

    await expect(page.getByRole('heading', { name: /recursion/i }).first()).toBeVisible();

    const perspectiveBtn = page.getByRole('button', { name: /perspective/i }).first();
    await perspectiveBtn.click();
    const { width, height } = await assertCanvasHealthy(page);

    const canvas = page.locator('canvas').first();
    await canvas.click({ position: { x: Math.round(width / 2), y: Math.round(height / 2) } });

    const resetBtn = page.getByRole('button', { name: /reset/i }).first();
    if (await resetBtn.isVisible()) {
      await resetBtn.click();
    }

    assertNoRuntimeErrors(errors);
  });

  test('measures frame and mode-switch responsiveness without stalls', async ({ page }, testInfo) => {
    const errors = attachErrorListeners(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    const loadStart = Date.now();
    await page.goto('/');
    await assertCanvasHealthy(page);
    const loadDurationMs = Date.now() - loadStart;

    const switchStart = Date.now();
    await (await getModeButton(page, 'Mastery')).click();
    await (await getModeButton(page, 'Intervention')).click();
    await (await getModeButton(page, 'Curriculum')).click();
    const modeSwitchDurationMs = Date.now() - switchStart;

    const canvas = page.locator('canvas').first();
    const box = await canvas.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.45, { steps: 10 });
      await page.mouse.up();
    }

    const rafStats = await page.evaluate(
      () =>
        new Promise<{ frameCount: number; totalMs: number; maxFrameGapMs: number }>((resolve) => {
          const timestamps: number[] = [];
          const sample = (now: number) => {
            timestamps.push(now);
            if (timestamps.length >= 25) {
              let maxGap = 0;
              for (let i = 1; i < timestamps.length; i += 1) {
                const gap = (timestamps[i] ?? 0) - (timestamps[i - 1] ?? 0);
                if (gap > maxGap) maxGap = gap;
              }
              const first = timestamps[0] ?? 0;
              const last = timestamps[timestamps.length - 1] ?? 0;
              resolve({
                frameCount: timestamps.length,
                totalMs: Math.round(last - first),
                maxFrameGapMs: Math.round(maxGap),
              });
              return;
            }
            window.requestAnimationFrame(sample);
          };
          window.requestAnimationFrame(sample);
        }),
    );

    await testInfo.attach('performance-metrics', {
      body: JSON.stringify(
        {
          loadDurationMs,
          modeSwitchDurationMs,
          rafStats,
        },
        null,
        2,
      ),
      contentType: 'application/json',
    });

    expect(loadDurationMs).toBeLessThan(15000);
    expect(modeSwitchDurationMs).toBeLessThan(5000);
    expect(rafStats.frameCount).toBeGreaterThanOrEqual(25);

    assertNoRuntimeErrors(errors);
  });

  test('captures mode screenshots when CAPTURE_SCREENSHOTS=1', async ({ page }) => {
    test.skip(process.env.CAPTURE_SCREENSHOTS !== '1', 'Set CAPTURE_SCREENSHOTS=1 to capture screenshots');

    const errors = attachErrorListeners(page);
    const screenshotsDir = path.resolve(process.cwd(), 'docs/screenshots');
    fs.mkdirSync(screenshotsDir, { recursive: true });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await assertCanvasHealthy(page);

    // Select Recursion via 2D accessible mode so the inspector sidebar is populated, then return to 3D Perspective
    await page.getByRole('button', { name: /2d|accessible/i }).first().click();
    const recursionNode = page.getByRole('button', { name: /recursion/i }).first();
    if (await recursionNode.isVisible()) {
      await recursionNode.click();
    }
    await page.getByRole('button', { name: /perspective/i }).first().click();
    await assertCanvasHealthy(page);
    await page.waitForTimeout(500);

    await (await getModeButton(page, 'Curriculum')).click();
    await page.waitForTimeout(450);
    await page.screenshot({
      path: path.join(screenshotsDir, 'curriculum-mode.png'),
      fullPage: true,
    });

    await (await getModeButton(page, 'Mastery')).click();
    await page.waitForTimeout(450);
    await page.screenshot({
      path: path.join(screenshotsDir, 'mastery-mode.png'),
      fullPage: true,
    });

    await (await getModeButton(page, 'Intervention')).click();
    const studentSelect = await getStudentSelect(page);
    const options = await studentSelect.locator('option').evaluateAll((opts) =>
      opts.map((opt) => ({
        value: (opt as HTMLOptionElement).value,
        label: opt.textContent ?? '',
      })),
    );
    const interventionStudent =
      options.find((opt) => /call-stack|noah|support/i.test(opt.label)) ??
      options.find((opt) => opt.value !== '' && opt.value !== 'all');
    if (interventionStudent) {
      await studentSelect.selectOption(interventionStudent.value);
    }
    await page.waitForTimeout(500);
    await page.screenshot({
      path: path.join(screenshotsDir, 'intervention-mode.png'),
      fullPage: true,
    });

    assertNoRuntimeErrors(errors);
  });
});
