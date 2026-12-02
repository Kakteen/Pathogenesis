import { describe, expect, it } from 'vitest';
import {
  buildCustomTheme,
  contrastRatio,
  isValidHexColor,
  normalizeHexColor,
  resolveTheme,
} from '../src/app/themes';

describe('custom theme color generator', () => {
  it('validates and normalizes short and full hex codes', () => {
    expect(isValidHexColor('#abc')).toBe(true);
    expect(isValidHexColor('0f9')).toBe(true);
    expect(isValidHexColor('#1A2b3C')).toBe(true);
    expect(isValidHexColor('invalid')).toBe(false);
    expect(normalizeHexColor('abc')).toBe('#aabbcc');
    expect(normalizeHexColor('  #3B82F6 ')).toBe('#3b82f6');
    expect(normalizeHexColor('bad-hex')).toBe('#5eead4');
  });

  it('automatically derives accessible accents and surfaces across extreme main colors in both dark and light modes', () => {
    const sampleColors = ['#000000', '#ffffff', '#fde047', '#ff007f', '#1e3a8a', '#14b8a6'];

    for (const mainColor of sampleColors) {
      for (const mode of ['dark', 'light'] as const) {
        const theme = buildCustomTheme(mainColor, mode);
        const vars = theme.cssVars!;

        expect(theme.appearance).toBe(mode);
        expect(theme.cacheKey).toBe(`custom:${normalizeHexColor(mainColor)}:${mode}`);
        expect(contrastRatio(vars['--ink']!, vars['--panel']!)).toBeGreaterThanOrEqual(7);
        expect(contrastRatio(vars['--mint']!, vars['--panel']!)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(vars['--accent-ink']!, vars['--mint']!)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(vars['--aqua']!, vars['--panel']!)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(vars['--dna']!, vars['--panel']!)).toBeGreaterThanOrEqual(4.5);

        expect(theme.map.bg).not.toBe(theme.map.selectedStroke);
        expect(theme.map.ocean).not.toBe(theme.map.healthyLand);
      }
    }
  });

  it('resolves presets cleanly and isolates custom themes by appearance and main color', () => {
    const preset = resolveTheme('ocean', '#ff007f', 'light');
    expect(preset.id).toBe('ocean');
    expect(preset.cssVars).toBeNull();

    const customDark = resolveTheme('custom', '#ff007f', 'dark');
    const customLight = resolveTheme('custom', '#ff007f', 'light');
    expect(customDark.cssVars).not.toBeNull();
    expect(customLight.cssVars).not.toBeNull();
    expect(customDark.bgHex).not.toBe(customLight.bgHex);
    expect(customDark.cacheKey).not.toBe(customLight.cacheKey);
  });
});
