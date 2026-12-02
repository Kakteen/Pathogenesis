import type { CountryState, TraitDefinition } from '../sim/types';

export const formatNumber = (value: number): string => {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(value >= 10_000_000_000 ? 0 : 2)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)}M`;
  if (value >= 10_000) return `${Math.round(value / 1_000)}K`;
  return Math.round(value).toLocaleString('en-US');
};

export const percent = (value: number): string => `${Math.max(0, Math.min(100, value)).toFixed(1)}%`;

export const climateLabel = (country: CountryState): string => {
  const tags: Record<CountryState['climateTag'], string> = {
    cold: 'Cold',
    temperate: 'Temperate',
    hot: 'Warm',
    arid: 'Hot & Arid',
    humid: 'Hot & Humid',
  };
  return tags[country.climateTag];
};

export const wealthLabel = (wealth: number): string =>
  wealth >= 0.72 ? 'Wealthy' : wealth >= 0.45 ? 'Balanced' : 'Developing';

const effectLabels: Record<string, string> = {
  infectivity: 'Infectivity',
  severity: 'Severity',
  lethality: 'Lethality',
  airSpread: 'Air reach',
  seaSpread: 'Sea reach',
  landSpread: 'Land reach',
  coldResist: 'Cold resist',
  heatResist: 'Heat resist',
  humidBoost: 'Humid bonus',
  aridBoost: 'Arid bonus',
  urbanBoost: 'Urban bonus',
  ruralBoost: 'Rural bonus',
  drugResist: 'Drug resist',
  cureSlow: 'Cure delay',
  cureReset: 'Cure setback',
  stealth: 'Stealth',
  mutationRate: 'Mutation rate',
  sporeBurst: 'Spore targets',
  blackoutPower: 'Grid overload',
};

export const formatTraitEffects = (effects: TraitDefinition['effects']): string[] =>
  Object.entries(effects)
    .filter(([, value]) => value !== undefined && value !== 0)
    .map(([key, value]) => {
      const label = effectLabels[key] ?? key;
      if (key === 'cureReset') return `-${value}% cure`;
      if (key === 'sporeBurst') return `+${value} countries`;
      if (key === 'blackoutPower') return 'Grid blackout';
      if (key === 'mutationRate') return `+${((value ?? 0) * 100).toFixed(1)}% mut/day`;
      return `+${Math.round((value ?? 0) * 100)}% ${label}`;
    });
