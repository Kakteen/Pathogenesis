export type ColorTheme = 'verdant' | 'ocean' | 'crimson' | 'violet' | 'amber';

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
  label: string;
  swatch: string;
  bgHex: string;
  map: MapPalette;
}

export const themes: ThemeDefinition[] = [
  {
    id: 'verdant',
    label: 'Verdant',
    swatch: '#91efbb',
    bgHex: '#07110f',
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
    label: 'Ocean',
    swatch: '#75caff',
    bgHex: '#07101a',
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
    label: 'Crimson',
    swatch: '#ff858b',
    bgHex: '#180b10',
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
    label: 'Violet',
    swatch: '#c3a0ff',
    bgHex: '#100b1b',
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
    label: 'Amber',
    swatch: '#ffc477',
    bgHex: '#171109',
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

export const themeById = (id: string): ThemeDefinition =>
  themes.find((item) => item.id === id) ?? themes[0]!;
