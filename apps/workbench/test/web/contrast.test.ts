import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

type Rgb = [number, number, number];

function parseRgb(value: string): Rgb {
  const match = value.match(/rgb\(\s*(\d+)\s+(\d+)\s+(\d+)/);
  if (!match) {
    throw new Error(`Unsupported rgb token: ${value}`);
  }
  return [Number(match[1]) / 255, Number(match[2]) / 255, Number(match[3]) / 255];
}

function parseOklch(value: string): Rgb {
  const match = value.match(/oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
  if (!match) {
    throw new Error(`Unsupported oklch token: ${value}`);
  }

  const lightness = Number(match[1]);
  const chroma = Number(match[2]);
  const hue = (Number(match[3]) * Math.PI) / 180;
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);

  const lPrime = lightness + 0.3963377774 * a + 0.2158037573 * b;
  const mPrime = lightness - 0.1055613458 * a - 0.0638541728 * b;
  const sPrime = lightness - 0.0894841775 * a - 1.291485548 * b;

  const l = lPrime ** 3;
  const m = mPrime ** 3;
  const s = sPrime ** 3;

  const red = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const green = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const blue = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  const toSrgb = (channel: number) => {
    const clamped = Math.max(0, Math.min(1, channel));
    return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;
  };

  return [toSrgb(red), toSrgb(green), toSrgb(blue)];
}

function parseColor(value: string): Rgb {
  return value.startsWith('oklch') ? parseOklch(value) : parseRgb(value);
}

function luminance(color: Rgb): number {
  const linear = color.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(a: Rgb, b: Rgb): number {
  const first = luminance(a);
  const second = luminance(b);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

const css = readFileSync(
  path.resolve(process.cwd(), 'apps/workbench/src/web/styles/tokens.css'),
  'utf8',
);

const darkBlock = css.match(/:root\s*\{([^}]*)\}/)?.[1] ?? '';
const lightBlock = css.match(/:root\[data-theme='light'\]\s*\{([^}]*)\}/)?.[1] ?? '';

function token(block: string, name: string): string {
  const match = block.match(new RegExp(`--${name}:\\s*([^;]+);`));
  if (!match?.[1]) {
    throw new Error(`Token --${name} not found`);
  }
  return match[1].trim();
}

function expectContrast(block: string, foreground: string, background: string, minimum: number) {
  const ratio = contrast(
    parseColor(token(block, foreground)),
    parseColor(token(block, background)),
  );
  expect(ratio, `${foreground} on ${background}`).toBeGreaterThanOrEqual(minimum);
}

describe('design tokens contrast', () => {
  it('meets AA for text in dark and light themes', () => {
    for (const block of [darkBlock, lightBlock]) {
      expectContrast(block, 'foreground', 'background', 4.5);
      expectContrast(block, 'muted-foreground', 'background', 4.5);
      expectContrast(block, 'wb-accent-text', 'background', 4.5);
      expectContrast(block, 'sidebar-foreground', 'sidebar', 4.5);
      expectContrast(block, 'sidebar-muted', 'sidebar', 4.5);
    }
  });

  it('meets non-text contrast for focus and CTA', () => {
    for (const block of [darkBlock, lightBlock]) {
      expectContrast(block, 'wb-accent', 'background', 3);
      const white = parseColor('rgb(255 255 255)');
      const accent = parseColor(token(block, 'wb-accent'));
      expect(contrast(white, accent), 'white on accent').toBeGreaterThanOrEqual(4.5);
    }
  });
});
