export interface PathogenDefinition {
  id: string;
  name: string;
  descriptor: string;
  classification: string;
  color: string;
  intro: string;
  signature: string;
  mechanicSummary: string;
  winLabel: string;
  winDescription: string;
  unlockRequirement: string;
  baseSpread: number;
  baseSeverity: number;
  baseLethality: number;
  baseStealth: number;
  cureResistance: number;
  mutationChance: number;
  devolveCostPenalty: number;
  startsDiscovered: boolean;
  mechanic: 'resistance' | 'mutation' | 'climate' | 'hosts' | 'latency' | 'network';
}

export const bioNames = [
  'Spicy Cough',
  'Disco Fever',
  'Sneezy Pickle',
  'Chaotic Noodle',
  'Monday Morning',
  'Forbidden Cheese',
  'Goblin Sniffles',
  'Soggy Crouton',
  'Wobbly Kneecap',
  'Suspicious Mayo',
  'Turbo Hiccups',
  'Existential Dread',
  'Angry Broccoli',
  'Glitter Lung',
  'Unpaid Intern',
  'Gas Station Sushi',
  'Awkward Silence',
  'Lukewarm Soup',
  'Cursed Lasagna',
  'Dramatic Sneeze',
];

const namePrefixes = [
  'Spicy',
  'Soggy',
  'Disco',
  'Goblin',
  'Tactical',
  'Turbo',
  'Chaotic',
  'Suspicious',
  'Lukewarm',
  'Haunted',
  'Angry',
  'Wobbly',
  'Cursed',
  'Radioactive',
  'Fermented',
  'Dramatic',
  'Glitter',
  'Crispy',
  'Awkward',
  'Unpaid',
];

const nameSuffixes = [
  'Cough',
  'Sniffles',
  'Pickle',
  'Noodle',
  'Hiccups',
  'Toast',
  'Lasagna',
  'Cheese',
  'Broccoli',
  'Crouton',
  'Waffle',
  'Sneeze',
  'Mayo',
  'Taco',
  'Spoon',
  'Pigeon',
  'Soup',
  'Intern',
  'Goblin',
  'Rash',
];

export const pickFunnyBioName = (exclude?: string): string => {
  const candidates = new Set<string>(bioNames);
  for (const prefix of namePrefixes) {
    for (const suffix of nameSuffixes) {
      if (prefix.toLowerCase() === suffix.toLowerCase()) continue;
      const combined = `${prefix} ${suffix}`;
      if (combined.length <= 24) candidates.add(combined);
    }
  }
  const pool = [...candidates].filter((name) => name !== exclude);
  return pool[Math.floor(Math.random() * pool.length)] ?? bioNames[0]!;
};

export const pathogens: PathogenDefinition[] = [
  {
    id: 'bacterium',
    name: 'Bacterium',
    descriptor: 'The adaptable generalist',
    classification: 'CELLULAR PROKARYOTE',
    color: '#91efbb',
    intro: 'A resilient single-celled lineage capable of thriving in almost any host environment.',
    signature: 'Bacterial Resilience',
    mechanicSummary: 'Balanced spread and mutation. Unlock Bacterial Resilience to harden against harsh climates and antibiotics.',
    winLabel: 'Human Extinction',
    winDescription: 'Kill at least 99.4% of humanity before the global cure is completed. Infection alone is not enough.',
    unlockRequirement: 'Available from the start',
    baseSpread: 1.0,
    baseSeverity: 0.35,
    baseLethality: 0.0,
    baseStealth: 0.9,
    cureResistance: 1.0,
    mutationChance: 0.008,
    devolveCostPenalty: 0,
    startsDiscovered: false,
    mechanic: 'resistance',
  },
  {
    id: 'virus',
    name: 'Virus',
    descriptor: 'Rapidly mutating strand',
    classification: 'ACELLULAR CAPSID',
    color: '#c4a4ff',
    intro: 'Volatile RNA replication drives rapid, unpredictable symptom mutations that complicate containment.',
    signature: 'Unstable Genome',
    mechanicSummary: 'Mutates symptoms frequently for free. Devolving unwanted mutations costs DNA instead of refunding it.',
    winLabel: 'Human Extinction',
    winDescription: 'Use rapid mutation and lethal symptoms to kill at least 99.4% of humanity before the cure is completed.',
    unlockRequirement: 'Win a game with Bacterium',
    baseSpread: 1.14,
    baseSeverity: 0.5,
    baseLethality: 0.0,
    baseStealth: 0.82,
    cureResistance: 1.15,
    mutationChance: 0.052,
    devolveCostPenalty: 3,
    startsDiscovered: false,
    mechanic: 'mutation',
  },
  {
    id: 'mycelium',
    name: 'Mycelium',
    descriptor: 'Patient spore network',
    classification: 'FUNGAL MYCELIA',
    color: '#7de5d1',
    intro: 'A slow-creeping fungal web that struggles across oceans until triggered to release airborne spore bursts.',
    signature: 'Spore Burst',
    mechanicSummary: 'Slow natural overseas spread. Evolve Spore Burst abilities to instantaneously seed distant islands and continents.',
    winLabel: 'Human Extinction',
    winDescription: 'Spread worldwide, then kill at least 99.4% of humanity before the global cure is completed.',
    unlockRequirement: 'Win a game with Virus',
    baseSpread: 0.78,
    baseSeverity: 0.28,
    baseLethality: 0.0,
    baseStealth: 1.15,
    cureResistance: 1.05,
    mutationChance: 0.006,
    devolveCostPenalty: 0,
    startsDiscovered: false,
    mechanic: 'climate',
  },
  {
    id: 'symbiont',
    name: 'Symbiont',
    descriptor: 'Silent cellular guest',
    classification: 'PARASITIC SYMBIOTE',
    color: '#ffcb82',
    intro: 'An ancient organism that weaves into host metabolism, hiding from immune alarms while sustaining its carriers.',
    signature: 'Host Harmony',
    mechanicSummary: 'Naturally low visibility and gains bonus DNA from infected populations. You must still eliminate humanity to win.',
    winLabel: 'Human Extinction',
    winDescription: 'Turn its stealth and population bonuses into an advantage, then kill at least 99.4% of humanity.',
    unlockRequirement: 'Win a game with Mycelium',
    baseSpread: 0.94,
    baseSeverity: 0.16,
    baseLethality: 0.0,
    baseStealth: 1.45,
    cureResistance: 1.08,
    mutationChance: 0.004,
    devolveCostPenalty: 0,
    startsDiscovered: false,
    mechanic: 'hosts',
  },
  {
    id: 'silent-protein',
    name: 'Silent Protein',
    descriptor: 'Subtle misfolding prion',
    classification: 'PROTEINACEOUS PRION',
    color: '#a3b8ff',
    intro: 'A phantom protein fold that hides inside neural pathways for months before triggering irreversible collapse.',
    signature: 'Latent Collapse',
    mechanicSummary: 'Extremely hard to detect or cure during latency. Trigger Sudden Collapse once seeded globally for devastating lethality.',
    winLabel: 'Human Extinction',
    winDescription: 'Spread during the latent phase, trigger systemic collapse, and kill at least 99.4% of humanity.',
    unlockRequirement: 'Win a game with Symbiont',
    baseSpread: 0.84,
    baseSeverity: 0.12,
    baseLethality: 0.0,
    baseStealth: 1.65,
    cureResistance: 1.3,
    mutationChance: 0.003,
    devolveCostPenalty: 0,
    startsDiscovered: false,
    mechanic: 'latency',
  },
  {
    id: 'nano-swarm',
    name: 'Nano-swarm',
    descriptor: 'Autonomous rogue nanites',
    classification: 'SYNTHETIC CONSTRUCT',
    color: '#68d7ff',
    intro: 'Escaped laboratory nanomachines whose kill-switch signature is already known—forcing an immediate race against time.',
    signature: 'Kill-Switch Race',
    mechanicSummary: 'Discovered on Day 1 with cure research immediately active! Scramble cure code and overload power grids to survive.',
    winLabel: 'Human Extinction',
    winDescription: 'Disrupt the kill-switch and research effort, then kill at least 99.4% of humanity before the cure finishes.',
    unlockRequirement: 'Win a game with Silent Protein',
    baseSpread: 1.12,
    baseSeverity: 0.65,
    baseLethality: 0.0,
    baseStealth: 0.72,
    cureResistance: 1.1,
    mutationChance: 0.01,
    devolveCostPenalty: 0,
    startsDiscovered: true,
    mechanic: 'network',
  },
];

export const pathogenById = (id: string): PathogenDefinition =>
  pathogens.find((item) => item.id === id) ?? pathogens[0]!;
