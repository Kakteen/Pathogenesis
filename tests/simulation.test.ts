import { describe, expect, it } from 'vitest';
import {
  advanceDays,
  activeDamageCombos,
  buyTrait,
  calculateScore,
  canBuyTrait,
  canDevolveTrait,
  collectBubble,
  createGame,
  defaultProgression,
  devolveTrait,
  evaluateOutcome,
  nextPathogenToUnlock,
  plantPatientZero,
  recordRunOutcome,
} from '../src/sim/simulation';
import { worldSeeds } from '../src/map/world';
import type { CountrySeed } from '../src/sim/types';

const seeds: CountrySeed[] = [
  {
    id: '356',
    name: 'India',
    population: 1_400_000_000,
    wealth: 0.48,
    temperature: 0.8,
    humidity: 0.85,
    climateTag: 'humid',
    urbanization: 0.6,
    hasAirport: true,
    hasSeaport: true,
    isIsland: false,
    airTraffic: 0.8,
    seaTraffic: 0.6,
    healthcare: 0.52,
    neighbors: ['156'],
  },
  {
    id: '156',
    name: 'China',
    population: 1_400_000_000,
    wealth: 0.68,
    temperature: 0.55,
    humidity: 0.55,
    climateTag: 'temperate',
    urbanization: 0.78,
    hasAirport: true,
    hasSeaport: true,
    isIsland: false,
    airTraffic: 0.9,
    seaTraffic: 0.75,
    healthcare: 0.72,
    neighbors: ['356'],
  },
  {
    id: '304',
    name: 'Greenland',
    population: 60_000,
    wealth: 0.85,
    temperature: 0.1,
    humidity: 0.4,
    climateTag: 'cold',
    urbanization: 0.5,
    hasAirport: false,
    hasSeaport: true,
    isIsland: true,
    airTraffic: 0,
    seaTraffic: 0.55,
    healthcare: 0.85,
    neighbors: [],
  },
];

describe('Pathogenesis simulation', () => {
  it('requires near-total human extinction rather than infection for victory', () => {
    const base = createGame(seeds, 'symbiont', 'normal', 42);
    const infectedOnly = { ...base, totalInfected: base.totalPopulation, totalDeaths: 0 };
    expect(evaluateOutcome(infectedOnly, infectedOnly.totalInfected, infectedOnly.totalDeaths)).toBe('running');

    const extinct = { ...base, totalInfected: 0, totalDeaths: base.totalPopulation * 0.995 };
    expect(evaluateOutcome(extinct, extinct.totalInfected, extinct.totalDeaths)).toBe('won');
  });

  it('unlocks damage combos only after every required symptom is evolved', () => {
    expect(activeDamageCombos(['coughing', 'pneumonia'])).toHaveLength(0);
    expect(activeDamageCombos(['coughing', 'pneumonia', 'pulmonary-edema']).map((combo) => combo.id))
      .toContain('respiratory-cascade');
  });

  it('supports Patient Zero picking mode with randomized defaults and manual override', () => {
    const firstPick = createGame(seeds, 'bacterium', 'normal', 42, 'pick', 'Aether-7');
    expect(firstPick.status).toBe('picking');
    expect(firstPick.totalInfected).toBe(0);
    expect(firstPick.customName).toBe('Aether-7');
    expect(firstPick.selectedCountry).toBeTruthy();

    const defaultSelections = new Set(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(
        (seed) => createGame(worldSeeds, 'bacterium', 'normal', seed, 'pick').selectedCountry,
      ),
    );
    expect(defaultSelections.size).toBeGreaterThan(1);

    const started = plantPatientZero(firstPick, '156');
    expect(started.status).toBe('running');
    expect(started.countries['156']?.infected).toBeGreaterThan(0);
    expect(started.infectedCountries).toBe(1);
    expect(started.events[0]?.title).toContain('China');
  });

  it('spreads deterministically across borders and sea routes', () => {
    const initial = createGame(seeds, 'bacterium', 'normal', 42);
    const result = advanceDays(initial, 90);
    expect(result.totalInfected).toBeGreaterThan(initial.totalInfected);
    expect(result.infectedCountries).toBeGreaterThanOrEqual(2);
    expect(result).toEqual(advanceDays(initial, 90));
  });

  it('enforces multi-parent and AND prerequisites in the trait tree', () => {
    let state = createGame(seeds, 'bacterium', 'normal', 42);
    // The full prerequisite chain now costs 107 DNA after the 50% upgrade price increase.
    state = { ...state, dna: 150 };
    expect(canBuyTrait(state, 'air-2')).toBe(false);
    expect(canBuyTrait(state, 'extreme-bioaerosol')).toBe(false);

    state = buyTrait(state, 'air-1');
    state = buyTrait(state, 'air-2');
    // Still missing water-2 for Extreme Bioaerosol
    expect(canBuyTrait(state, 'extreme-bioaerosol')).toBe(false);

    state = buyTrait(state, 'water-1');
    state = buyTrait(state, 'water-2');
    expect(canBuyTrait(state, 'extreme-bioaerosol')).toBe(true);
    state = buyTrait(state, 'extreme-bioaerosol');
    expect(state.traits).toContain('extreme-bioaerosol');
  });

  it('supports devolving for refund on Bacterium and DNA cost on Virus', () => {
    let bact = createGame(seeds, 'bacterium', 'normal', 42);
    bact = { ...bact, dna: 30 };
    bact = buyTrait(bact, 'air-1');
    expect(bact.dna).toBe(16);
    expect(canDevolveTrait(bact, 'air-1')).toBe(true);
    bact = devolveTrait(bact, 'air-1');
    expect(bact.traits).not.toContain('air-1');
    expect(bact.dna).toBe(23);

    let virus = createGame(seeds, 'virus', 'normal', 42);
    virus = { ...virus, dna: 20 };
    virus = buyTrait(virus, 'coughing');
    expect(virus.dna).toBe(14);
    virus = devolveTrait(virus, 'coughing');
    expect(virus.traits).not.toContain('coughing');
    expect(virus.dna).toBe(11); // Paid 3 DNA penalty
  });

  it('prevents devolving a prerequisite while a downstream trait depends on it', () => {
    let state = createGame(seeds, 'bacterium', 'normal', 42);
    state = { ...state, dna: 50 };
    state = buyTrait(state, 'air-1');
    state = buyTrait(state, 'air-2');
    expect(canDevolveTrait(state, 'air-1')).toBe(false);
    expect(canDevolveTrait(state, 'air-2')).toBe(true);
  });

  it('triggers Mycelium Spore Burst to colonize isolated islands immediately', () => {
    let state = createGame(seeds, 'mycelium', 'normal', 42, '356');
    state = { ...state, dna: 30 };
    state = buyTrait(state, 'spore-burst-1');
    expect(state.infectedCountries).toBe(3);
    expect(state.countries['304']?.infected).toBeGreaterThan(0);
    expect(state.bubbles.some((b) => b.kind === 'bio')).toBe(true);
  });

  it('starts Nano-swarm discovered on Day 0 with immediate cure pressure', () => {
    const nano = createGame(seeds, 'nano-swarm', 'normal', 42, '356');
    expect(nano.discovered).toBe(true);
    const later = advanceDays(nano, 20);
    expect(later.cure).toBeGreaterThan(0);

    const boosted = buyTrait({ ...later, dna: 40 }, 'code-scramble');
    expect(boosted.cure).toBeLessThan(later.cure);
  });

  it('pops DNA and Cure bubbles cleanly without mutating old state', () => {
    const base = createGame(seeds, 'bacterium', 'normal', 42);
    const withBubbles = {
      ...base,
      cure: 20,
      bubbles: [
        { id: 'b1', countryId: '356', kind: 'dna' as const, amount: 5, expiresDay: 20, offsetX: 0, offsetY: 0 },
        { id: 'b2', countryId: '156', kind: 'cure' as const, amount: 3, expiresDay: 20, offsetX: 0, offsetY: 0 },
      ],
    };
    const afterDna = collectBubble(withBubbles, 'b1');
    expect(afterDna.dna).toBe(base.dna + 5);
    expect(afterDna.bubbles).toHaveLength(1);
    expect(withBubbles.bubbles).toHaveLength(2);

    const afterCure = collectBubble(afterDna, 'b2');
    expect(afterCure.cure).toBe(17);
    expect(afterCure.dna).toBe(base.dna + 7);
    expect(afterCure.bubbles).toHaveLength(0);
  });

  it('computes progression unlocks and score ratings accurately', () => {
    expect(nextPathogenToUnlock('bacterium')).toBe('virus');
    expect(nextPathogenToUnlock('nano-swarm')).toBeNull();

    const won = {
      ...createGame(seeds, 'bacterium', 'brutal', 42),
      status: 'won' as const,
      day: 140,
      cure: 25,
    };
    const { score, stars } = calculateScore(won);
    expect(score).toBeGreaterThan(4000);
    expect(stars).toBe(5);
  });

  it('provides realistic geographic attributes across bundled worldSeeds', () => {
    const greenland = worldSeeds.find((c) => c.name === 'Greenland');
    const saudi = worldSeeds.find((c) => c.name === 'Saudi Arabia');
    const antarctica = worldSeeds.find((c) => c.name === 'Antarctica');
    expect(antarctica).toBeUndefined();
    expect(greenland?.climateTag).toBe('cold');
    expect(greenland?.hasAirport).toBe(false);
    expect(greenland?.hasSeaport).toBe(true);
    expect(saudi?.climateTag).toBe('arid');
  });

  it('can spread across the full worldSeeds map and cause substantial casualties when evolved', () => {
    const india = worldSeeds.find((c) => c.name === 'India')!;
    let state = createGame(worldSeeds, 'bacterium', 'casual', 101, india.id, 'Helix-Zero');
    state = { ...state, dna: 300 };
    for (const id of [
      'air-1',
      'air-2',
      'water-1',
      'water-2',
      'extreme-bioaerosol',
      'cold-1',
      'cold-2',
      'heat-1',
      'drug-1',
      'drug-2',
    ]) {
      state = buyTrait(state, id);
    }
    state = advanceDays(state, 160);
    expect(state.infectedCountries).toBeGreaterThan(100);

    state = { ...state, dna: 200 };
    for (const id of ['coughing', 'pneumonia', 'pulmonary-edema', 'total-organ-failure', 'harden-1', 'harden-2']) {
      state = buyTrait(state, id);
    }
    state = advanceDays(state, 220);
    expect(state.totalDeaths).toBeGreaterThan(0);
    expect(state.status).not.toBe('won');
  });

  it('enforces Ultra Mode as dramatically harder than Brutal', () => {
    let brutal = createGame(seeds, 'bacterium', 'brutal', 42, '356');
    let ultra = createGame(seeds, 'bacterium', 'ultra', 42, '356');

    expect(ultra.dna).toBeLessThan(brutal.dna);

    brutal = buyTrait({ ...brutal, dna: 30 }, 'coughing');
    ultra = buyTrait({ ...ultra, dna: 30 }, 'coughing');

    brutal = advanceDays(brutal, 45);
    ultra = advanceDays(ultra, 45);

    expect(ultra.totalInfected).toBeLessThan(brutal.totalInfected * 0.5);
    expect(ultra.dna).toBeLessThan(brutal.dna);

    const nanoBrutal = advanceDays(createGame(seeds, 'nano-swarm', 'brutal', 42, '356'), 45);
    const nanoUltra = advanceDays(createGame(seeds, 'nano-swarm', 'ultra', 42, '356'), 45);

    expect(nanoUltra.cure).toBeGreaterThan(nanoBrutal.cure * 2);
    expect(nanoUltra.awareness).toBeGreaterThan(nanoBrutal.awareness);
  });

  it('awards a Gold Medal only when beating a pathogen type in Ultra Mode', () => {
    const startProg = defaultProgression();

    const brutalWin = {
      ...createGame(seeds, 'bacterium', 'brutal', 42, '356'),
      status: 'won' as const,
      day: 140,
      cure: 25,
    };
    const afterBrutal = recordRunOutcome(startProg, brutalWin);
    expect(afterBrutal.earnedGoldMedal).toBe(false);
    expect(afterBrutal.progression.ultraMedals).toEqual([]);

    const ultraWin = {
      ...createGame(seeds, 'bacterium', 'ultra', 42, '356'),
      status: 'won' as const,
      day: 165,
      cure: 48,
    };
    const afterUltra = recordRunOutcome(afterBrutal.progression, ultraWin);
    expect(afterUltra.earnedGoldMedal).toBe(true);
    expect(afterUltra.isNewGoldMedal).toBe(true);
    expect(afterUltra.progression.ultraMedals).toEqual(['bacterium']);
    expect(afterUltra.progression.unlockedPathogens).toContain('virus');

    const repeatUltra = recordRunOutcome(afterUltra.progression, ultraWin);
    expect(repeatUltra.earnedGoldMedal).toBe(true);
    expect(repeatUltra.isNewGoldMedal).toBe(false);
    expect(repeatUltra.progression.ultraMedals).toEqual(['bacterium']);
  });
});
