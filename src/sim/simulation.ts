import { pathogenById } from '../data/pathogens';
import { traitById, traits, traitsForBranch } from '../data/traits';
import type {
  CountrySeed,
  CountryState,
  Difficulty,
  GameEvent,
  GameState,
  ProgressionRecord,
  TraitDefinition,
  TraitEffectKey,
  TravelRoute,
} from './types';

const difficultyScale: Record<Difficulty, { cure: number; spread: number; awareness: number; scoreMult: number }> = {
  casual: { cure: 0.62, spread: 1.2, awareness: 0.72, scoreMult: 1.0 },
  normal: { cure: 1.2, spread: 0.9, awareness: 1.18, scoreMult: 1.7 },
  brutal: { cure: 1.42, spread: 0.88, awareness: 1.32, scoreMult: 2.2 },
  ultra: { cure: 3.6, spread: 0.44, awareness: 2.35, scoreMult: 4.5 },
};

const stringHash = (value: string): number => {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (Math.imul(hash, 31) + value.charCodeAt(index)) | 0;
  }
  return hash;
};

export const stableRandom = (seed: number, day: number, salt = ''): number => {
  let value = seed ^ Math.imul(day + 1, 0x45d9f3b) ^ stringHash(salt);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
};

export const traitEffect = (state: Pick<GameState, 'traits'>, key: TraitEffectKey): number =>
  state.traits.reduce((sum, id) => sum + (traitById(id)?.effects[key] ?? 0), 0);

export const countryHealthyCount = (country: CountryState): number =>
  Math.max(0, country.population - country.infected * country.population - country.deaths);

export const countryInfectedCount = (country: CountryState): number =>
  Math.max(0, country.infected * country.population);

const addEvent = (events: GameEvent[], event: GameEvent): GameEvent[] => [event, ...events].slice(0, 28);

type DamageCombo = { id: string; name: string; requires: string[]; severity: number; lethality: number };

const damageCombos: DamageCombo[] = [
  { id: 'respiratory-cascade', name: 'Respiratory Cascade', requires: ['coughing', 'pneumonia', 'pulmonary-edema'], severity: 0.12, lethality: 0.2 },
  { id: 'hemorrhagic-cascade', name: 'Hemorrhagic Cascade', requires: ['rash', 'lesions', 'dysentery', 'hemorrhagic-shock'], severity: 0.1, lethality: 0.26 },
  { id: 'neural-collapse', name: 'Neural Collapse', requires: ['insomnia', 'paranoia', 'seizures', 'coma', 'total-organ-failure'], severity: 0.14, lethality: 0.3 },
];

export const activeDamageCombos = (traitIds: string[]): DamageCombo[] =>
  damageCombos.filter((combo) => combo.requires.every((id) => traitIds.includes(id)));

export const computePathogenStats = (
  state: Pick<GameState, 'pathogenId' | 'traits' | 'day' | 'collapseTriggered' | 'mutationCount'>,
): { infectivity: number; severity: number; lethality: number } => {
  const pathogen = pathogenById(state.pathogenId);
  const inLatency = pathogen.mechanic === 'latency' && !state.collapseTriggered && state.day < 160;
  const collapseActive = pathogen.mechanic === 'latency' && (state.collapseTriggered || state.day >= 160);
  const latencyScale = inLatency ? 0.2 : 1;

  const infRaw =
    pathogen.baseSpread * 0.25 +
    traitEffect(state, 'infectivity') +
    (traitEffect(state, 'airSpread') + traitEffect(state, 'seaSpread') + traitEffect(state, 'landSpread')) * 0.14;
  const combos = activeDamageCombos(state.traits);
  const comboSeverity = combos.reduce((sum, combo) => sum + combo.severity, 0);
  const comboLethality = combos.reduce((sum, combo) => sum + combo.lethality, 0);
  // Individual damage upgrades are deliberately weaker; completing a full
  // symptom combination unlocks a meaningful bonus instead.
  const sevRaw = Math.max(
    0,
    (pathogen.baseSeverity + traitEffect(state, 'severity') * 0.72 + comboSeverity) * latencyScale -
      traitEffect(state, 'stealth') * 0.3 +
      (collapseActive ? 0.65 : 0),
  );
  const lethRaw = Math.max(
    0,
    (pathogen.baseLethality + traitEffect(state, 'lethality') * 0.58 + comboLethality) * latencyScale +
      (collapseActive ? 0.75 : 0),
  );

  return {
    infectivity: Math.round(Math.min(100, infRaw * 55)),
    severity: Math.round(Math.min(100, sevRaw * 58)),
    lethality: Math.round(Math.min(100, lethRaw * 62)),
  };
};

export const pickDefaultSpawnCountry = (seeds: CountrySeed[], seed: number): CountrySeed | undefined => {
  if (seeds.length === 0) return undefined;
  const index = Math.floor(stableRandom(seed, 0, 'patient-zero-default') * seeds.length);
  return seeds[index] ?? seeds[0];
};

export const createGame = (
  seeds: CountrySeed[],
  pathogenId: string,
  difficulty: Difficulty = 'normal',
  seed = 2026,
  startCountryId?: string | 'pick',
  customName?: string,
): GameState => {
  const pathogen = pathogenById(pathogenId);
  const countries: Record<string, CountryState> = {};
  for (const country of seeds) {
    countries[country.id] = {
      ...country,
      infected: 0,
      awareness: pathogen.startsDiscovered ? 12 : 0,
      deaths: 0,
      bordersClosed: false,
      airportsClosed: false,
      seaportsClosed: false,
      collapsed: false,
      infectedEver: false,
      cureContribution: 0,
    };
  }
  const totalPopulation = seeds.reduce((sum, country) => sum + country.population, 0);
  const defaultPreview = pickDefaultSpawnCountry(seeds, seed) ?? seeds[0];
  const picking = startCountryId === 'pick';
  const name = (customName?.trim() || pathogen.name).slice(0, 28);

  const baseState: GameState = {
    seed,
    day: 0,
    status: picking ? 'picking' : 'running',
    difficulty,
    pathogenId,
    customName: name,
    countries,
    dna: difficulty === 'ultra' ? 6 : 14,
    traits: [],
    mutatedTraits: [],
    mutationCount: 0,
    discovered: pathogen.startsDiscovered,
    discoveredDay: pathogen.startsDiscovered ? 0 : null,
    cure: 0,
    cureSpeed: 0,
    awareness: pathogen.startsDiscovered ? 12 : 0,
    infectivity: 0,
    severity: 0,
    lethality: 0,
    totalInfected: 0,
    totalDeaths: 0,
    totalPopulation,
    infectedCountries: 0,
    bubblesCollected: 0,
    bubbles: [],
    activeRoutes: [],
    blackouts: 0,
    collapseTriggered: false,
    lowPopulationDays: 0,
    selectedCountry: defaultPreview?.id ?? '',
    events: [],
    speed: picking ? 0 : 1,
  };

  const stats = computePathogenStats(baseState);
  baseState.infectivity = stats.infectivity;
  baseState.severity = stats.severity;
  baseState.lethality = stats.lethality;

  if (picking) return baseState;

  const chosen =
    (startCountryId ? seeds.find((c) => c.id === startCountryId) : undefined) ?? defaultPreview;
  if (!chosen) return baseState;
  return plantPatientZero(baseState, chosen.id);
};

export const plantPatientZero = (previous: GameState, countryId: string): GameState => {
  const target = previous.countries[countryId];
  if (!target) return previous;
  const pathogen = pathogenById(previous.pathogenId);
  const seedFraction = Math.max(0.00025, Math.min(0.02, 2500 / Math.max(1, target.population)));
  const countries: Record<string, CountryState> = {
    ...previous.countries,
    [countryId]: {
      ...target,
      infected: seedFraction,
      infectedEver: true,
    },
  };
  const initialEvents: GameEvent[] = [
    {
      day: 0,
      title: `Patient Zero in ${target.name}`,
      detail: `${previous.customName} (${pathogen.name}) has infected its first host in ${target.name}.`,
      tone: 'good',
      category: 'spread',
    },
  ];
  if (pathogen.startsDiscovered) {
    initialEvents.unshift({
      day: 0,
      title: 'Kill-switch alert issued',
      detail: `Labs recognized rogue ${previous.customName} nanites immediately—global cure research has begun!`,
      tone: 'warning',
      category: 'cure',
    });
  }
  return {
    ...previous,
    status: 'running',
    speed: 1,
    countries,
    selectedCountry: countryId,
    totalInfected: seedFraction * target.population,
    infectedCountries: 1,
    events: initialEvents,
  };
};

export const evaluateOutcome = (state: GameState, _totalInfected: number, totalDeaths: number): 'running' | 'won' | 'lost' => {
  const livingPopulation = Math.max(0, state.totalPopulation - totalDeaths);

  // Victory means humanity is effectively extinct: at least 99.4% of the
  // starting population must have died. Infection alone can never win.
  if (livingPopulation <= state.totalPopulation * 0.006) return 'won';
  if (state.cure >= 100) return 'lost';
  if (state.lowPopulationDays >= 18 && _totalInfected < 50) return 'lost';
  return 'running';
};

export const canBuyTrait = (state: GameState, traitId: string): boolean => {
  const def = traitById(traitId);
  if (!def || (state.status !== 'running' && state.status !== 'picking')) return false;
  if (def.pathogenOnly && def.pathogenOnly !== state.pathogenId) return false;
  if (state.traits.includes(traitId)) return false;
  if (state.dna < def.cost) return false;
  if (def.prerequisites && def.prerequisites.length > 0) {
    return def.requireAll
      ? def.prerequisites.every((p) => state.traits.includes(p))
      : def.prerequisites.some((p) => state.traits.includes(p));
  }
  return true;
};

export const canDevolveTrait = (state: GameState, traitId: string): boolean => {
  if (!state.traits.includes(traitId)) return false;
  const def = traitById(traitId);
  if (!def || def.activeAction) return false;
  const pathogen = pathogenById(state.pathogenId);
  if (pathogen.devolveCostPenalty > 0 && state.dna < pathogen.devolveCostPenalty) return false;

  // Ensure no remaining owned trait loses its last satisfied prerequisite
  const remaining = state.traits.filter((id) => id !== traitId);
  for (const ownedId of remaining) {
    const owned = traitById(ownedId);
    if (!owned?.prerequisites || owned.prerequisites.length === 0) continue;
    const stillValid = owned.requireAll
      ? owned.prerequisites.every((p) => remaining.includes(p))
      : owned.prerequisites.some((p) => remaining.includes(p));
    if (!stillValid) return false;
  }
  return true;
};

const applyActiveTraitAction = (state: GameState, def: TraitDefinition): GameState => {
  const next = { ...state, countries: { ...state.countries }, events: state.events, bubbles: [...state.bubbles] };

  if (def.activeAction === 'spore-burst') {
    const count = def.effects.sporeBurst ?? 4;
    const unreached = Object.values(next.countries)
      .filter((c) => !c.infectedEver && c.infected === 0)
      .sort((a, b) => Number(b.isIsland) - Number(a.isIsland) || b.population - a.population);
    const picked: CountryState[] = [];
    for (let i = 0; i < count && unreached.length > 0; i += 1) {
      const idx = Math.floor(stableRandom(next.seed + i * 19, next.day, def.id) * unreached.length);
      const chosen = unreached.splice(idx, 1)[0];
      if (chosen) picked.push(chosen);
    }
    for (const target of picked) {
      const seedAmt = Math.max(0.001, Math.min(0.03, 5000 / Math.max(1, target.population)));
      next.countries[target.id] = { ...target, infected: seedAmt, infectedEver: true };
      next.bubbles.push({
        id: `bio-${next.day}-${target.id}`,
        countryId: target.id,
        kind: 'bio',
        amount: 3,
        expiresDay: next.day + 12,
        offsetX: (stableRandom(next.seed, next.day, `${target.id}x`) - 0.5) * 8,
        offsetY: (stableRandom(next.seed, next.day, `${target.id}y`) - 0.5) * 6,
      });
    }
    if (picked.length > 0) {
      next.infectedCountries += picked.length;
      next.events = addEvent(next.events, {
        day: next.day,
        title: `${def.name} released`,
        detail: `Airborne fungal spores colonized ${picked.map((c) => c.name).slice(0, 3).join(', ')}${picked.length > 3 ? ` +${picked.length - 3} more` : ''}.`,
        tone: 'good',
        category: 'spread',
      });
    }
  } else if (def.activeAction === 'cure-reset') {
    const setback = def.effects.cureReset ?? 12;
    next.cure = Math.max(0, next.cure - setback);
    next.events = addEvent(next.events, {
      day: next.day,
      title: `${def.name} deployed`,
      detail: `Global cure research set back by ${setback}% as laboratories lose valid reference samples.`,
      tone: 'good',
      category: 'cure',
    });
  } else if (def.activeAction === 'prion-collapse') {
    next.collapseTriggered = true;
    next.events = addEvent(next.events, {
      day: next.day,
      title: 'Sudden Collapse activated',
      detail: `Latent ${next.customName} proteins misfold simultaneously across infected hosts worldwide!`,
      tone: 'warning',
      category: 'mutation',
    });
  } else if (def.activeAction === 'grid-overload') {
    next.blackouts += 2;
    next.cure = Math.max(0, next.cure - 6);
    const hubs = Object.values(next.countries)
      .filter((c) => c.infected > 0.02 && c.wealth > 0.55 && !c.collapsed)
      .sort((a, b) => b.wealth - a.wealth)
      .slice(0, 3);
    for (const hub of hubs) {
      next.countries[hub.id] = { ...hub, collapsed: true, cureContribution: 0 };
    }
    next.events = addEvent(next.events, {
      day: next.day,
      title: 'Power grid overload',
      detail: `Cascading blackouts disabled major research grids${hubs.length ? ` in ${hubs.map((h) => h.name).join(', ')}` : ''}.`,
      tone: 'warning',
      category: 'world',
    });
  }

  return next;
};

export const buyTrait = (state: GameState, traitId: string): GameState => {
  const def = traitById(traitId);
  if (!def || !canBuyTrait(state, traitId)) return state;
  let next: GameState = {
    ...state,
    dna: state.dna - def.cost,
    traits: [...state.traits, traitId],
    events: addEvent(state.events, {
      day: state.day,
      title: `${def.name} evolved`,
      detail: def.description,
      tone: 'good',
      category: 'mutation',
    }),
  };
  if (def.activeAction) {
    next = applyActiveTraitAction(next, def);
  }
  const newlyCompleted = activeDamageCombos(next.traits).filter(
    (combo) => !activeDamageCombos(state.traits).some((active) => active.id === combo.id),
  );
  for (const combo of newlyCompleted) {
    next.events = addEvent(next.events, {
      day: next.day,
      title: `Combo unlocked: ${combo.name}`,
      detail: `The full upgrade combination is active! Bonus severity +${Math.round(combo.severity * 100)} and lethality +${Math.round(combo.lethality * 100)}.`,
      tone: 'good',
      category: 'mutation',
    });
  }
  const stats = computePathogenStats(next);
  return { ...next, ...stats };
};

export const devolveTrait = (state: GameState, traitId: string): GameState => {
  const def = traitById(traitId);
  if (!def || !canDevolveTrait(state, traitId)) return state;
  const pathogen = pathogenById(state.pathogenId);
  const dnaDelta = pathogen.devolveCostPenalty > 0 ? -pathogen.devolveCostPenalty : Math.max(2, Math.floor(def.cost * 0.5));
  const next: GameState = {
    ...state,
    dna: Math.max(0, state.dna + dnaDelta),
    traits: state.traits.filter((id) => id !== traitId),
    mutatedTraits: state.mutatedTraits.filter((id) => id !== traitId),
    events: addEvent(state.events, {
      day: state.day,
      title: `${def.name} devolved`,
      detail: dnaDelta >= 0 ? `Trait removed. +${dnaDelta} DNA recovered.` : `Volatile trait purged for ${Math.abs(dnaDelta)} DNA.`,
      tone: 'neutral',
      category: 'mutation',
    }),
  };
  const stats = computePathogenStats(next);
  return { ...next, ...stats };
};

export const collectBubble = (state: GameState, bubbleIdOrCountry?: string): GameState => {
  const bubble = bubbleIdOrCountry
    ? state.bubbles.find((b) => b.id === bubbleIdOrCountry || b.countryId === bubbleIdOrCountry)
    : state.bubbles[0];
  if (!bubble) return state;

  const remaining = state.bubbles.filter((b) => b.id !== bubble.id);
  if (bubble.kind === 'cure') {
    const cureDrop = Math.min(state.cure, bubble.amount);
    return {
      ...state,
      cure: Math.max(0, state.cure - cureDrop),
      dna: state.dna + 2,
      bubblesCollected: state.bubblesCollected + 1,
      bubbles: remaining,
      events: addEvent(state.events, {
        day: state.day,
        title: 'Research disrupted',
        detail: `Cure bubble popped (-${cureDrop.toFixed(1)}% cure progress, +2 DNA).`,
        tone: 'good',
        category: 'cure',
      }),
    };
  }
  return {
    ...state,
    dna: state.dna + bubble.amount,
    bubblesCollected: state.bubblesCollected + 1,
    bubbles: remaining,
    events: addEvent(state.events, {
      day: state.day,
      title: bubble.kind === 'bio' ? 'Outbreak bio-signal' : 'DNA cluster captured',
      detail: `+${bubble.amount} DNA points harvested.`,
      tone: 'good',
      category: 'spread',
    }),
  };
};

const pickWorldFlavorEvent = (state: GameState): GameEvent | null => {
  if (state.day === 18) {
    return { day: state.day, title: 'Global Aviation Expo', detail: 'Record international flights boost long-haul air travel this week.', tone: 'neutral', category: 'world' };
  }
  if (state.day === 45) {
    return { day: state.day, title: 'Seasonal Heatwave', detail: 'Rising temperatures challenge non-adapted strains in arid regions.', tone: 'neutral', category: 'world' };
  }
  if (state.day === 82) {
    return { day: state.day, title: 'Maritime Trade Surge', detail: 'Peak container shipping increases sea corridor volume.', tone: 'neutral', category: 'world' };
  }
  return null;
};

export const advanceDay = (previous: GameState): GameState => {
  if (previous.status !== 'running' || previous.speed === 0) return previous;

  const day = previous.day + 1;
  const state: GameState = {
    ...previous,
    day,
    countries: Object.fromEntries(
      Object.entries(previous.countries).map(([id, country]) => [id, { ...country }]),
    ),
    bubbles: previous.bubbles.filter((b) => b.expiresDay > day),
    activeRoutes: previous.activeRoutes.filter((r) => r.startDay + r.durationDays > day),
    events: previous.events,
  };

  const pathogen = pathogenById(state.pathogenId);
  const diff = difficultyScale[state.difficulty];
  const stats = computePathogenStats(state);
  state.infectivity = stats.infectivity;
  state.severity = stats.severity;
  state.lethality = stats.lethality;

  const inLatency = pathogen.mechanic === 'latency' && !state.collapseTriggered && day < 160;
  const collapseActive = pathogen.mechanic === 'latency' && (state.collapseTriggered || day >= 160);
  if (pathogen.mechanic === 'latency' && day === 160 && !state.collapseTriggered) {
    state.collapseTriggered = true;
    state.events = addEvent(state.events, {
      day,
      title: 'Latent phase complete',
      detail: `${state.customName} has entered irreversible systemic collapse across infected hosts!`,
      tone: 'warning',
      category: 'mutation',
    });
  }

  const infBonus = traitEffect(state, 'infectivity');
  const airSpread = traitEffect(state, 'airSpread');
  const seaSpread = traitEffect(state, 'seaSpread');
  const landSpread = traitEffect(state, 'landSpread');
  const coldResist = traitEffect(state, 'coldResist');
  const heatResist = traitEffect(state, 'heatResist');
  const humidBoost = traitEffect(state, 'humidBoost') + (pathogen.mechanic === 'climate' ? 0.25 : 0);
  const aridBoost = traitEffect(state, 'aridBoost');
  const urbanBoost = traitEffect(state, 'urbanBoost');
  const ruralBoost = traitEffect(state, 'ruralBoost');
  const drugResist = traitEffect(state, 'drugResist');
  const stealthBoost = traitEffect(state, 'stealth');
  const cureSlow = traitEffect(state, 'cureSlow');

  const severityFactor = Math.max(0.04, stats.severity / 100);
  const lethalityFactor = Math.max(0, stats.lethality / 100);
  const visibilityFactor = Math.max(0.05, severityFactor * Math.max(0.18, pathogen.baseStealth - stealthBoost * 0.45));

  const prevCountries = Object.values(previous.countries);
  const infectedBefore = prevCountries.reduce((sum, c) => sum + c.infected * c.population, 0);
  const globalAirPressure = prevCountries.reduce(
    (sum, c) => (c.hasAirport && !c.airportsClosed ? sum + c.infected * c.airTraffic * c.population : sum),
    0,
  ) / Math.max(1, state.totalPopulation);
  const globalSeaPressure = prevCountries.reduce(
    (sum, c) => (c.hasSeaport && !c.seaportsClosed ? sum + c.infected * c.seaTraffic * c.population : sum),
    0,
  ) / Math.max(1, state.totalPopulation);

  let totalInfected = 0;
  let totalDeaths = 0;
  let infectedCountries = 0;
  let newCountriesReached = 0;
  let totalCureGain = 0;
  const newlyInfectedNames: string[] = [];
  const newClosures: string[] = [];

  for (const country of Object.values(state.countries)) {
    const old = previous.countries[country.id]!;
    const healthyFrac = Math.max(0, 1 - old.infected - old.deaths / Math.max(1, country.population));

    const ultraMode = state.difficulty === 'ultra';
    const penaltyMult = ultraMode ? 1.35 : 1;

    // Climate & drug resistance factors
    const coldPenalty =
      country.temperature < 0.36
        ? Math.max(ultraMode ? 0.06 : 0.16, 1 - (0.36 - country.temperature) * 2.2 * penaltyMult * Math.max(0, 1 - coldResist))
        : 1;
    const heatPenalty =
      country.temperature > 0.66
        ? Math.max(ultraMode ? 0.08 : 0.22, 1 - (country.temperature - 0.66) * 2.1 * penaltyMult * Math.max(0, 1 - heatResist))
        : 1;
    const drugPenalty =
      country.wealth > 0.55
        ? Math.max(ultraMode ? 0.06 : 0.22, 1 - (country.wealth - 0.55) * 1.7 * penaltyMult * Math.max(0, 1 - drugResist))
        : 1;

    const climateAffinity =
      1 +
      (country.climateTag === 'humid' ? humidBoost * 0.45 : 0) +
      (country.climateTag === 'arid' ? aridBoost * 0.45 : 0) +
      country.urbanization * urbanBoost * 0.35 +
      (1 - country.urbanization) * ruralBoost * 0.35;

    const networkBoost = pathogen.mechanic === 'network' ? 0.8 + country.wealth * 0.55 : 1;
    const fungalDrag = pathogen.mechanic === 'climate' ? 0.52 : 1;
    const quarantineDrag = old.collapsed ? 1.05 : old.bordersClosed ? (ultraMode ? 0.34 : 0.72) : 1;
    const importScale = ultraMode ? 0.56 : 1;

    // Local infection spread
    const baseRate = 0.068 * pathogen.baseSpread * (1 + infBonus) * diff.spread * coldPenalty * heatPenalty * drugPenalty * climateAffinity * networkBoost * quarantineDrag;
    const localGrowth = old.infected * healthyFrac * baseRate;

    // Cross-border import
    let borderImport = 0;
    if (!old.bordersClosed && healthyFrac > 0) {
      const neighborPressure = old.neighbors.reduce((sum, nid) => {
        const nb = previous.countries[nid];
        if (!nb || nb.bordersClosed) return sum;
        return sum + nb.infected;
      }, 0);
      if (neighborPressure > 0.008) {
        borderImport = neighborPressure * (0.006 + landSpread * 0.012) * importScale * fungalDrag * coldPenalty * drugPenalty;
      }
    }

    // Air & Sea imports
    let airImport = 0;
    if (country.hasAirport && !old.airportsClosed && globalAirPressure > 0.0005 && healthyFrac > 0) {
      const airChance = globalAirPressure * country.airTraffic * (0.04 + airSpread * 0.09) * importScale * fungalDrag * (pathogen.mechanic === 'network' ? 1.45 : 1);
      if (old.infected > 0 || stableRandom(state.seed, day, `${country.id}-air`) < Math.min(0.45, airChance * 5.5)) {
        airImport = Math.max(old.infected === 0 ? 0.0004 : 0, airChance * 0.6);
      }
    }

    let seaImport = 0;
    if (country.hasSeaport && !old.seaportsClosed && globalSeaPressure > 0.0005 && healthyFrac > 0) {
      const seaChance = globalSeaPressure * country.seaTraffic * (0.025 + seaSpread * 0.075) * importScale * fungalDrag;
      if (old.infected > 0 || stableRandom(state.seed, day, `${country.id}-sea`) < Math.min(0.4, seaChance * 5.0)) {
        seaImport = Math.max(old.infected === 0 ? 0.0004 : 0, seaChance * 0.55);
      }
    }

    const totalGain = Math.min(healthyFrac, localGrowth + borderImport + airImport + seaImport);
    let nextInfected = Math.min(1, old.infected + totalGain);

    // Mortality drains from infected hosts
    let newDeaths = 0;
    if (nextInfected > 0 && lethalityFactor > 0.01) {
      const endgameBoost = healthyFrac < 0.05 ? 2.2 : 1;
      const healthcareMitigation = old.collapsed
        ? ultraMode
          ? 1.15
          : 1.35
        : ultraMode
          ? Math.max(0.28, 1 - country.healthcare * 0.55)
          : Math.max(0.45, 1 - country.healthcare * 0.35);
      const rawDeaths =
        nextInfected *
        country.population *
        lethalityFactor *
        0.0124 *
        healthcareMitigation *
        endgameBoost *
        (collapseActive ? 2.2 : 1);
      newDeaths = Math.min(nextInfected * country.population, rawDeaths);
      nextInfected = Math.max(0, nextInfected - newDeaths / Math.max(1, country.population));
    }

    country.infected = nextInfected;
    country.deaths = Math.min(country.population, old.deaths + newDeaths);

    if (!old.infectedEver && country.infected > 0.0001) {
      country.infectedEver = true;
      newCountriesReached += 1;
      newlyInfectedNames.push(country.name);
      if (state.bubbles.length < 7) {
        state.bubbles.push({
          id: `bio-${day}-${country.id}`,
          countryId: country.id,
          kind: 'bio',
          amount: ultraMode ? 2 : 4,
          expiresDay: day + 14,
          offsetX: (stableRandom(state.seed, day, `${country.id}bx`) - 0.5) * 6,
          offsetY: (stableRandom(state.seed, day, `${country.id}by`) - 0.5) * 6,
        });
      }
    }

    // Awareness & closures
    const deathShare = country.deaths / Math.max(1, country.population);
    const localNotice = (country.infected * visibilityFactor * 2.2 + deathShare * 9.0) * diff.awareness;
    const globalNotice = state.discovered ? (0.14 + stats.severity * 0.008 + stats.lethality * 0.012) * diff.awareness : 0;
    const awarenessGain = (inLatency ? 0.25 : 1) * (localNotice + globalNotice * (0.4 + country.wealth * 0.6));
    country.awareness = Math.min(100, old.awareness + awarenessGain);

    const collapsed = old.collapsed || deathShare > 0.36 || (country.infected > 0.65 && stats.lethality > 55);
    country.collapsed = collapsed;

    if (state.discovered && !collapsed) {
      const borderThreshold = ultraMode ? 10 : 36;
      const airportAwareness = ultraMode ? 16 : 54;
      const airportCure = ultraMode ? 12 : 42;
      const seaportAwareness = ultraMode ? 24 : 72;
      const seaportCure = ultraMode ? 18 : 65;

      if (!old.bordersClosed && country.awareness >= borderThreshold) {
        country.bordersClosed = true;
        if (country.wealth > 0.6 || newClosures.length < 2) newClosures.push(`${country.name} closed land borders`);
      }
      if (country.hasAirport && !old.airportsClosed && (country.awareness >= airportAwareness || state.cure >= airportCure)) {
        country.airportsClosed = true;
        if (country.wealth > 0.62) newClosures.push(`${country.name} suspended flights`);
      }
      if (country.hasSeaport && !old.seaportsClosed && (country.awareness >= seaportAwareness || state.cure >= seaportCure)) {
        country.seaportsClosed = true;
        if (country.isIsland || country.wealth > 0.65) newClosures.push(`${country.name} closed seaports`);
      }
    }

    // Cure contribution from healthy wealthy nations
    if (state.discovered && !collapsed && country.awareness > 14 && state.cure < 100) {
      const contrib =
        country.wealth *
        country.healthcare *
        Math.max(0.05, healthyFrac + country.infected * 0.25) *
        (country.awareness / 100) *
        0.014;
      country.cureContribution = contrib;
      totalCureGain += contrib;
    } else {
      country.cureContribution = 0;
    }

    if (country.infected > 0.0001) infectedCountries += 1;
    totalInfected += country.infected * country.population;
    totalDeaths += country.deaths;
  }

  state.totalInfected = totalInfected;
  state.totalDeaths = totalDeaths;
  state.infectedCountries = infectedCountries;
  state.awareness =
    Object.values(state.countries).reduce((sum, c) => sum + c.awareness * c.population, 0) /
    Math.max(1, state.totalPopulation);
  state.lowPopulationDays = totalInfected < 50 ? state.lowPopulationDays + 1 : 0;

  // Discovery check
  if (!state.discovered) {
    const prevRatio = totalInfected / Math.max(1, state.totalPopulation);
    const shouldDiscover =
      state.difficulty === 'ultra'
        ? totalDeaths > 25 ||
          (prevRatio > 0.00025 && stats.severity >= 4) ||
          (prevRatio > 0.004 && stats.severity >= 1) ||
          (prevRatio > 0.008 && !inLatency) ||
          (day >= 40 && totalInfected > 400_000 && !inLatency)
        : totalDeaths > 400 ||
          (prevRatio > 0.003 && stats.severity >= 18) ||
          (prevRatio > 0.045 && stats.severity >= 8) ||
          (prevRatio > 0.28 && !inLatency);
    if (shouldDiscover) {
      state.discovered = true;
      state.discoveredDay = day;
      const topCountry = Object.values(state.countries).sort((a, b) => b.infected - a.infected)[0];
      state.events = addEvent(state.events, {
        day,
        title: `${state.customName} identified`,
        detail: `Physicians in ${topCountry?.name ?? 'a major hub'} isolate a novel pathogen. Global tracking initiated.`,
        tone: 'warning',
        category: 'cure',
      });
    }
  }

  // Global Cure Progress
  if (state.discovered && state.cure < 100) {
    const ultraCure = state.difficulty === 'ultra';
    const cureSlowMultiplier = 1 / ((1 + cureSlow * 0.9) * pathogen.cureResistance);
    const urgency = 1 + (stats.lethality / 100) * (ultraCure ? 1.25 : 0.95) + (stats.severity / 100) * (ultraCure ? 0.55 : 0.35);
    const baseCureFloor = pathogen.startsDiscovered ? (ultraCure ? 0.42 : 0.24) : ultraCure ? 0.14 : 0.04;
    const effectiveCureSpeed =
      (totalCureGain * 0.28 + baseCureFloor) *
      diff.cure *
      urgency *
      cureSlowMultiplier *
      1.5; // Global research acceleration: cures develop 50% faster in every mode.
    const prevCure = state.cure;
    state.cureSpeed = effectiveCureSpeed;
    state.cure = Math.min(100, prevCure + effectiveCureSpeed);

    for (const milestone of [10, 25, 50, 75, 90]) {
      if (prevCure < milestone && state.cure >= milestone) {
        state.events = addEvent(state.events, {
          day,
          title: `Cure at ${milestone}%`,
          detail:
            milestone >= 75
              ? `Clinical trials near completion for ${state.customName}!`
              : `International labs pass ${milestone}% sequencing milestone.`,
          tone: milestone >= 50 ? 'bad' : 'warning',
          category: 'cure',
        });
      }
    }
  } else {
    state.cureSpeed = 0;
  }

  // DNA Income
  const spreadGain = Math.max(0, totalInfected - infectedBefore) / Math.max(1, state.totalPopulation);
  const symbiontBonus = pathogen.mechanic === 'hosts' ? (totalInfected / Math.max(1, state.totalPopulation)) * 0.35 : 0;
  const dnaMultiplier = state.difficulty === 'ultra' ? 0.55 : 1;
  state.dna += Math.min(2.8, 0.12 + newCountriesReached * 1.8 + spreadGain * 20 + symbiontBonus) * dnaMultiplier;

  // Periodic DNA and Cure Bubbles
  if (day % 11 === 3 && state.bubbles.length < 7) {
    const candidates = Object.values(state.countries).filter((c) => c.infected > 0.0005 && c.infected < 0.85);
    if (candidates.length > 0) {
      const target = candidates[Math.floor(stableRandom(state.seed, day, 'dna-bubble') * candidates.length)]!;
      state.bubbles.push({
        id: `dna-${day}-${target.id}`,
        countryId: target.id,
        kind: 'dna',
        amount:
          state.difficulty === 'ultra'
            ? 2 + Math.floor(stableRandom(state.seed + 5, day, target.id) * 2)
            : 3 + Math.floor(stableRandom(state.seed + 5, day, target.id) * 3),
        expiresDay: day + 13,
        offsetX: (stableRandom(state.seed, day, 'ox') - 0.5) * 7,
        offsetY: (stableRandom(state.seed, day, 'oy') - 0.5) * 7,
      });
    }
  }
  if (state.discovered && state.cure > 6 && state.cure < 97 && day % 16 === 7 && state.bubbles.length < 7) {
    const labs = Object.values(state.countries).filter((c) => c.cureContribution > 0.002);
    if (labs.length > 0) {
      const lab = labs[Math.floor(stableRandom(state.seed, day, 'cure-bubble') * labs.length)]!;
      state.bubbles.push({
        id: `cure-${day}-${lab.id}`,
        countryId: lab.id,
        kind: 'cure',
        amount: state.difficulty === 'ultra' ? 1.2 : 2.5,
        expiresDay: day + 11,
        offsetX: (stableRandom(state.seed, day, 'cx') - 0.5) * 6,
        offsetY: (stableRandom(state.seed, day, 'cy') - 0.5) * 6,
      });
    }
  }

  // Deterministic Travel Routes for Map Animation
  if (day % 3 === 1 && state.activeRoutes.length < 8) {
    const allList = Object.values(state.countries);
    const infectedAir = allList.filter((c) => c.hasAirport && !c.airportsClosed && c.infected > 0.01);
    const openAir = allList.filter((c) => c.hasAirport && !c.airportsClosed);
    if (infectedAir.length > 0 && openAir.length > 1) {
      const from = infectedAir[Math.floor(stableRandom(state.seed, day, 'airFrom') * infectedAir.length)]!;
      const to = openAir[Math.floor(stableRandom(state.seed + 11, day, 'airTo') * openAir.length)]!;
      if (from.id !== to.id) {
        const route: TravelRoute = {
          id: `route-air-${day}-${from.id}-${to.id}`,
          fromId: from.id,
          toId: to.id,
          kind: 'air',
          infected: from.infected > 0.02,
          startDay: day,
          durationDays: 5,
        };
        state.activeRoutes.push(route);
      }
    }
    const infectedSea = allList.filter((c) => c.hasSeaport && !c.seaportsClosed && c.infected > 0.01);
    const openSea = allList.filter((c) => c.hasSeaport && !c.seaportsClosed);
    if (infectedSea.length > 0 && openSea.length > 1 && day % 6 === 1) {
      const from = infectedSea[Math.floor(stableRandom(state.seed, day, 'seaFrom') * infectedSea.length)]!;
      const to = openSea[Math.floor(stableRandom(state.seed + 23, day, 'seaTo') * openSea.length)]!;
      if (from.id !== to.id) {
        state.activeRoutes.push({
          id: `route-sea-${day}-${from.id}-${to.id}`,
          fromId: from.id,
          toId: to.id,
          kind: 'sea',
          infected: from.infected > 0.02,
          startDay: day,
          durationDays: 7,
        });
      }
    }
  }

  // Spontaneous Symptom Mutations
  const mutChance = pathogen.mutationChance + traitEffect(state, 'mutationRate');
  if (totalInfected > 1500 && stableRandom(state.seed + 41, day, pathogen.id) < mutChance) {
    const symptomPool = traitsForBranch('symptoms', state.pathogenId).filter((t) => canBuyTrait({ ...state, dna: 999 }, t.id));
    if (symptomPool.length > 0) {
      const picked = symptomPool[Math.floor(stableRandom(state.seed + 77, day, 'mut') * symptomPool.length)]!;
      state.traits = [...state.traits, picked.id];
      state.mutatedTraits = [...state.mutatedTraits, picked.id];
      state.mutationCount += 1;
      const updated = computePathogenStats(state);
      state.infectivity = updated.infectivity;
      state.severity = updated.severity;
      state.lethality = updated.lethality;
      state.events = addEvent(state.events, {
        day,
        title: `Mutation: ${picked.name}`,
        detail: `${state.customName} spontaneously mutated ${picked.name}!`,
        tone: 'good',
        category: 'mutation',
      });
    } else {
      state.mutationCount += 1;
      state.dna += 3;
    }
  }

  // News headlines for arrivals, closures, and world flavor
  if (newlyInfectedNames.length > 0 && (state.infectedCountries <= 5 || state.infectedCountries % 12 === 0)) {
    state.events = addEvent(state.events, {
      day,
      title: `First case in ${newlyInfectedNames[0]}`,
      detail: `${state.customName} has arrived in ${newlyInfectedNames[0]} (${infectedCountries} nations infected).`,
      tone: 'good',
      category: 'spread',
    });
  }
  if (newClosures.length > 0) {
    state.events = addEvent(state.events, {
      day,
      title: newClosures[0]!,
      detail: 'Authorities tighten containment measures as public anxiety climbs.',
      tone: 'warning',
      category: 'response',
    });
  }
  const flavor = pickWorldFlavorEvent(state);
  if (flavor) state.events = addEvent(state.events, flavor);

  // Victory / Defeat Check
  state.status = evaluateOutcome(state, totalInfected, totalDeaths);
  if (state.status !== 'running') {
    state.speed = 0;
    state.events = addEvent(state.events, {
      day,
      title: state.status === 'won' ? `${state.customName} triumphs` : `${state.customName} defeated`,
      detail:
        state.status === 'won'
          ? pathogen.winLabel
          : state.cure >= 100
            ? 'Global cure distributed before collapse.'
            : 'The pathogen ran out of viable hosts.',
      tone: state.status === 'won' ? 'good' : 'bad',
      category: 'world',
    });
  }

  return state;
};

export const advanceDays = (state: GameState, days: number): GameState => {
  let next = state;
  for (let index = 0; index < days && next.status === 'running'; index += 1) next = advanceDay(next);
  return next;
};

export const averageInfection = (state: GameState): number =>
  state.totalInfected / Math.max(1, state.totalPopulation);

export const calculateScore = (state: GameState): { score: number; stars: 1 | 2 | 3 | 4 | 5 } => {
  if (state.status !== 'won') return { score: 0, stars: 1 };
  const diffMult = difficultyScale[state.difficulty].scoreMult;
  const speedBonus = Math.max(200, 1400 - state.day * 2.5);
  const cureBonus = Math.max(0, (100 - state.cure) * 18);
  const score = Math.round((1500 + speedBonus + cureBonus) * diffMult);
  const stars: 1 | 2 | 3 | 4 | 5 =
    score >= 5200 ? 5 : score >= 3900 ? 4 : score >= 2800 ? 3 : score >= 1900 ? 2 : 1;
  return { score, stars };
};

export const nextPathogenToUnlock = (wonPathogenId: string): string | null => {
  const order = ['bacterium', 'virus', 'mycelium', 'symbiont', 'silent-protein', 'nano-swarm'];
  const idx = order.indexOf(wonPathogenId);
  return idx >= 0 && idx < order.length - 1 ? order[idx + 1]! : null;
};

export const defaultProgression = (): ProgressionRecord => ({
  unlockedPathogens: ['bacterium'],
  bestByPathogen: {},
  ultraMedals: [],
  achievements: [],
  gamesWon: 0,
  gamesPlayed: 0,
});

export const recordRunOutcome = (
  prev: ProgressionRecord,
  game: GameState,
): { progression: ProgressionRecord; newlyUnlocked: string | null; earnedGoldMedal: boolean; isNewGoldMedal: boolean } => {
  const existingMedals = Array.isArray(prev.ultraMedals) ? prev.ultraMedals : [];
  if (game.status !== 'won') {
    return {
      progression: {
        ...prev,
        ultraMedals: existingMedals,
        gamesPlayed: prev.gamesPlayed + 1,
      },
      newlyUnlocked: null,
      earnedGoldMedal: false,
      isNewGoldMedal: false,
    };
  }

  const { score, stars } = calculateScore(game);
  const nextUnlock = nextPathogenToUnlock(game.pathogenId);
  const alreadyUnlocked = nextUnlock ? prev.unlockedPathogens.includes(nextUnlock) : true;
  const existingBest = prev.bestByPathogen[game.pathogenId];
  const earnedGoldMedal = game.difficulty === 'ultra';
  const isNewGoldMedal = earnedGoldMedal && !existingMedals.includes(game.pathogenId);
  const ultraMedals = isNewGoldMedal ? [...existingMedals, game.pathogenId] : existingMedals;

  return {
    progression: {
      ...prev,
      gamesPlayed: prev.gamesPlayed + 1,
      gamesWon: prev.gamesWon + 1,
      unlockedPathogens:
        nextUnlock && !alreadyUnlocked ? [...prev.unlockedPathogens, nextUnlock] : prev.unlockedPathogens,
      ultraMedals,
      bestByPathogen: {
        ...prev.bestByPathogen,
        [game.pathogenId]:
          !existingBest || score > existingBest.score
            ? { stars, score, difficulty: game.difficulty, days: game.day }
            : existingBest,
      },
    },
    newlyUnlocked: nextUnlock && !alreadyUnlocked ? nextUnlock : null,
    earnedGoldMedal,
    isNewGoldMedal,
  };
};

export const allTraitIds = traits.map((t) => t.id);
