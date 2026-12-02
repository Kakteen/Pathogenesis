export type PresetTheme = 'verdant' | 'ocean' | 'crimson' | 'violet' | 'amber';
export type ColorTheme = PresetTheme | 'custom';
export type ThemeAppearance = 'dark' | 'light' | 'system';
export type ResolvedAppearance = 'dark' | 'light';

export const DEFAULT_CUSTOM_COLOR = '#5eead4';
export const DEFAULT_CUSTOM_APPEARANCE: ThemeAppearance = 'system';

export interface MapPalette {
  bg: number;
  ocean: number;
  grid: number;
  inertLand: number;
  inertStroke: number;
  decorRing: number;
  healthyLand: number;
  infectedBase: number;
  awareTint: number;
  deadLand: number;
  border: number;
  borderClosed: number;
  borderCollapsed: number;
  selectedStroke: number;
  airportOpen: number;
  seaportOpen: number;
  hubClosed: number;
  neutralRoute: number;
  curePulse: number;
}

export interface ThemeDefinition {
  id: ColorTheme;
  cacheKey: string;
  label: string;
  swatch: string;
  accentHex: string;
  bgHex: string;
  appearance: ResolvedAppearance;
  cssVars: Record<string, string> | null;
  preview: {
    primary: string;
    companion: string;
    dna: string;
    surface: string;
  };
  map: MapPalette;
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const isValidHexColor = (value: string): boolean => /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim());

export const normalizeHexColor = (value: string, fallback = DEFAULT_CUSTOM_COLOR): string => {
  const cleaned = value.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((ch) => `${ch}${ch}`)
      .join('');
    return `#${expanded.toLowerCase()}`;
  }
  if (/^[0-9a-f]{6}$/i.test(cleaned)) {
    return `#${cleaned.toLowerCase()}`;
  }
  return fallback.toLowerCase();
};

const hexToRgb = (hex: string): [number, number, number] => {
  const clean = normalizeHexColor(hex).slice(1);
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
};

const rgbToHex = (r: number, g: number, b: number): string =>
  `#${[r, g, b]
    .map((channel) => clamp(Math.round(channel), 0, 255).toString(16).padStart(2, '0'))
    .join('')}`;

export const hexToNumber = (hex: string): number => Number.parseInt(normalizeHexColor(hex).slice(1), 16);

const rgbaFromHex = (hex: string, alpha: number): string => {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const rgbToHsl = (r: number, g: number, b: number): [number, number, number] => {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s * 100, l * 100];
};

const hslToHex = (h: number, s: number, l: number): string => {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 100) / 100;
  const light = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;
  let r: number;
  let g: number;
  let b: number;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
};

export const relativeLuminance = (hex: string): number => {
  const channels = hexToRgb(hex).map((v) => {
    const srgb = v / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
};

export const contrastRatio = (hexA: string, hexB: string): number => {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const bright = Math.max(lumA, lumB);
  const dark = Math.min(lumA, lumB);
  return (bright + 0.05) / (dark + 0.05);
};

const ensureContrastLightness = (
  hue: number,
  sat: number,
  initialL: number,
  surfaceHex: string,
  direction: 'lighter' | 'darker',
  minRatio = 4.6,
): string => {
  let l = clamp(initialL, 12, 92);
  let candidate = hslToHex(hue, sat, l);
  for (let step = 0; step < 30; step += 1) {
    if (contrastRatio(candidate, surfaceHex) >= minRatio) return candidate;
    l = direction === 'lighter' ? Math.min(94, l + 2.5) : Math.max(14, l - 2.5);
    candidate = hslToHex(hue, sat, l);
  }
  return candidate;
};

const shiftAwayFromWarnHues = (hue: number): number => {
  const normalized = ((hue % 360) + 360) % 360;
  // Keep DNA accent clearly distinct from red mortality (~0..20, 340..360) and amber cure (~30..58)
  if (normalized < 62 || normalized > 338) return 262;
  return normalized;
};

export const buildCustomTheme = (mainColor: string, appearance: ResolvedAppearance): ThemeDefinition => {
  const normalizedMain = normalizeHexColor(mainColor);
  const [r, g, b] = hexToRgb(normalizedMain);
  const [h, s, l] = rgbToHsl(r, g, b);
  const isNeutral = s < 10;
  const accentS = isNeutral ? clamp(s, 0, 12) : clamp(Math.max(s, 58), 54, 92);
  const tintS = isNeutral ? clamp(s * 0.5, 0, 6) : clamp(s * 0.44, 12, 34);
  const companionHue = (h + 32) % 360;
  const dnaHue = shiftAwayFromWarnHues(h + 245);

  if (appearance === 'light') {
    const bg = hslToHex(h, clamp(tintS * 0.65, 0, 26), 95.5);
    const bgDeep = hslToHex(h, clamp(tintS * 0.55, 0, 22), 91.5);
    const panel = hslToHex(h, clamp(tintS * 0.45, 0, 18), 98.5);
    const panelRaised = hslToHex(h, clamp(tintS * 0.6, 0, 24), 94);
    const panelActive = hslToHex(h, clamp(tintS * 0.8, 0, 32), 87.5);

    const ink = hslToHex(h, clamp(tintS * 0.4, 0, 24), 11);
    const inkSoft = hslToHex(h, clamp(tintS * 0.35, 0, 20), 23);
    const muted = hslToHex(h, clamp(tintS * 0.25, 0, 16), 37);
    const faint = hslToHex(h, clamp(tintS * 0.2, 0, 14), 51);

    const mint = ensureContrastLightness(h, accentS, clamp(l, 26, 44), panel, 'darker', 4.7);
    const [, mintS, mintL] = rgbToHsl(...hexToRgb(mint));
    const mintMid = hslToHex(h, clamp(mintS * 0.94, 0, 92), clamp(mintL - 6, 18, 40));
    const mintBright = hslToHex(h, clamp(mintS, 0, 94), clamp(mintL - 11, 14, 34));
    const mintDeep = hslToHex(h, clamp(tintS + 16, 8, 56), 78);

    const darkBtnInk = hslToHex(h, clamp(tintS, 0, 35), 9);
    const lightBtnInk = hslToHex(h, clamp(tintS * 0.3, 0, 25), 98);
    const accentInk = contrastRatio(mint, lightBtnInk) >= contrastRatio(mint, darkBtnInk) ? lightBtnInk : darkBtnInk;

    const aqua = ensureContrastLightness(companionHue, isNeutral ? 38 : clamp(accentS * 0.85, 48, 86), 38, panel, 'darker', 4.5);
    const dna = ensureContrastLightness(dnaHue, 68, 44, panel, 'darker', 4.5);
    const dnaBright = hslToHex(dnaHue, 74, 32);
    const dnaMuted = hslToHex(dnaHue, 42, 48);

    const amber = '#b45309';
    const danger = '#be123c';
    const healthy = hslToHex(h, clamp(tintS + 10, 4, 34), 68);
    const deadFill = '#9f1239';

    const ocean = hslToHex(h, clamp(tintS * 0.8, 0, 30), 91.5);
    const grid = hslToHex(h, clamp(tintS + 6, 6, 32), 72);
    const inertLand = hslToHex(h, clamp(tintS * 0.4, 0, 18), 85);
    const inertStroke = hslToHex(h, clamp(tintS * 0.5, 0, 24), 73);
    const decorRing = hslToHex(h, clamp(tintS + 12, 8, 42), 62);
    const healthyLand = hslToHex(h, clamp(tintS * 0.5, 0, 22), 97.5);
    const infectedBase = hslToHex(h, clamp(accentS * 0.65, 8, 60), 76);
    const border = hslToHex(h, clamp(tintS + 6, 6, 30), 75);

    return {
      id: 'custom',
      cacheKey: `custom:${normalizedMain}:light`,
      label: 'Custom',
      swatch: normalizedMain,
      accentHex: mint,
      bgHex: bg,
      appearance: 'light',
      preview: {
        primary: mint,
        companion: aqua,
        dna,
        surface: bgDeep,
      },
      cssVars: {
        '--bg': bg,
        '--bg-deep': bgDeep,
        '--panel': panel,
        '--panel-raised': panelRaised,
        '--panel-active': panelActive,
        '--line': rgbaFromHex(mint, 0.16),
        '--line-bright': rgbaFromHex(mint, 0.36),
        '--ink': ink,
        '--ink-soft': inkSoft,
        '--muted': muted,
        '--faint': faint,
        '--mint': mint,
        '--mint-bright': mintBright,
        '--mint-mid': mintMid,
        '--mint-deep': mintDeep,
        '--accent-ink': accentInk,
        '--aqua': aqua,
        '--amber': amber,
        '--danger': danger,
        '--healthy': healthy,
        '--dead-fill': deadFill,
        '--dna': dna,
        '--dna-bright': dnaBright,
        '--dna-muted': dnaMuted,
        '--shadow': 'rgba(15, 23, 42, 0.13)',
      },
      map: {
        bg: hexToNumber(bg),
        ocean: hexToNumber(ocean),
        grid: hexToNumber(grid),
        inertLand: hexToNumber(inertLand),
        inertStroke: hexToNumber(inertStroke),
        decorRing: hexToNumber(decorRing),
        healthyLand: hexToNumber(healthyLand),
        infectedBase: hexToNumber(infectedBase),
        awareTint: 0xd97706,
        deadLand: 0x6b2730,
        border: hexToNumber(border),
        borderClosed: 0xb45309,
        borderCollapsed: 0x9f1239,
        selectedStroke: hexToNumber(ink),
        airportOpen: hexToNumber(mint),
        seaportOpen: hexToNumber(aqua),
        hubClosed: hexToNumber(danger),
        neutralRoute: hexToNumber(hslToHex(companionHue, 32, 54)),
        curePulse: hexToNumber(dna),
      },
    };
  }

  // Dark appearance
  const bg = hslToHex(h, tintS, 5.5);
  const bgDeep = hslToHex(h, tintS, 3.5);
  const panel = hslToHex(h, tintS, 8.5);
  const panelRaised = hslToHex(h, tintS, 12.5);
  const panelActive = hslToHex(h, clamp(tintS + 8, 6, 44), 19.5);

  const ink = hslToHex(h, clamp(tintS * 0.4, 0, 26), 95);
  const inkSoft = hslToHex(h, clamp(tintS * 0.35, 0, 22), 79);
  const muted = hslToHex(h, clamp(tintS * 0.3, 0, 20), 65);
  const faint = hslToHex(h, clamp(tintS * 0.25, 0, 18), 47);

  const mint = ensureContrastLightness(h, accentS, clamp(l, 56, 78), panel, 'lighter', 4.8);
  const [, mintS, mintL] = rgbToHsl(...hexToRgb(mint));
  const mintBright = hslToHex(h, clamp(mintS, 0, 96), clamp(mintL + 11, 68, 92));
  const mintMid = hslToHex(h, clamp(mintS * 0.9, 0, 88), clamp(mintL - 10, 40, 68));
  const mintDeep = hslToHex(h, clamp(tintS + 20, 8, 60), 27);

  const darkBtnInk = hslToHex(h, clamp(tintS + 14, 0, 48), 8);
  const lightBtnInk = hslToHex(h, clamp(tintS * 0.3, 0, 25), 97);
  const accentInk = contrastRatio(mint, darkBtnInk) >= contrastRatio(mint, lightBtnInk) ? darkBtnInk : lightBtnInk;

  const aqua = ensureContrastLightness(companionHue, isNeutral ? 36 : clamp(accentS * 0.85, 50, 88), 68, panel, 'lighter', 4.6);
  const dna = ensureContrastLightness(dnaHue, 76, 76, panel, 'lighter', 4.6);
  const dnaBright = hslToHex(dnaHue, 84, 86);
  const dnaMuted = hslToHex(dnaHue, 42, 62);

  const amber = '#ffcb82';
  const danger = '#ff8e88';
  const healthy = hslToHex(h, clamp(tintS + 8, 4, 38), 32);
  const deadFill = '#8d3d42';

  const ocean = hslToHex(h, clamp(tintS + 2, 0, 36), 7.5);
  const grid = hslToHex(h, clamp(tintS + 8, 4, 36), 30);
  const inertLand = hslToHex(h, clamp(tintS, 0, 30), 10.5);
  const inertStroke = hslToHex(h, clamp(tintS + 4, 4, 32), 22);
  const decorRing = hslToHex(h, clamp(tintS + 12, 6, 44), 42);
  const healthyLand = hslToHex(h, clamp(tintS + 4, 0, 32), 14.5);
  const infectedBase = hslToHex(h, clamp(tintS + 14, 6, 48), 21);
  const border = hslToHex(h, clamp(tintS + 6, 4, 34), 28);

  return {
    id: 'custom',
    cacheKey: `custom:${normalizedMain}:dark`,
    label: 'Custom',
    swatch: normalizedMain,
    accentHex: mint,
    bgHex: bg,
    appearance: 'dark',
    preview: {
      primary: mint,
      companion: aqua,
      dna,
      surface: panelRaised,
    },
    cssVars: {
      '--bg': bg,
      '--bg-deep': bgDeep,
      '--panel': panel,
      '--panel-raised': panelRaised,
      '--panel-active': panelActive,
      '--line': rgbaFromHex(mint, 0.15),
      '--line-bright': rgbaFromHex(mint, 0.34),
      '--ink': ink,
      '--ink-soft': inkSoft,
      '--muted': muted,
      '--faint': faint,
      '--mint': mint,
      '--mint-bright': mintBright,
      '--mint-mid': mintMid,
      '--mint-deep': mintDeep,
      '--accent-ink': accentInk,
      '--aqua': aqua,
      '--amber': amber,
      '--danger': danger,
      '--healthy': healthy,
      '--dead-fill': deadFill,
      '--dna': dna,
      '--dna-bright': dnaBright,
      '--dna-muted': dnaMuted,
      '--shadow': 'rgba(0, 0, 0, 0.45)',
    },
    map: {
      bg: hexToNumber(bg),
      ocean: hexToNumber(ocean),
      grid: hexToNumber(grid),
      inertLand: hexToNumber(inertLand),
      inertStroke: hexToNumber(inertStroke),
      decorRing: hexToNumber(decorRing),
      healthyLand: hexToNumber(healthyLand),
      infectedBase: hexToNumber(infectedBase),
      awareTint: 0x946c3b,
      deadLand: 0x2a1118,
      border: hexToNumber(border),
      borderClosed: 0xb08b4f,
      borderCollapsed: 0x8c3c4c,
      selectedStroke: hexToNumber(ink),
      airportOpen: hexToNumber(mint),
      seaportOpen: hexToNumber(aqua),
      hubClosed: hexToNumber(danger),
      neutralRoute: hexToNumber(hslToHex(companionHue, 34, 58)),
      curePulse: hexToNumber(dna),
    },
  };
};

export const presetThemes: ThemeDefinition[] = [
  {
    id: 'verdant',
    cacheKey: 'verdant',
    label: 'Verdant',
    swatch: '#91efbb',
    accentHex: '#91efbb',
    bgHex: '#07110f',
    appearance: 'dark',
    cssVars: null,
    preview: { primary: '#91efbb', companion: '#6ad8c4', dna: '#c4a4ff', surface: '#10211c' },
    map: {
      bg: 0x07110f,
      ocean: 0x081714,
      grid: 0x376052,
      inertLand: 0x0d201d,
      inertStroke: 0x26443b,
      decorRing: 0x4b8c75,
      healthyLand: 0x132d2b,
      infectedBase: 0x183f35,
      awareTint: 0x8f6639,
      deadLand: 0x2c1218,
      border: 0x33564b,
      borderClosed: 0x9b7e4a,
      borderCollapsed: 0x7e3740,
      selectedStroke: 0xe6fff2,
      airportOpen: 0x7ad6c0,
      seaportOpen: 0x6cb4e8,
      hubClosed: 0xd96b64,
      neutralRoute: 0x76b8b0,
      curePulse: 0x63c7ff,
    },
  },
  {
    id: 'ocean',
    cacheKey: 'ocean',
    label: 'Ocean',
    swatch: '#75caff',
    accentHex: '#75caff',
    bgHex: '#07101a',
    appearance: 'dark',
    cssVars: null,
    preview: { primary: '#75caff', companion: '#64e0e0', dna: '#c4a4ff', surface: '#102638' },
    map: {
      bg: 0x07101a,
      ocean: 0x081421,
      grid: 0x2d5678,
      inertLand: 0x0c1c2c,
      inertStroke: 0x22415e,
      decorRing: 0x4688ba,
      healthyLand: 0x11283d,
      infectedBase: 0x163956,
      awareTint: 0x8f6e39,
      deadLand: 0x271321,
      border: 0x2f587a,
      borderClosed: 0xb08b4f,
      borderCollapsed: 0x8c3c4c,
      selectedStroke: 0xe8f6ff,
      airportOpen: 0x75caff,
      seaportOpen: 0x64e0e0,
      hubClosed: 0xff858b,
      neutralRoute: 0x6ab4dc,
      curePulse: 0xffd18a,
    },
  },
  {
    id: 'crimson',
    cacheKey: 'crimson',
    label: 'Crimson',
    swatch: '#ff858b',
    accentHex: '#ff858b',
    bgHex: '#180b10',
    appearance: 'dark',
    cssVars: null,
    preview: { primary: '#ff858b', companion: '#ffad9a', dna: '#c4a4ff', surface: '#351722' },
    map: {
      bg: 0x180b10,
      ocean: 0x1c0d13,
      grid: 0x6e313d,
      inertLand: 0x26121a,
      inertStroke: 0x522531,
      decorRing: 0xa84c5b,
      healthyLand: 0x341722,
      infectedBase: 0x4a1d2a,
      awareTint: 0x996d3c,
      deadLand: 0x120609,
      border: 0x693040,
      borderClosed: 0xc49556,
      borderCollapsed: 0xb3424a,
      selectedStroke: 0xfff0f0,
      airportOpen: 0xff858b,
      seaportOpen: 0xffad9a,
      hubClosed: 0xffcb82,
      neutralRoute: 0xd6747c,
      curePulse: 0x75caff,
    },
  },
  {
    id: 'violet',
    cacheKey: 'violet',
    label: 'Violet',
    swatch: '#c3a0ff',
    accentHex: '#c3a0ff',
    bgHex: '#100b1b',
    appearance: 'dark',
    cssVars: null,
    preview: { primary: '#c3a0ff', companion: '#8fd8ed', dna: '#8fd8ed', surface: '#251b39' },
    map: {
      bg: 0x100b1b,
      ocean: 0x130d21,
      grid: 0x4d3a78,
      inertLand: 0x1b132e,
      inertStroke: 0x3a2a5e,
      decorRing: 0x7f61ba,
      healthyLand: 0x24193d,
      infectedBase: 0x352459,
      awareTint: 0x947044,
      deadLand: 0x140819,
      border: 0x4e3b78,
      borderClosed: 0xb58d53,
      borderCollapsed: 0x8c3c55,
      selectedStroke: 0xf3edff,
      airportOpen: 0xc3a0ff,
      seaportOpen: 0x8fd8ed,
      hubClosed: 0xff858b,
      neutralRoute: 0xa584e0,
      curePulse: 0x75caff,
    },
  },
  {
    id: 'amber',
    cacheKey: 'amber',
    label: 'Amber',
    swatch: '#ffc477',
    accentHex: '#ffc477',
    bgHex: '#171109',
    appearance: 'dark',
    cssVars: null,
    preview: { primary: '#ffc477', companion: '#a9d8bd', dna: '#c4a4ff', surface: '#302315' },
    map: {
      bg: 0x171109,
      ocean: 0x1b140b,
      grid: 0x6b4f2b,
      inertLand: 0x241b0f,
      inertStroke: 0x4f3a1f,
      decorRing: 0xa87d44,
      healthyLand: 0x332514,
      infectedBase: 0x4a351b,
      awareTint: 0x8e5735,
      deadLand: 0x190b08,
      border: 0x664c2a,
      borderClosed: 0xd99b52,
      borderCollapsed: 0x943e38,
      selectedStroke: 0xfff5e8,
      airportOpen: 0xffc477,
      seaportOpen: 0xa9d8bd,
      hubClosed: 0xff858b,
      neutralRoute: 0xd4a15e,
      curePulse: 0x75caff,
    },
  },
];

export const themes = presetThemes;

export const CUSTOM_CSS_VAR_KEYS = [
  '--bg',
  '--bg-deep',
  '--panel',
  '--panel-raised',
  '--panel-active',
  '--line',
  '--line-bright',
  '--ink',
  '--ink-soft',
  '--muted',
  '--faint',
  '--mint',
  '--mint-bright',
  '--mint-mid',
  '--mint-deep',
  '--accent-ink',
  '--aqua',
  '--amber',
  '--danger',
  '--healthy',
  '--dead-fill',
  '--dna',
  '--dna-bright',
  '--dna-muted',
  '--shadow',
] as const;

export const resolveTheme = (
  id: string,
  customColor = DEFAULT_CUSTOM_COLOR,
  appearance: ResolvedAppearance = 'dark',
): ThemeDefinition => {
  if (id === 'custom') return buildCustomTheme(customColor, appearance);
  return presetThemes.find((item) => item.id === id) ?? presetThemes[0]!;
};

export const themeById = (id: string): ThemeDefinition => resolveTheme(id);
