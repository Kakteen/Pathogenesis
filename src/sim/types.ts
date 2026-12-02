export type Difficulty = 'casual' | 'normal' | 'brutal' | 'ultra';
export type GameStatus = 'picking' | 'running' | 'won' | 'lost';
export type Branch = 'transmission' | 'symptoms' | 'abilities';
export type ClimateTag = 'cold' | 'temperate' | 'hot' | 'arid' | 'humid';

export type TraitEffectKey =
  | 'infectivity'
  | 'severity'
  | 'lethality'
  | 'airSpread'
  | 'seaSpread'
  | 'landSpread'
  | 'coldResist'
  | 'heatResist'
  | 'humidBoost'
  | 'aridBoost'
  | 'urbanBoost'
  | 'ruralBoost'
  | 'drugResist'
  | 'cureSlow'
  | 'cureReset'
  | 'stealth'
  | 'mutationRate'
  | 'sporeBurst'
  | 'blackoutPower';

export interface CountrySeed {
  id: string;
  name: string;
  population: number;
  wealth: number;
  temperature: number;
  humidity: number;
  climateTag: ClimateTag;
  urbanization: number;
  hasAirport: boolean;
  hasSeaport: boolean;
  isIsland: boolean;
  airTraffic: number;
  seaTraffic: number;
  healthcare: number;
  neighbors: string[];
}

export interface CountryState extends CountrySeed {
  infected: number;
  awareness: number;
  deaths: number;
  bordersClosed: boolean;
  airportsClosed: boolean;
  seaportsClosed: boolean;
  collapsed: boolean;
  infectedEver: boolean;
  cureContribution: number;
}

export interface MapBubble {
  id: string;
  countryId: string;
  kind: 'dna' | 'bio' | 'cure';
  amount: number;
  expiresDay: number;
  offsetX: number;
  offsetY: number;
}

export interface TravelRoute {
  id: string;
  fromId: string;
  toId: string;
  kind: 'air' | 'sea';
  infected: boolean;
  startDay: number;
  durationDays: number;
}

export interface GameEvent {
  day: number;
  title: string;
  detail: string;
  tone: 'good' | 'warning' | 'bad' | 'neutral';
  category?: 'spread' | 'response' | 'cure' | 'mutation' | 'world';
}

export interface GameState {
  seed: number;
  day: number;
  status: GameStatus;
  difficulty: Difficulty;
  pathogenId: string;
  customName: string;
  countries: Record<string, CountryState>;
  dna: number;
  traits: string[];
  mutatedTraits: string[];
  mutationCount: number;
  discovered: boolean;
  discoveredDay: number | null;
  cure: number;
  cureSpeed: number;
  awareness: number;
  infectivity: number;
  severity: number;
  lethality: number;
  totalInfected: number;
  totalDeaths: number;
  totalPopulation: number;
  infectedCountries: number;
  bubblesCollected: number;
  bubbles: MapBubble[];
  activeRoutes: TravelRoute[];
  blackouts: number;
  collapseTriggered: boolean;
  lowPopulationDays: number;
  selectedCountry: string;
  events: GameEvent[];
  speed: 0 | 1 | 2 | 3;
}

export interface TraitDefinition {
  id: string;
  name: string;
  branch: Branch;
  cost: number;
  description: string;
  prerequisites?: string[];
  requireAll?: boolean;
  pathogenOnly?: string;
  pos: [number, number];
  effects: Partial<Record<TraitEffectKey, number>>;
  activeAction?: 'spore-burst' | 'cure-reset' | 'prion-collapse' | 'grid-overload';
}

export interface ProgressionRecord {
  unlockedPathogens: string[];
  bestByPathogen: Record<string, { stars: number; score: number; difficulty: Difficulty; days: number }>;
  ultraMedals: string[];
  achievements: string[];
  gamesWon: number;
  gamesPlayed: number;
}
