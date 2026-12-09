const PIXEL_BUDGETS = Object.freeze({
  desktop: Object.freeze({ low: 1600000, medium: 3500000, high: 5000000 }),
  touch: Object.freeze({ low: 1100000, medium: 2000000, high: 3100000 }),
});

const positive = (number, fallback) => Number.isFinite(number) && number > 0 ? number : fallback;

/** Cap actual rendered pixels while leaving CSS coordinates and hit areas unchanged. */
export function drawingPixelRatio(width, height, deviceRatio, preset, { touch = false, software = false } = {}) {
  const cssPixels = positive(width, 1) * positive(height, 1);
  const budgets = PIXEL_BUDGETS[touch ? 'touch' : 'desktop'];
  const budget = software ? (touch ? 700000 : 950000) : (budgets[preset.name] ?? budgets.medium);
  return Math.min(positive(deviceRatio, 1), positive(preset.pixelRatio, 1), Math.sqrt(budget / cssPixels));
}
