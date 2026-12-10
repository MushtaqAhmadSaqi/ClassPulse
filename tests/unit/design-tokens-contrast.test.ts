import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

function parseColor(value: string): Rgba {
  const hex = /^#([0-9a-f]{6})$/i.exec(value.trim());
  if (hex) {
    const n = parseInt(hex[1], 16);
    return {
      r: (n >> 16) & 255,
      g: (n >> 8) & 255,
      b: n & 255,
      a: 1,
    };
  }
  const rgba = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/i.exec(
    value.trim()
  );
  if (rgba) {
    return {
      r: Number(rgba[1]),
      g: Number(rgba[2]),
      b: Number(rgba[3]),
      a: rgba[4] !== undefined ? Number(rgba[4]) : 1,
    };
  }
  throw new Error(`Unsupported color format: ${value}`);
}

function compositeOver(fg: Rgba, bg: Rgba): Rgba {
  const a = fg.a;
  return {
    r: Math.round(fg.r * a + bg.r * (1 - a)),
    g: Math.round(fg.g * a + bg.g * (1 - a)),
    b: Math.round(fg.b * a + bg.b * (1 - a)),
    a: 1,
  };
}

function relativeLuminance(c: Rgba): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}

function contrastRatio(a: Rgba, b: Rgba): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function readCssTokens(theme: "light" | "dark"): Record<string, string> {
  const css = fs.readFileSync(
    path.resolve(process.cwd(), "src/styles/tokens.css"),
    "utf8"
  );
  const tokens: Record<string, string> = {};
  const regex = /(--cp-[a-z0-9-]+)\s*:\s*([^;]+);/gi;
  let match: RegExpExecArray | null;
  const [light, dark] = css.split(':root[data-theme="dark"]');
  while ((match = regex.exec(theme === "dark" ? light + dark : light)) !== null) {
    tokens[match[1]] = match[2].trim();
  }
  return tokens;
}

describe.each(["light", "dark"] as const)("%s design token contrast", (theme) => {
  const tokens = readCssTokens(theme);

  it("meets >= 4.5:1 contrast for all semantic text and urgency pairs", () => {
    const pairs: Array<[string, string]> = [
      ["--cp-on-surface", "--cp-surface"],
      ["--cp-brand-ink", "--cp-brand-fill"],
      ["--cp-on-surface", "--cp-surface-canvas"],
      ["--cp-on-surface-muted", "--cp-surface"],
      ["--cp-on-surface-muted", "--cp-surface-canvas"],
      ["--cp-on-primary", "--cp-primary"],
      ["--cp-on-primary", "--cp-primary-hover"],
      ["--cp-on-primary", "--cp-primary-pressed"],
      ["--cp-primary", "--cp-primary-container"],
      ["--cp-on-primary-container", "--cp-primary-container"],
      ["--cp-accent", "--cp-accent-container"],
      ["--cp-urgency-critical-text", "--cp-urgency-critical-bg"],
      ["--cp-urgency-soon-text", "--cp-urgency-soon-bg"],
      ["--cp-urgency-upcoming-text", "--cp-urgency-upcoming-bg"],
      ["--cp-urgency-later-text", "--cp-urgency-later-bg"],
      ["--cp-status-done-text", "--cp-status-done-bg"],
      ["--cp-status-cancelled-text", "--cp-status-cancelled-bg"],
      ["--cp-status-cancelled-text", "--cp-status-cancelled-hover"],
      ["--cp-warning-banner-text", "--cp-warning-banner-bg"],
    ];

    for (const [fgKey, bgKey] of pairs) {
      const ratio = contrastRatio(
        parseColor(tokens[fgKey]),
        parseColor(tokens[bgKey])
      );
      expect(ratio, `${fgKey} on ${bgKey}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("meets >= 3.0:1 contrast for focus indicators and control borders", () => {
    for (const mark of ["--cp-outline-control", "--cp-focus"]) {
      for (const surface of ["--cp-surface", "--cp-surface-canvas", "--cp-primary-container"]) {
        const ratio = contrastRatio(parseColor(tokens[mark]), parseColor(tokens[surface]));
        expect(ratio, `${mark} on ${surface}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("maintains high legibility on Liquid Glass over worst-case accent backdrops", () => {
    const ink = parseColor(tokens["--cp-on-surface"]);
    const mutedInk = parseColor(tokens["--cp-on-surface-muted"]);
    const worstBackdrops = [
      parseColor(tokens["--cp-primary"]),
      parseColor(tokens["--cp-urgency-critical-text"]),
      parseColor(tokens["--cp-on-surface"]),
      parseColor(theme === "dark" ? "#FFFFFF" : "#000000"),
    ];

    for (const surface of ["--cp-glass-bg", "--cp-acrylic-bg"]) {
      for (const backdrop of worstBackdrops) {
        const blended = compositeOver(parseColor(tokens[surface]), backdrop);
        expect(contrastRatio(ink, blended)).toBeGreaterThanOrEqual(10);
        expect(contrastRatio(mutedInk, blended)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe("solid material fallbacks", () => {
  it("defines solid-first glass/acrylic rules with @supports and reduced-transparency fallbacks", () => {
    const globalsCss = fs.readFileSync(
      path.resolve(process.cwd(), "src/styles/globals.css"),
      "utf8"
    );
    const glassCss = fs.readFileSync(path.resolve(process.cwd(), "src/styles/glass.css"), "utf8");
    const animationCss = fs.readFileSync(path.resolve(process.cwd(), "src/styles/animations.css"), "utf8");
    expect(globalsCss).toContain('@import "./glass.css"');
    expect(globalsCss).toContain('@import "./animations.css"');
    expect(glassCss).toContain(".cp-glass-nav");
    expect(glassCss).toContain(".cp-acrylic");
    expect(glassCss).toContain(".cp-welcome-tile");
    expect(glassCss).toContain("@supports (backdrop-filter: blur(1px))");
    expect(glassCss).toContain("@media (prefers-reduced-transparency: reduce)");
    expect(glassCss).toContain("[data-reduce-transparency]");
    expect(animationCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(animationCss).toContain(".cp-welcome-reveal");
    expect(animationCss).toContain(".cp-skeleton-pulse");
    expect(globalsCss).toContain("scroll-padding-bottom:");
  });
});
