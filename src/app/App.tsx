import { useEffect, useRef, useState } from 'preact/hooks';
import { Logo } from './Logo';
import { MapCanvas, type MapControls } from './MapCanvas';
import { GoldMedalMark, LockMark, PathogenMark, SettingsMark } from './Glyphs';
import { EvolutionModal } from './EvolutionModal';
import { WorldIntelModal } from './WorldIntelModal';
import { soundscape } from './audio';
import { climateLabel, formatNumber, percent, wealthLabel } from './format';
import {
  CUSTOM_CSS_VAR_KEYS,
  DEFAULT_CUSTOM_APPEARANCE,
  DEFAULT_CUSTOM_COLOR,
  isValidHexColor,
  normalizeHexColor,
  presetThemes,
  resolveTheme,
  type ColorTheme,
  type ResolvedAppearance,
  type ThemeAppearance,
  type ThemeDefinition,
} from './themes';
import { bioNames, pathogens, pathogenById, pickFunnyBioName } from '../data/pathogens';
import { en } from '../data/strings';
import { worldSeeds, type MapCountry } from '../map/world';
import {
  advanceDay,
  buyTrait,
  calculateScore,
  collectBubble,
  countryHealthyCount,
  countryInfectedCount,
  createGame,
  defaultProgression,
  devolveTrait,
  plantPatientZero,
  recordRunOutcome,
} from '../sim/simulation';
import type { Difficulty, GameEvent, GameState, MapBubble, ProgressionRecord } from '../sim/types';

type NewsPopup = GameEvent & { key: string };
const eventKey = (ev: GameEvent): string => `${ev.day}|${ev.title}|${ev.detail}`;

type Settings = {
  muted: boolean;
  music: boolean;
  haptics: boolean;
  colorblind: boolean;
  unlockAll: boolean;
  pauseInEvolution: boolean;
  theme: ColorTheme;
  customColor: string;
  customAppearance: ThemeAppearance;
};
type ModalKind = 'none' | 'evolution' | 'intel' | 'preferences';
type MobileDrawer = 'none' | 'region' | 'overview';

const settingKey = 'pathogenesis.settings.v2';
const saveKey = 'pathogenesis.save.v2';
const progressKey = 'pathogenesis.progress.v1';
const tutorialKey = 'pathogenesis.briefing.seen.v2';

const defaultSettings: Settings = {
  muted: false,
  music: false,
  haptics: true,
  colorblind: false,
  unlockAll: false,
  pauseInEvolution: true,
  theme: 'verdant',
  customColor: DEFAULT_CUSTOM_COLOR,
  customAppearance: DEFAULT_CUSTOM_APPEARANCE,
};

const readSystemAppearance = (): ResolvedAppearance =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';

const readJson = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...(JSON.parse(raw) as Partial<T>) } : fallback;
  } catch {
    return fallback;
  }
};

const readSavedGame = (): GameState | null => {
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey) ?? 'null') as GameState | null;
    return saved && (saved.status === 'running' || saved.status === 'picking') && saved.countries ? saved : null;
  } catch {
    return null;
  }
};

const goalProgress = (state: GameState): number =>
  Math.min(100, (state.totalDeaths / Math.max(1, state.totalPopulation * 0.994)) * 100);

const difficultyDescriptions: Record<Difficulty, string> = {
  casual:
    'Casual Mode — Forgiving: 14 starting DNA, rapid transmission, slow public awareness & relaxed cure research (1.0× score).',
  normal:
    'Normal Mode — Balanced: 14 starting DNA, steady transmission, alert surveillance & active global cure research (1.7× score).',
  brutal:
    'Brutal Mode — Unforgiving: 14 starting DNA, slower transmission, vigilant governments & aggressive cure funding (2.2× score).',
  ultra:
    'Ultra Mode — Near-impossible: 6 starting DNA, scarce DNA, mandatory genomic screening, rapid lockdowns & ruthless cure speed (4.5× score). Beat a strain here for its Gold Medal.',
};

const haptic = (settings: Settings, ms = 16): void => {
  if (settings.haptics && 'vibrate' in navigator) navigator.vibrate?.(ms);
};

export const App = () => {
  const [settings, setSettings] = useState<Settings>(() => {
    const loaded = readJson(settingKey, defaultSettings);
    return {
      ...loaded,
      customColor: normalizeHexColor(loaded.customColor, DEFAULT_CUSTOM_COLOR),
      customAppearance:
        loaded.customAppearance === 'light' || loaded.customAppearance === 'dark' || loaded.customAppearance === 'system'
          ? loaded.customAppearance
          : DEFAULT_CUSTOM_APPEARANCE,
    };
  });
  const [systemAppearance, setSystemAppearance] = useState<ResolvedAppearance>(readSystemAppearance);
  const [progression, setProgression] = useState<ProgressionRecord>(() => {
    const loaded = readJson(progressKey, defaultProgression());
    return {
      ...loaded,
      ultraMedals: Array.isArray(loaded.ultraMedals) ? loaded.ultraMedals : [],
    };
  });
  const [game, setGame] = useState<GameState | null>(null);
  const [resume, setResume] = useState<GameState | null>(() => readSavedGame());
  const [pathogenId, setPathogenId] = useState('bacterium');
  const [customName, setCustomName] = useState(() => bioNames[Math.floor(Math.random() * bioNames.length)]!);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [showTutorial, setShowTutorial] = useState(false);
  const [modal, setModal] = useState<ModalKind>('none');
  const [mobileDrawer, setMobileDrawer] = useState<MobileDrawer>('none');
  const [newlyUnlocked, setNewlyUnlocked] = useState<string | null>(null);
  const [medalNotice, setMedalNotice] = useState<{ earned: boolean; isNew: boolean }>({ earned: false, isNew: false });
  const [newsPopups, setNewsPopups] = useState<NewsPopup[]>([]);

  const mapControlsRef = useRef<MapControls | null>(null);
  const gameRef = useRef<GameState | null>(null);
  gameRef.current = game;
  const handledEndRef = useRef(false);
  const seenEventsRef = useRef<Set<string>>(new Set());

  const pathogen = pathogenById(game?.pathogenId ?? pathogenId);
  const selectedCountry = game ? game.countries[game.selectedCountry] : undefined;
  const globalCoverage = game ? game.totalInfected / Math.max(1, game.totalPopulation) : 0;
  const livingPopulation = game ? Math.max(0, game.totalPopulation - game.totalDeaths) : 0;
  const healthyTotal = game ? Math.max(0, livingPopulation - game.totalInfected) : 0;
  const progress = game ? goalProgress(game) : 0;

  const resolvedCustomAppearance: ResolvedAppearance =
    settings.customAppearance === 'system' ? systemAppearance : settings.customAppearance;
  const themeMeta = resolveTheme(settings.theme, settings.customColor, resolvedCustomAppearance);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: light)');
    if (!media) return;
    const sync = () => setSystemAppearance(media.matches ? 'light' : 'dark');
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    localStorage.setItem(settingKey, JSON.stringify(settings));
    soundscape.configure(settings);
    const rootStyle = document.documentElement.style;
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.dataset.appearance = themeMeta.appearance;
    if (themeMeta.cssVars) {
      for (const [key, value] of Object.entries(themeMeta.cssVars)) {
        rootStyle.setProperty(key, value);
      }
    } else {
      for (const key of CUSTOM_CSS_VAR_KEYS) {
        rootStyle.removeProperty(key);
      }
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeMeta.bgHex);
  }, [settings, themeMeta]);

  useEffect(() => {
    localStorage.setItem(progressKey, JSON.stringify(progression));
  }, [progression]);

  useEffect(() => {
    if (!game || game.status !== 'running' || game.speed === 0) return;
    if (modal === 'evolution' && settings.pauseInEvolution) return;
    const interval = Math.round(1000 / Math.max(1, game.speed));
    const timer = window.setInterval(() => {
      setGame((current) => {
        if (!current) return current;
        const next = advanceDay(current);
        if (!current.discovered && next.discovered) soundscape.alert();
        if (current.status === 'running' && next.status === 'won') soundscape.victory();
        if (current.status === 'running' && next.status === 'lost') soundscape.defeat();
        return next;
      });
    }, interval);
    return () => window.clearInterval(timer);
  }, [game?.speed, game?.status, modal, settings.pauseInEvolution]);

  // Keyboard shortcuts for desktop convenience
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!gameRef.current) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        setModal('none');
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        setGame((cur) => (cur && cur.status === 'running' ? { ...cur, speed: cur.speed === 0 ? 1 : 0 } : cur));
      } else if (e.key === '1' || e.key === '2' || e.key === '3') {
        const s = Number(e.key) as 1 | 2 | 3;
        setGame((cur) => (cur && cur.status === 'running' ? { ...cur, speed: s } : cur));
      } else if (e.key.toLowerCase() === 'e' && gameRef.current.status === 'running') {
        setModal((cur) => (cur === 'evolution' ? 'none' : 'evolution'));
      } else if (e.key.toLowerCase() === 'w' && gameRef.current.status === 'running') {
        setModal((cur) => (cur === 'intel' ? 'none' : 'intel'));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Save active run periodically
  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = gameRef.current;
      if (!current) return;
      if (current.status === 'running' || current.status === 'picking') {
        localStorage.setItem(saveKey, JSON.stringify(current));
        setResume(current);
      } else {
        localStorage.removeItem(saveKey);
        setResume(null);
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, []);

  // Record win/loss progression once per completed run
  useEffect(() => {
    if (!game || (game.status !== 'won' && game.status !== 'lost')) {
      handledEndRef.current = false;
      return;
    }
    if (handledEndRef.current) return;
    handledEndRef.current = true;
    localStorage.removeItem(saveKey);
    setResume(null);

    let nextUnlocked: string | null = null;
    let earnedMedal = false;
    let isNewMedal = false;
    setProgression((prev) => {
      const outcome = recordRunOutcome(prev, game);
      nextUnlocked = outcome.newlyUnlocked;
      earnedMedal = outcome.earnedGoldMedal;
      isNewMedal = outcome.isNewGoldMedal;
      return outcome.progression;
    });
    if (nextUnlocked) setNewlyUnlocked(nextUnlocked);
    setMedalNotice({ earned: earnedMedal, isNew: isNewMedal });
  }, [game?.status]);

  useEffect(() => {
    if (!game) {
      seenEventsRef.current.clear();
      setNewsPopups([]);
      return;
    }
    const fresh: NewsPopup[] = [];
    for (const ev of game.events) {
      const key = eventKey(ev);
      if (!seenEventsRef.current.has(key)) {
        seenEventsRef.current.add(key);
        fresh.push({ ...ev, key });
      }
    }
    if (fresh.length > 0) {
      setNewsPopups((prev) => [...fresh, ...prev].slice(0, 2));
    }
  }, [game?.events]);

  const dismissNewsPopup = (key: string): void =>
    setNewsPopups((prev) => prev.filter((item) => item.key !== key));

  const isUnlocked = (id: string): boolean =>
    settings.unlockAll || progression.unlockedPathogens.includes(id);

  const nextRunSeed = (): number => ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);

  const startNew = (): void => {
    soundscape.unlock();
    setNewlyUnlocked(null);
    setMedalNotice({ earned: false, isNew: false });
    seenEventsRef.current.clear();
    setNewsPopups([]);
    const state = createGame(worldSeeds, pathogenId, difficulty, nextRunSeed(), 'pick', customName);
    const firstBriefing = localStorage.getItem(tutorialKey) !== 'true';
    setGame(state);
    setModal('none');
    setMobileDrawer('none');
    setShowTutorial(firstBriefing);
  };

  const resumeGame = (): void => {
    soundscape.unlock();
    if (!resume) return;
    setNewlyUnlocked(null);
    setMedalNotice({ earned: false, isNew: false });
    seenEventsRef.current = new Set(resume.events.map(eventKey));
    setNewsPopups([]);
    setGame({ ...resume, speed: resume.status === 'picking' ? 0 : 1 });
    setModal('none');
    setMobileDrawer('none');
  };

  const endBriefing = (): void => {
    localStorage.setItem(tutorialKey, 'true');
    setShowTutorial(false);
  };

  const selectCountry = (country: MapCountry): void => {
    setGame((current) => (current ? { ...current, selectedCountry: country.id } : current));
    if (gameRef.current?.status === 'running') {
      setMobileDrawer('region');
    }
  };

  const handlePlantOrigin = (): void => {
    if (!game || game.status !== 'picking' || !game.selectedCountry) return;
    soundscape.evolve();
    haptic(settings, 24);
    setGame((current) => (current ? plantPatientZero(current, current.selectedCountry) : current));
  };

  const randomizeOrigin = (): void => {
    setGame((current) => {
      if (!current || current.status !== 'picking') return current;
      const candidates = worldSeeds.filter((country) => country.id !== current.selectedCountry);
      const pool = candidates.length > 0 ? candidates : worldSeeds;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      return pick ? { ...current, selectedCountry: pick.id } : current;
    });
  };

  const handleCollectBubble = (bubble: MapBubble): void => {
    setGame((current) => (current ? collectBubble(current, bubble.id) : current));
    if (bubble.kind === 'cure') soundscape.curePop();
    else soundscape.pop();
    haptic(settings);
  };

  const handleBuy = (traitId: string): void => {
    soundscape.unlock();
    setGame((current) => {
      if (!current) return current;
      const next = buyTrait(current, traitId);
      if (next !== current) {
        soundscape.evolve();
        haptic(settings);
      }
      return next;
    });
  };

  const handleDevolve = (traitId: string): void => {
    soundscape.unlock();
    setGame((current) => {
      if (!current) return current;
      const next = devolveTrait(current, traitId);
      if (next !== current) {
        soundscape.devolve();
        haptic(settings);
      }
      return next;
    });
  };

  const randomizeName = (): void => {
    setCustomName(pickFunnyBioName(customName));
  };

  const toggleSetting = (key: 'muted' | 'music' | 'haptics' | 'colorblind' | 'unlockAll' | 'pauseInEvolution'): void =>
    setSettings((current) => ({ ...current, [key]: !current[key] }));

  const activeColor = settings.colorblind
    ? themeMeta.appearance === 'light'
      ? '#0284c7'
      : '#75caff'
    : settings.theme !== 'verdant' || pathogen.id === 'bacterium'
      ? themeMeta.accentHex
      : pathogen.color;

  if (!game) {
    const chosenUnlocked = isUnlocked(pathogenId);
    const medalCount = progression.ultraMedals?.length ?? 0;
    return (
      <main class="home-screen">
        <header class="home-top">
          <Logo small />
          <button class="top-action-btn" onClick={() => setModal('preferences')} aria-label="Open preferences">
            <SettingsMark />
            <span>Preferences</span>
          </button>
        </header>

        <div class="home-content">
          <div class="hero-copy">
            <p class="dossier-kicker">Biological Strategy Simulation</p>
            <h1>
              Design a life. <em>Change the world.</em>
            </h1>
            <p class="hero-description">
              Select a pathogen lineage, plant Patient Zero anywhere on Earth, evolve transmissions, symptoms, and
              resistances, and outmaneuver humanity&apos;s global containment and cure response.
            </p>
          </div>

          <section class="culture-select" aria-labelledby="culture-title">
            <div class="select-heading">
              <div>
                <p class="dossier-kicker">Pathogen Registry</p>
                <h2 id="culture-title">Configure your outbreak</h2>
              </div>
              <span class="selection-count">
                {medalCount > 0
                  ? `${progression.gamesWon} wins · ${medalCount}/${pathogens.length} gold`
                  : progression.gamesWon > 0
                    ? `${progression.gamesWon} wins`
                    : `${pathogens.length} strains`}
              </span>
            </div>

            <div class="pathogen-grid">
              {pathogens.map((item, index) => {
                const unlocked = isUnlocked(item.id);
                const best = progression.bestByPathogen[item.id];
                const hasGoldMedal = (progression.ultraMedals ?? []).includes(item.id);
                const itemColor = settings.theme !== 'verdant' || item.id === 'bacterium' ? themeMeta.accentHex : item.color;
                return (
                  <button
                    key={item.id}
                    class={`pathogen-card ${pathogenId === item.id ? 'chosen' : ''} ${!unlocked ? 'locked-strain' : ''} ${hasGoldMedal ? 'gold-conquered' : ''}`}
                    onClick={() => setPathogenId(item.id)}
                    aria-pressed={pathogenId === item.id}
                    style={{ borderColor: pathogenId === item.id ? itemColor : undefined }}
                  >
                    <span class="strain-orb" style={{ color: unlocked ? itemColor : 'var(--faint)' }}>
                      <PathogenMark id={item.id} />
                    </span>
                    <span class="strain-copy">
                      <span class="strain-name">{item.name}</span>
                      <span class="strain-kind">
                        {best ? '★'.repeat(best.stars) + '☆'.repeat(5 - best.stars) : item.signature}
                      </span>
                    </span>
                    {hasGoldMedal ? (
                      <span class="gold-medal-badge" title="Gold Medal — Conquered in Ultra Mode" aria-label="Ultra Gold Medal">
                        <GoldMedalMark />
                      </span>
                    ) : !unlocked ? (
                      <span class="strain-lock-badge" title={`Locked — ${item.unlockRequirement}`} aria-label="Locked">
                        <LockMark />
                      </span>
                    ) : (
                      <span class="strain-index">0{index + 1}</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div class="strain-note">
              <strong class="strain-note-title">
                <span>
                  {pathogen.name} · {pathogen.descriptor}
                </span>
                {(progression.ultraMedals ?? []).includes(pathogen.id) && (
                  <span class="strain-gold-tag">
                    <GoldMedalMark />
                    Ultra Gold Medal
                  </span>
                )}
              </strong>
              <p>{chosenUnlocked ? pathogen.mechanicSummary : `Locked — ${pathogen.unlockRequirement} (or enable Sandbox in Preferences).`}</p>
            </div>

            <div class="name-row">
              <label for="strain-name-input" class="field-label">
                Strain designation
              </label>
              <div class="name-input-wrap">
                <input
                  id="strain-name-input"
                  type="text"
                  maxLength={28}
                  value={customName}
                  onInput={(e) => setCustomName((e.target as HTMLInputElement).value)}
                  placeholder={pathogen.name}
                />
                <button type="button" class="dice-button" onClick={randomizeName} aria-label="Randomize pathogen name">
                  ↻
                </button>
              </div>
            </div>

            <div class="difficulty-row">
              <span class="field-label">Difficulty</span>
              <div class="segmented" role="group" aria-label="Difficulty mode">
                {(['casual', 'normal', 'brutal', 'ultra'] as const).map((level) => (
                  <button
                    key={level}
                    class={`${difficulty === level ? 'active' : ''} ${level === 'ultra' ? 'ultra-choice' : ''}`}
                    onClick={() => setDifficulty(level)}
                    aria-pressed={difficulty === level}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>
            <p class={`difficulty-note tone-${difficulty}`}>
              {difficultyDescriptions[difficulty]}
            </p>

            <button class="primary-button begin-button" disabled={!chosenUnlocked} onClick={startNew}>
              <span>{chosenUnlocked ? en.play : 'Strain Locked'}</span>
              <span class="button-arrow">↗</span>
            </button>

            {resume && (
              <button class="resume-button" onClick={resumeGame}>
                Continue {resume.customName} · Day {resume.day}
              </button>
            )}
          </section>
        </div>

        <dl class="dossier-specs">
          <div>
            <dt>Simulation pace</dt>
            <dd>1× / 2× / 3× real-time</dd>
          </div>
          <div>
            <dt>Origin map</dt>
            <dd>172 nations · custom or random start</dd>
          </div>
          <div>
            <dt>Pathogen index</dt>
            <dd>{pathogens.length} lineages · 4 difficulty tiers</dd>
          </div>
          {progression.gamesWon > 0 && (
            <div>
              <dt>Lab record</dt>
              <dd>
                {progression.gamesWon} {progression.gamesWon === 1 ? 'victory' : 'victories'}
                {medalCount > 0 ? ` · ${medalCount}/${pathogens.length} Ultra gold` : ''}
              </dd>
            </div>
          )}
        </dl>

        <footer class="home-footer">
          <span>Pathogenesis · Biological Strategy</span>
          <span>Local Save · Offline Ready</span>
        </footer>

        {modal === 'preferences' && (
          <PreferencesModal
            settings={settings}
            themeMeta={themeMeta}
            systemAppearance={systemAppearance}
            close={() => setModal('none')}
            toggle={toggleSetting}
            setTheme={(theme) => setSettings((current) => ({ ...current, theme }))}
            setCustomColor={(customColor) => setSettings((current) => ({ ...current, theme: 'custom', customColor }))}
            setCustomAppearance={(customAppearance) =>
              setSettings((current) => ({ ...current, theme: 'custom', customAppearance }))
            }
          />
        )}
      </main>
    );
  }

  const latestEvent = game.events[0];
  const latestTitle = latestEvent?.title ?? 'The culture is taking hold';
  const latestDetail = latestEvent?.detail ?? 'Tap any country to inspect its transit and climate.';

  return (
    <main class="game-shell">
      <header class="game-header">
        <Logo small />
        <div class="game-title-block">
          <span class="run-label">
            {pathogen.name.toUpperCase()}
            {game.difficulty === 'ultra' ? ' · ULTRA MODE' : ''}
          </span>
          <strong>{game.customName}</strong>
        </div>

        <button class="header-ticker" onClick={() => setModal('intel')} title="Open World Intel & News">
          <span class="status-pulse" />
          <span class="ticker-text">
            {game.status === 'picking'
              ? 'SELECT PATIENT ZERO ON THE MAP'
              : `${latestTitle} — ${latestDetail}`}
          </span>
        </button>

        <div class="day-counter">
          <span>DAY</span>
          <strong>{String(game.day).padStart(3, '0')}</strong>
        </div>
        <button class="icon-button header-settings" onClick={() => setModal('preferences')} aria-label="Open preferences">
          <SettingsMark />
        </button>
      </header>

      <div class="game-layout">
        <aside class="left-rail">
          <div class="rail-heading">
            <div>
              <span class="eyebrow">{en.objectives}</span>
              <h2>{pathogen.winLabel}</h2>
            </div>
            <span class="goal-score">
              {Math.round(progress)}
              <small>%</small>
            </span>
          </div>
          <p class="goal-description">{pathogen.winDescription}</p>
          <div class="goal-track">
            <span style={{ width: `${progress}%`, background: activeColor }} />
          </div>

          <div class="metric-grid">
            <Metric label={en.infected} value={formatNumber(game.totalInfected)} detail={percent(globalCoverage * 100)} icon="◉" tone="infected" />
            <Metric label={en.deaths} value={formatNumber(game.totalDeaths)} detail={percent((game.totalDeaths / Math.max(1, game.totalPopulation)) * 100)} icon="✣" tone="deaths" />
            <Metric label={en.infectedCountries} value={`${game.infectedCountries} / ${Object.keys(game.countries).length}`} detail="NATIONS" icon="⌖" tone="countries" />
            <Metric label={en.dna} value={Math.floor(game.dna).toString()} detail="AVAILABLE" icon="✳" tone="dna" />
          </div>

          <div class="research-card">
            <div class="research-title">
              <span>CURE PROGRESS</span>
              <strong>{game.cure.toFixed(1)}%</strong>
            </div>
            <div class="research-track">
              <span style={{ width: `${game.cure}%` }} />
            </div>
            <p>
              {!game.discovered
                ? 'Pathogen undetected by global surveillance.'
                : game.cure < 30
                  ? `Labs sequencing ${game.customName} (${game.cureSpeed.toFixed(2)}%/day).`
                  : 'Urgent international vaccine drive underway.'}
            </p>
          </div>

          <div class="awareness-card">
            <div class="awareness-top">
              <span>INF / SEV / LETH</span>
              <strong>
                {game.infectivity} / {game.severity} / {game.lethality}
              </strong>
            </div>
            <div class="mini-bars">
              <span style={{ width: `${game.infectivity}%`, background: 'var(--mint)' }} />
              <span style={{ width: `${game.severity}%`, background: 'var(--amber)' }} />
              <span style={{ width: `${game.lethality}%`, background: 'var(--danger)' }} />
            </div>
          </div>
        </aside>

        <section class="map-column" aria-label="World map strategy view">
          <div class="map-stage">
            <MapCanvas
              state={game}
              selectedId={game.selectedCountry}
              pathogenColor={activeColor}
              theme={themeMeta}
              onSelect={selectCountry}
              onBubble={handleCollectBubble}
              onReady={(controls) => {
                mapControlsRef.current = controls;
              }}
            />
            <div class="map-vignette" />

            {game.status === 'running' && newsPopups.length > 0 && (
              <div class="news-popup-stack" role="region" aria-label="Breaking world news">
                {newsPopups.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    class={`news-popup tone-${item.tone}`}
                    onClick={() => dismissNewsPopup(item.key)}
                    aria-label={`Dismiss news: ${item.title}. ${item.detail}`}
                  >
                    <div class="news-popup-top">
                      <span class="news-popup-badge">
                        <i class={`event-dot ${item.tone}`} />
                        WORLD NEWS · DAY {item.day}
                      </span>
                      <span class="news-popup-dismiss">CLICK TO DISMISS ×</span>
                    </div>
                    <strong>{item.title}</strong>
                    <p>{item.detail}</p>
                  </button>
                ))}
              </div>
            )}

            <div class="map-zoom-controls" aria-label="Map zoom controls">
              <button onClick={() => mapControlsRef.current?.zoomIn()} aria-label="Zoom in">
                +
              </button>
              <button onClick={() => mapControlsRef.current?.zoomOut()} aria-label="Zoom out">
                −
              </button>
              <button onClick={() => mapControlsRef.current?.resetView()} aria-label="Reset world view">
                ⌖
              </button>
            </div>

            {game.status === 'picking' && selectedCountry && (
              <div class="origin-picker-card" role="region" aria-label="Select Patient Zero">
                <div>
                  <span class="eyebrow">PATIENT ZERO · TAP MAP TO CHANGE</span>
                  <h3>{selectedCountry.name}</h3>
                  <p>
                    {formatNumber(selectedCountry.population)} pop · {climateLabel(selectedCountry)} ·{' '}
                    {wealthLabel(selectedCountry.wealth)} · {selectedCountry.hasAirport ? '✈ Airport' : 'No airport'} ·{' '}
                    {selectedCountry.hasSeaport ? '⚓ Seaport' : 'Landlocked'}
                  </p>
                </div>
                <div class="origin-picker-actions">
                  <button
                    type="button"
                    class="origin-reroll"
                    onClick={randomizeOrigin}
                    aria-label="Pick another random country"
                  >
                    ↻ Random
                  </button>
                  <button class="primary-button origin-confirm" onClick={handlePlantOrigin}>
                    <span>{en.plantPatientZero}</span>
                    <span>↗</span>
                  </button>
                </div>
              </div>
            )}

            {game.bubbles.length > 0 && game.status === 'running' && (
              <div class="signal-hint">
                <span>✦</span> {game.bubbles.length} {game.bubbles.length === 1 ? 'bubble' : 'bubbles'} on map · tap to pop
              </div>
            )}

            <div class="map-legend">
              <span>
                <i class="legend-dot legend-healthy" /> Healthy
              </span>
              <span>
                <i class="legend-dot" style={{ backgroundColor: activeColor }} /> Infected
              </span>
              <span>
                <i class="legend-dot legend-dead" /> Devastated
              </span>
            </div>
          </div>

          <div class="map-status">
            <span class="status-pulse" /> {latestTitle} <span class="status-divider">/</span>
            <span>{latestDetail}</span>
          </div>
        </section>

        <aside class="right-rail">
          <div class="region-card">
            <div class="region-top">
              <span class="eyebrow">SELECTED NATION</span>
              <span class="region-marker">⌖</span>
            </div>
            <h2>{selectedCountry?.name ?? 'Select a nation'}</h2>
            {selectedCountry ? (
              <>
                <p class="region-pop">
                  POPULATION <strong>{formatNumber(selectedCountry.population)}</strong>
                </p>
                <div class="region-split-stats">
                  <span>Healthy: {formatNumber(countryHealthyCount(selectedCountry))}</span>
                  <span style={{ color: activeColor }}>Infected: {formatNumber(countryInfectedCount(selectedCountry))}</span>
                  <span style={{ color: 'var(--danger)' }}>Dead: {formatNumber(selectedCountry.deaths)}</span>
                </div>
                <div class="region-infection">
                  <div class="region-line">
                    <span>Infection</span>
                    <strong>{percent(selectedCountry.infected * 100)}</strong>
                  </div>
                  <div class="tiny-track">
                    <span style={{ width: `${selectedCountry.infected * 100}%`, background: activeColor }} />
                  </div>
                </div>
                <div class="region-infection">
                  <div class="region-line">
                    <span>Awareness</span>
                    <strong>{percent(selectedCountry.awareness)}</strong>
                  </div>
                  <div class="tiny-track awareness">
                    <span style={{ width: `${selectedCountry.awareness}%` }} />
                  </div>
                </div>
                <div class="region-tags">
                  <span>{climateLabel(selectedCountry)}</span>
                  <span>{wealthLabel(selectedCountry.wealth)}</span>
                </div>
                <div class="region-flags">
                  <span class={selectedCountry.bordersClosed ? 'closed-flag' : ''}>
                    {selectedCountry.bordersClosed ? '⌑ Borders closed' : '↗ Borders open'}
                  </span>
                  <span class={selectedCountry.airportsClosed ? 'closed-flag' : ''}>
                    {!selectedCountry.hasAirport ? 'No airport' : selectedCountry.airportsClosed ? '✈ Closed' : '✈ Open'}
                  </span>
                  <span class={selectedCountry.seaportsClosed ? 'closed-flag' : ''}>
                    {!selectedCountry.hasSeaport ? 'Landlocked' : selectedCountry.seaportsClosed ? '⚓ Closed' : '⚓ Open'}
                  </span>
                </div>
              </>
            ) : (
              <p class="region-placeholder">Tap any country to inspect its transit, climate, and outbreak state.</p>
            )}
          </div>

          <div class="news-card">
            <div class="news-title">
              <span>WORLD NEWS</span>
              <span class="news-live">
                <i /> LIVE
              </span>
            </div>
            {game.events.length > 0 ? (
              game.events.slice(0, 4).map((event, idx) => (
                <div class="event-item" key={`${event.day}-${event.title}-${idx}`}>
                  <span class={`event-dot ${event.tone}`} />
                  <div>
                    <p>
                      {event.title}
                      <time>DAY {event.day}</time>
                    </p>
                    <span>{event.detail}</span>
                  </div>
                </div>
              ))
            ) : (
              <div class="empty-notes">
                <span>◌</span>
                <p>No major alerts yet.</p>
              </div>
            )}
          </div>
        </aside>
      </div>

      <footer class="game-dock">
        <div class="dock-left">
          <button
            class="home-link"
            onClick={() => {
              if (game.status === 'running' || game.status === 'picking') setResume(game);
              setGame(null);
            }}
            aria-label="Return to title screen"
          >
            ⌂ <span>LAB</span>
          </button>
          <span class="dock-separator" />
          <button
            class={`play-control ${game.speed === 0 ? 'paused' : ''}`}
            disabled={game.status !== 'running'}
            onClick={() =>
              setGame((current) => (current ? { ...current, speed: current.speed === 0 ? 1 : 0 } : current))
            }
            aria-label={game.speed === 0 ? en.resume : en.pause}
          >
            {game.speed === 0 ? '▶' : 'Ⅱ'}
          </button>
          <div class="speed-group" aria-label="Simulation speed">
            {([1, 2, 3] as const).map((speed) => (
              <button
                key={speed}
                disabled={game.status !== 'running'}
                class={game.speed === speed ? 'selected' : ''}
                onClick={() => setGame((current) => (current ? { ...current, speed } : current))}
                aria-pressed={game.speed === speed}
              >
                {speed}×
              </button>
            ))}
          </div>
        </div>

        <div class="dock-center">
          <button
            class={modal === 'evolution' ? 'active' : ''}
            disabled={game.status === 'picking'}
            onClick={() => setModal('evolution')}
          >
            ✳ <span>Disease</span>
            <i>{Math.floor(game.dna)}</i>
          </button>
          <button
            class={`mobile-only-btn ${mobileDrawer === 'region' ? 'active' : ''}`}
            onClick={() => setMobileDrawer((cur) => (cur === 'region' ? 'none' : 'region'))}
          >
            ⌖ <span>Region</span>
          </button>
        </div>

        <button
          class={`dock-objective ${modal === 'intel' ? 'active' : ''}`}
          onClick={() => setModal('intel')}
          aria-label="Open World & Cure Intel"
        >
          <span class="dock-world-label">
            ◌ WORLD · {game.discovered ? `CURE ${Math.floor(game.cure)}%` : `HEALTHY ${formatNumber(healthyTotal)}`}
          </span>
          <strong>{Math.round(progress)}%</strong>
          <i style={{ width: `${game.discovered ? game.cure : progress}%`, background: game.discovered ? 'var(--amber)' : activeColor }} />
        </button>
      </footer>

      {mobileDrawer === 'region' && selectedCountry && game.status === 'running' && (
        <section class="mobile-sheet" aria-label="Selected country details">
          <div class="sheet-handle" onClick={() => setMobileDrawer('none')} role="button" tabIndex={0} aria-label="Close region panel">
            <span />
          </div>
          <div class="sheet-region">
            <div class="region-top">
              <span class="eyebrow">
                {climateLabel(selectedCountry)} · {wealthLabel(selectedCountry.wealth)}
              </span>
              <button class="text-button" onClick={() => setMobileDrawer('none')}>
                Close
              </button>
            </div>
            <h2>{selectedCountry.name}</h2>
            <p>
              {formatNumber(countryHealthyCount(selectedCountry))} healthy ·{' '}
              {formatNumber(countryInfectedCount(selectedCountry))} infected ·{' '}
              {formatNumber(selectedCountry.deaths)} dead
            </p>
            <div class="region-flags">
              <span>{selectedCountry.bordersClosed ? '⌑ Borders closed' : '↗ Borders open'}</span>
              <span>
                {!selectedCountry.hasAirport ? 'No airport' : selectedCountry.airportsClosed ? '✈ Closed' : '✈ Open'}
              </span>
              <span>
                {!selectedCountry.hasSeaport ? 'Landlocked' : selectedCountry.seaportsClosed ? '⚓ Closed' : '⚓ Open'}
              </span>
            </div>
          </div>
        </section>
      )}

      {modal === 'evolution' && (
        <EvolutionModal
          game={game}
          activeColor={activeColor}
          onBuy={handleBuy}
          onDevolve={handleDevolve}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'intel' && (
        <WorldIntelModal
          game={game}
          activeColor={activeColor}
          onFocusCountry={(id) => {
            setGame((cur) => (cur ? { ...cur, selectedCountry: id } : cur));
            mapControlsRef.current?.focusCountry(id);
          }}
          onClose={() => setModal('none')}
        />
      )}

      {showTutorial && (
        <div class="modal-backdrop">
          <section class="briefing-modal" role="dialog" aria-modal="true" aria-labelledby="briefing-title">
            <div class="briefing-icon">✣</div>
            <span class="eyebrow">OUTBREAK BRIEFING</span>
            <h2 id="briefing-title">{en.tutorialTitle}</h2>
            <p>{en.tutorialBody}</p>
            <div class="briefing-steps">
              <span>
                <i>01</i> Tap a country to plant Patient Zero
              </span>
              <span>
                <i>02</i> Pop Bio/DNA/Cure bubbles & evolve in Disease Lab
              </span>
              <span>
                <i>03</i> Adapt to climates & escalate lethality before the cure finishes
              </span>
            </div>
            <div class="modal-actions">
              <button class="text-button" onClick={endBriefing}>
                {en.tutorialSkip}
              </button>
              <button class="primary-button" onClick={endBriefing}>
                {en.tutorialContinue}
                <span>↗</span>
              </button>
            </div>
          </section>
        </div>
      )}

      {modal === 'preferences' && (
        <PreferencesModal
          settings={settings}
          themeMeta={themeMeta}
          systemAppearance={systemAppearance}
          close={() => setModal('none')}
          toggle={toggleSetting}
          setTheme={(theme) => setSettings((current) => ({ ...current, theme }))}
          setCustomColor={(customColor) => setSettings((current) => ({ ...current, theme: 'custom', customColor }))}
          setCustomAppearance={(customAppearance) =>
            setSettings((current) => ({ ...current, theme: 'custom', customAppearance }))
          }
        />
      )}

      {(game.status === 'won' || game.status === 'lost') && (
        <EndModal
          game={game}
          newlyUnlocked={newlyUnlocked}
          earnedGoldMedal={medalNotice.earned}
          isNewGoldMedal={medalNotice.isNew}
          replay={() => {
            setNewlyUnlocked(null);
            setMedalNotice({ earned: false, isNew: false });
            seenEventsRef.current.clear();
            setNewsPopups([]);
            setGame(createGame(worldSeeds, game.pathogenId, game.difficulty, nextRunSeed(), 'pick', game.customName));
          }}
          close={() => {
            setResume(null);
            setGame(null);
          }}
        />
      )}
    </main>
  );
};

const Metric = ({
  label,
  value,
  detail,
  icon,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  icon: string;
  tone: string;
}) => (
  <div class={`metric-card ${tone}`}>
    <div class="metric-top">
      <span>{label}</span>
      <i>{icon}</i>
    </div>
    <strong>{value}</strong>
    <small>{detail}</small>
  </div>
);

const PreferencesModal = ({
  settings,
  themeMeta,
  systemAppearance,
  close,
  toggle,
  setTheme,
  setCustomColor,
  setCustomAppearance,
}: {
  settings: Settings;
  themeMeta: ThemeDefinition;
  systemAppearance: ResolvedAppearance;
  close: () => void;
  toggle: (key: 'muted' | 'music' | 'haptics' | 'colorblind' | 'unlockAll' | 'pauseInEvolution') => void;
  setTheme: (theme: ColorTheme) => void;
  setCustomColor: (hex: string) => void;
  setCustomAppearance: (appearance: ThemeAppearance) => void;
}) => {
  const normalizedColor = normalizeHexColor(settings.customColor, DEFAULT_CUSTOM_COLOR);
  const [hexDraft, setHexDraft] = useState(normalizedColor);

  useEffect(() => {
    setHexDraft(normalizedColor);
  }, [normalizedColor]);

  const handleHexInput = (raw: string): void => {
    setHexDraft(raw);
    if (isValidHexColor(raw)) {
      setCustomColor(normalizeHexColor(raw, normalizedColor));
    }
  };

  const commitHexInput = (): void => {
    if (isValidHexColor(hexDraft)) {
      const normalized = normalizeHexColor(hexDraft, normalizedColor);
      setHexDraft(normalized);
      setCustomColor(normalized);
    } else {
      setHexDraft(normalizedColor);
    }
  };

  return (
    <div class="modal-backdrop" onClick={(event) => { if (event.currentTarget === event.target) close(); }}>
      <section class="preferences-modal" role="dialog" aria-modal="true" aria-labelledby="preferences-title">
        <div class="modal-top">
          <span class="eyebrow">PREFERENCES</span>
          <button class="icon-button" onClick={close} aria-label="Close preferences">
            ×
          </button>
        </div>
        <h2 id="preferences-title">Preferences</h2>
        <p>Preferences and unlocks are stored locally on this device.</p>
        <div class="theme-picker">
          <div class="theme-picker-heading">
            <strong>Color theme</strong>
            <small>Choose a preset or build your own custom palette</small>
          </div>
          <div class="theme-options" role="group" aria-label="Color theme">
            {presetThemes.map((option) => (
              <button
                key={option.id}
                type="button"
                class={`theme-option ${settings.theme === option.id ? 'selected' : ''}`}
                onClick={() => setTheme(option.id)}
                aria-pressed={settings.theme === option.id}
                aria-label={`${option.label} theme`}
              >
                <i style={{ background: option.swatch }} />
                <span>{option.label}</span>
              </button>
            ))}
            <button
              type="button"
              class={`theme-option ${settings.theme === 'custom' ? 'selected' : ''}`}
              onClick={() => setTheme('custom')}
              aria-pressed={settings.theme === 'custom'}
              aria-label="Custom theme"
            >
              <i class="custom-swatch" style={{ background: normalizedColor }} />
              <span>Custom</span>
            </button>
          </div>

          {settings.theme === 'custom' && (
            <div class="custom-theme-editor">
              <div class="custom-editor-row">
                <div class="custom-editor-copy">
                  <strong>Main color</strong>
                  <small>Accents and map hues adapt automatically</small>
                </div>
                <div class="custom-color-controls">
                  <label class="native-color-wrap" aria-label="Pick custom main color">
                    <input
                      type="color"
                      value={normalizedColor}
                      onInput={(e) => {
                        const value = (e.target as HTMLInputElement).value;
                        setHexDraft(value);
                        setCustomColor(value);
                      }}
                    />
                  </label>
                  <input
                    type="text"
                    class="hex-input"
                    value={hexDraft}
                    maxLength={7}
                    spellcheck={false}
                    aria-label="Custom main color hex code"
                    onInput={(e) => handleHexInput((e.target as HTMLInputElement).value)}
                    onBlur={commitHexInput}
                  />
                </div>
              </div>

              <div class="custom-editor-row">
                <div class="custom-editor-copy">
                  <strong>Surface mode</strong>
                  <small>
                    {settings.customAppearance === 'system'
                      ? `Following system (${systemAppearance})`
                      : `${settings.customAppearance === 'light' ? 'Light' : 'Dark'} laboratory surfaces`}
                  </small>
                </div>
                <div class="segmented custom-mode-segmented" role="group" aria-label="Custom theme surface mode">
                  {(['dark', 'light', 'system'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      class={settings.customAppearance === mode ? 'active' : ''}
                      onClick={() => setCustomAppearance(mode)}
                      aria-pressed={settings.customAppearance === mode}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div class="custom-preview-strip" aria-label="Automatically generated palette preview">
                <span class="custom-preview-item">
                  <i style={{ background: themeMeta.preview.primary }} />
                  Primary
                </span>
                <span class="custom-preview-item">
                  <i style={{ background: themeMeta.preview.companion }} />
                  Companion
                </span>
                <span class="custom-preview-item">
                  <i style={{ background: themeMeta.preview.dna }} />
                  DNA
                </span>
                <span class="custom-preview-item">
                  <i style={{ background: themeMeta.preview.surface }} />
                  Surface
                </span>
              </div>
            </div>
          )}
        </div>
        <SettingRow label="Sound effects" detail="Procedural outbreak and UI audio" active={!settings.muted} toggle={() => toggle('muted')} />
        <SettingRow label="Ambient tone" detail="Low laboratory background drone" active={settings.music} toggle={() => toggle('music')} />
        <SettingRow label="Colorblind palette" detail="High-contrast cyan infection overlay" active={settings.colorblind} toggle={() => toggle('colorblind')} />
        <SettingRow label="Haptic feedback" detail="Subtle vibration when popping bubbles" active={settings.haptics} toggle={() => toggle('haptics')} />
        <SettingRow label="Pause simulation in Disease Lab" detail="Stop outbreak and cure progress while the upgrades menu is open" active={settings.pauseInEvolution} toggle={() => toggle('pauseInEvolution')} />
        <SettingRow label="Sandbox mode (Unlock all)" detail="Access all 6 pathogen strains immediately" active={settings.unlockAll} toggle={() => toggle('unlockAll')} />
        <button class="primary-button settings-done" onClick={close}>
          Done <span>↗</span>
        </button>
      </section>
    </div>
  );
};

const SettingRow = ({
  label,
  detail,
  active,
  toggle,
}: {
  label: string;
  detail: string;
  active: boolean;
  toggle: () => void;
}) => (
  <div class="setting-row">
    <div>
      <strong>{label}</strong>
      <small>{detail}</small>
    </div>
    <button class={`toggle ${active ? 'on' : ''}`} onClick={toggle} role="switch" aria-checked={active} aria-label={label}>
      <i />
    </button>
  </div>
);

const EndModal = ({
  game,
  newlyUnlocked,
  earnedGoldMedal,
  isNewGoldMedal,
  replay,
  close,
}: {
  game: GameState;
  newlyUnlocked: string | null;
  earnedGoldMedal: boolean;
  isNewGoldMedal: boolean;
  replay: () => void;
  close: () => void;
}) => {
  const won = game.status === 'won';
  const { score, stars } = calculateScore(game);
  const percentage = Math.min(100, (game.totalInfected / Math.max(1, game.totalPopulation)) * 100);
  const strainName = pathogenById(game.pathogenId).name;
  return (
    <div class="modal-backdrop">
      <section class={`end-modal ${won ? 'victory' : 'defeat'}`} role="dialog" aria-modal="true" aria-labelledby="end-title">
        <div class="end-emblem">{won ? '✣' : '⌑'}</div>
        <span class="eyebrow">
          {game.customName.toUpperCase()} · DAY {game.day} · {game.difficulty.toUpperCase()}
        </span>
        <h2 id="end-title">{won ? en.victory : en.defeat}</h2>
        <p>
          {won
            ? pathogenById(game.pathogenId).winLabel
            : game.cure >= 100
              ? 'Humanity completed and deployed the cure before collapse.'
              : 'Your pathogen ran out of viable hosts.'}
        </p>

        {won && (
          <div class="end-rating" aria-label={`Rated ${stars} out of 5 stars, score ${score}`}>
            <div class="stars">{'★'.repeat(stars) + '☆'.repeat(5 - stars)}</div>
            <span>SCORE {score.toLocaleString('en-US')}</span>
          </div>
        )}

        {won && earnedGoldMedal && (
          <div class="gold-medal-banner" role="status">
            <GoldMedalMark />
            <div>
              <strong>{isNewGoldMedal ? `Gold Medal Earned: ${strainName}` : `Ultra Gold Medal: ${strainName}`}</strong>
              <span>Conquered {strainName} on Ultra Mode</span>
            </div>
          </div>
        )}

        {newlyUnlocked && (
          <div class="unlock-banner">
            <strong>New strain unlocked: {pathogenById(newlyUnlocked).name}</strong>
          </div>
        )}

        <div class="score-grid">
          <div>
            <strong>{formatNumber(game.totalDeaths)}</strong>
            <span>TOTAL DEATHS</span>
          </div>
          <div>
            <strong>{game.cure.toFixed(1)}%</strong>
            <span>CURE PROGRESS</span>
          </div>
          <div>
            <strong>{game.infectedCountries}</strong>
            <span>NATIONS INFECTED</span>
          </div>
          <div>
            <strong>{percent(percentage)}</strong>
            <span>FINAL INFECTION</span>
          </div>
        </div>

        <div class="end-actions">
          <button class="resume-button" onClick={replay}>
            Play {pathogenById(game.pathogenId).name} again
          </button>
          <button class="primary-button" onClick={close}>
            Return to Lab <span>↗</span>
          </button>
        </div>
      </section>
    </div>
  );
};
