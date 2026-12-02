import { useMemo, useState } from 'preact/hooks';
import { BranchMark, PathogenMark } from './Glyphs';
import { formatTraitEffects } from './format';
import { pathogenById } from '../data/pathogens';
import { traitById, traitsForBranch } from '../data/traits';
import { canBuyTrait, canDevolveTrait, traitEffect } from '../sim/simulation';
import type { Branch, GameState, TraitDefinition } from '../sim/types';

type LabTab = 'overview' | Branch;

interface Props {
  game: GameState;
  activeColor: string;
  onBuy: (traitId: string) => void;
  onDevolve: (traitId: string) => void;
  onClose: () => void;
}

export const EvolutionModal = ({ game, activeColor, onBuy, onDevolve, onClose }: Props) => {
  const [tab, setTab] = useState<LabTab>('transmission');
  const [selectedId, setSelectedId] = useState<string>('air-1');

  const pathogen = pathogenById(game.pathogenId);
  const branchTraits = useMemo(
    () => (tab === 'overview' ? [] : traitsForBranch(tab, game.pathogenId)),
    [tab, game.pathogenId],
  );

  const selectedTrait: TraitDefinition | undefined = useMemo(() => {
    if (tab === 'overview') return undefined;
    const match = branchTraits.find((t) => t.id === selectedId);
    return match ?? branchTraits[0];
  }, [tab, branchTraits, selectedId]);

  const switchTab = (next: LabTab): void => {
    setTab(next);
    if (next !== 'overview') {
      const first = traitsForBranch(next, game.pathogenId)[0];
      if (first) setSelectedId(first.id);
    }
  };

  const ownedSelected = selectedTrait ? game.traits.includes(selectedTrait.id) : false;
  const buyable = selectedTrait ? canBuyTrait(game, selectedTrait.id) : false;
  const devolvable = selectedTrait ? canDevolveTrait(game, selectedTrait.id) : false;
  const devolveDelta =
    selectedTrait && pathogen.devolveCostPenalty > 0
      ? -pathogen.devolveCostPenalty
      : selectedTrait
        ? Math.max(2, Math.floor(selectedTrait.cost * 0.5))
        : 0;

  return (
    <div class="modal-backdrop lab-backdrop" onClick={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section class="lab-modal" role="dialog" aria-modal="true" aria-label="Disease evolution laboratory">
        <header class="lab-header">
          <div class="lab-title-group">
            <span class="strain-orb" style={{ color: activeColor }}>
              <PathogenMark id={game.pathogenId} />
            </span>
            <div>
              <span class="eyebrow">DISEASE LAB · {pathogen.classification}</span>
              <h2>{game.customName}</h2>
            </div>
          </div>
          <div class="lab-header-right">
            <div class="dna-balance" aria-label={`${Math.floor(game.dna)} DNA points available`}>
              <span>✳</span>
              <strong>{Math.floor(game.dna)}</strong>
              <small>DNA</small>
            </div>
            <button class="icon-button" onClick={onClose} aria-label="Close disease lab">
              ×
            </button>
          </div>
        </header>

        <nav class="lab-tabs" role="tablist" aria-label="Evolution branches">
          <button role="tab" aria-selected={tab === 'overview'} class={tab === 'overview' ? 'active' : ''} onClick={() => switchTab('overview')}>
            Overview
          </button>
          {(['transmission', 'symptoms', 'abilities'] as const).map((branch) => (
            <button
              key={branch}
              role="tab"
              aria-selected={tab === branch}
              class={tab === branch ? 'active' : ''}
              onClick={() => switchTab(branch)}
            >
              <BranchMark branch={branch} />
              <span>{branch}</span>
            </button>
          ))}
        </nav>

        <div class="lab-body">
          {tab === 'overview' ? (
            <div class="lab-overview">
              <div class="lab-card">
                <span class="eyebrow">STRAIN SIGNATURE · {pathogen.signature}</span>
                <p class="lab-summary">{pathogen.mechanicSummary}</p>
                <div class="lab-goal-box">
                  <strong>{pathogen.winLabel}</strong>
                  <span>{pathogen.winDescription}</span>
                </div>
              </div>

              <div class="lab-card">
                <span class="eyebrow">ENVIRONMENTAL & MEDICAL ADAPTATIONS</span>
                <div class="resist-grid">
                  <ResistPill label="Cold Resist" value={traitEffect(game, 'coldResist')} />
                  <ResistPill label="Heat Resist" value={traitEffect(game, 'heatResist')} />
                  <ResistPill label="Drug Shield" value={traitEffect(game, 'drugResist')} />
                  <ResistPill label="Cure Delay" value={traitEffect(game, 'cureSlow')} />
                </div>
              </div>

              <div class="lab-card">
                <span class="eyebrow">EVOLVED TRAITS ({game.traits.length})</span>
                {game.traits.length === 0 ? (
                  <p class="lab-empty">No mutations evolved yet. Open Transmission, Symptoms, or Abilities to adapt.</p>
                ) : (
                  <div class="evolved-chips">
                    {game.traits.map((id) => {
                      const def = traitById(id);
                      if (!def) return null;
                      const isMut = game.mutatedTraits.includes(id);
                      return (
                        <button
                          key={id}
                          class={`evolved-chip ${isMut ? 'mutated' : ''}`}
                          onClick={() => {
                            setTab(def.branch);
                            setSelectedId(def.id);
                          }}
                        >
                          {def.name}
                          {isMut && <small>MUT</small>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div class="web-workspace">
              <div class="node-web" aria-label={`${tab} evolution tree`}>
                <svg class="web-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  {branchTraits.flatMap((trait) =>
                    (trait.prerequisites ?? []).map((prereqId) => {
                      const parent = branchTraits.find((p) => p.id === prereqId);
                      if (!parent) return null;
                      const bothOwned = game.traits.includes(trait.id) && game.traits.includes(parent.id);
                      const unlocked = game.traits.includes(parent.id);
                      return (
                        <line
                          key={`${parent.id}-${trait.id}`}
                          x1={parent.pos[0]}
                          y1={parent.pos[1]}
                          x2={trait.pos[0]}
                          y2={trait.pos[1]}
                          stroke={bothOwned ? activeColor : unlocked ? 'var(--mint-mid)' : 'var(--line-bright)'}
                          strokeWidth={bothOwned ? '1.3' : '0.85'}
                          strokeDasharray={unlocked ? undefined : '2 2'}
                          opacity={bothOwned ? 0.95 : unlocked ? 0.75 : 0.45}
                        />
                      );
                    }),
                  )}
                </svg>

                {branchTraits.map((trait) => {
                  const owned = game.traits.includes(trait.id);
                  const prereqsMet =
                    !trait.prerequisites?.length ||
                    (trait.requireAll
                      ? trait.prerequisites.every((p) => game.traits.includes(p))
                      : trait.prerequisites.some((p) => game.traits.includes(p)));
                  const affordable = !owned && prereqsMet && game.dna >= trait.cost;
                  const mutated = game.mutatedTraits.includes(trait.id);
                  const selected = selectedTrait?.id === trait.id;

                  return (
                    <button
                      key={trait.id}
                      class={`web-node ${owned ? 'owned' : prereqsMet ? (affordable ? 'affordable' : 'available') : 'locked'} ${selected ? 'selected' : ''} ${trait.pathogenOnly ? 'unique' : ''}`}
                      style={{
                        left: `${trait.pos[0]}%`,
                        top: `${trait.pos[1]}%`,
                        borderColor: selected || owned ? activeColor : undefined,
                      }}
                      onClick={() => setSelectedId(trait.id)}
                      aria-label={`${trait.name}, ${owned ? 'Evolved' : prereqsMet ? `${trait.cost} DNA` : 'Locked'}`}
                    >
                      <span class="web-node-badge">
                        {owned ? '✓' : trait.activeAction ? '⚡' : prereqsMet ? trait.cost : '🔒'}
                      </span>
                      <span class="web-node-label">{trait.name}</span>
                      {mutated && <i class="mut-tag">MUT</i>}
                    </button>
                  );
                })}
              </div>

              {selectedTrait && (
                <aside class="trait-inspector" aria-live="polite">
                  <div class="inspector-top">
                    <div>
                      <span class="eyebrow">
                        {selectedTrait.pathogenOnly ? 'STRAIN ABILITY' : selectedTrait.branch.toUpperCase()}
                        {selectedTrait.activeAction ? ' · ACTIVE TRIGGER' : ''}
                      </span>
                      <h3>{selectedTrait.name}</h3>
                    </div>
                    <span class="inspector-cost">
                      {ownedSelected ? 'EVOLVED' : `${selectedTrait.cost} DNA`}
                    </span>
                  </div>
                  <p class="inspector-desc">{selectedTrait.description}</p>
                  <div class="inspector-effects">
                    {formatTraitEffects(selectedTrait.effects).map((eff) => (
                      <span key={eff}>{eff}</span>
                    ))}
                  </div>
                  {selectedTrait.prerequisites && selectedTrait.prerequisites.length > 0 && !ownedSelected && (
                    <p class="inspector-prereq">
                      Requires {selectedTrait.requireAll ? 'all of: ' : ''}
                      {selectedTrait.prerequisites.map((id) => traitById(id)?.name ?? id).join(selectedTrait.requireAll ? ' + ' : ' or ')}
                    </p>
                  )}
                  <div class="inspector-actions">
                    {!ownedSelected ? (
                      <button
                        class="primary-button inspector-btn"
                        disabled={!buyable}
                        onClick={() => onBuy(selectedTrait.id)}
                      >
                        <span>
                          {buyable
                            ? `Evolve (${selectedTrait.cost} DNA)`
                            : game.dna < selectedTrait.cost
                              ? `Need ${Math.ceil(selectedTrait.cost - game.dna)} more DNA`
                              : 'Prerequisites locked'}
                        </span>
                        <span>↗</span>
                      </button>
                    ) : (
                      <button
                        class="devolve-button"
                        disabled={!devolvable}
                        onClick={() => onDevolve(selectedTrait.id)}
                      >
                        {selectedTrait.activeAction
                          ? 'Active ability cannot be devolved'
                          : !devolvable
                            ? pathogen.devolveCostPenalty > 0 && game.dna < pathogen.devolveCostPenalty
                              ? `Need ${pathogen.devolveCostPenalty} DNA to purge`
                              : 'Required by downstream trait'
                            : devolveDelta >= 0
                              ? `Devolve (+${devolveDelta} DNA)`
                              : `Purge Mutation (${devolveDelta} DNA)`}
                      </button>
                    )}
                  </div>
                </aside>
              )}
            </div>
          )}
        </div>

        <footer class="lab-stats-bar">
          <StatMeter label="Infectivity" value={game.infectivity} tone="inf" />
          <StatMeter label="Severity" value={game.severity} tone="sev" />
          <StatMeter label="Lethality" value={game.lethality} tone="let" />
        </footer>
      </section>
    </div>
  );
};

const StatMeter = ({ label, value, tone }: { label: string; value: number; tone: 'inf' | 'sev' | 'let' }) => (
  <div class={`stat-meter tone-${tone}`}>
    <div>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
    <div class="meter-track">
      <span style={{ width: `${Math.min(100, value)}%` }} />
    </div>
  </div>
);

const ResistPill = ({ label, value }: { label: string; value: number }) => (
  <div class="resist-pill">
    <span>{label}</span>
    <strong>+{Math.round(value * 100)}%</strong>
  </div>
);
