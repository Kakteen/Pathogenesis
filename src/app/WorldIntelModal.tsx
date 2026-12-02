import { useMemo, useState } from 'preact/hooks';
import { climateLabel, formatNumber, percent } from './format';
import { countryHealthyCount, countryInfectedCount } from '../sim/simulation';
import type { CountryState, GameState } from '../sim/types';

type IntelTab = 'summary' | 'cure' | 'countries';
type CountryFilter = 'all' | 'infected' | 'healthy' | 'closed';

interface Props {
  game: GameState;
  activeColor: string;
  onFocusCountry: (countryId: string) => void;
  onClose: () => void;
}

export const WorldIntelModal = ({ game, activeColor, onFocusCountry, onClose }: Props) => {
  const [tab, setTab] = useState<IntelTab>('summary');
  const [filter, setFilter] = useState<CountryFilter>('all');

  const countries = useMemo(() => Object.values(game.countries), [game.countries]);
  const living = Math.max(0, game.totalPopulation - game.totalDeaths);
  const healthyTotal = Math.max(0, living - game.totalInfected);

  const healthyPct = (healthyTotal / Math.max(1, game.totalPopulation)) * 100;
  const infectedPct = (game.totalInfected / Math.max(1, game.totalPopulation)) * 100;
  const deadPct = (game.totalDeaths / Math.max(1, game.totalPopulation)) * 100;

  const closedBordersCount = countries.filter((c) => c.bordersClosed).length;
  const closedAirportsCount = countries.filter((c) => c.airportsClosed).length;
  const closedSeaportsCount = countries.filter((c) => c.seaportsClosed).length;

  const topContributors = useMemo(
    () =>
      countries
        .filter((c) => c.cureContribution > 0)
        .sort((a, b) => b.cureContribution - a.cureContribution)
        .slice(0, 6),
    [countries],
  );

  const filteredCountries = useMemo(() => {
    return countries
      .filter((c) => {
        if (filter === 'infected') return c.infected > 0.0001;
        if (filter === 'healthy') return c.infected <= 0.0001 && c.deaths < c.population;
        if (filter === 'closed') return c.bordersClosed || c.airportsClosed || c.seaportsClosed;
        return true;
      })
      .sort((a, b) => b.infected - a.infected || b.population - a.population);
  }, [countries, filter]);

  const daysToCure =
    game.cureSpeed > 0.02 && game.cure < 100
      ? Math.ceil((100 - game.cure) / game.cureSpeed)
      : null;

  return (
    <div class="modal-backdrop lab-backdrop" onClick={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section class="intel-modal" role="dialog" aria-modal="true" aria-label="World intelligence and cure tracking">
        <header class="lab-header">
          <div>
            <span class="eyebrow">GLOBAL TELEMETRY · DAY {game.day}</span>
            <h2>World & Cure Intel</h2>
          </div>
          <button class="icon-button" onClick={onClose} aria-label="Close world intel">
            ×
          </button>
        </header>

        <nav class="lab-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'summary'} class={tab === 'summary' ? 'active' : ''} onClick={() => setTab('summary')}>
            World Summary
          </button>
          <button role="tab" aria-selected={tab === 'cure'} class={tab === 'cure' ? 'active' : ''} onClick={() => setTab('cure')}>
            Cure ({Math.floor(game.cure)}%)
          </button>
          <button role="tab" aria-selected={tab === 'countries'} class={tab === 'countries' ? 'active' : ''} onClick={() => setTab('countries')}>
            Nations ({countries.length})
          </button>
        </nav>

        <div class="intel-body">
          {tab === 'summary' && (
            <div class="intel-stack">
              <div class="lab-card">
                <span class="eyebrow">GLOBAL POPULATION STATUS</span>
                <div class="population-stack-bar" role="img" aria-label={`Healthy ${percent(healthyPct)}, Infected ${percent(infectedPct)}, Dead ${percent(deadPct)}`}>
                  <span style={{ width: `${healthyPct}%`, background: 'var(--healthy)' }} />
                  <span style={{ width: `${infectedPct}%`, background: activeColor }} />
                  <span style={{ width: `${deadPct}%`, background: 'var(--dead-fill)' }} />
                </div>
                <div class="pop-legend">
                  <div>
                    <i style={{ background: 'var(--healthy)' }} />
                    <span>Healthy</span>
                    <strong>{formatNumber(healthyTotal)} ({percent(healthyPct)})</strong>
                  </div>
                  <div>
                    <i style={{ background: activeColor }} />
                    <span>Infected</span>
                    <strong>{formatNumber(game.totalInfected)} ({percent(infectedPct)})</strong>
                  </div>
                  <div>
                    <i style={{ background: 'var(--dead-fill)' }} />
                    <span>Deceased</span>
                    <strong>{formatNumber(game.totalDeaths)} ({percent(deadPct)})</strong>
                  </div>
                </div>
              </div>

              <div class="intel-metrics-row">
                <div class="lab-card">
                  <span class="eyebrow">BORDERS CLOSED</span>
                  <strong class="big-stat">{closedBordersCount}</strong>
                </div>
                <div class="lab-card">
                  <span class="eyebrow">AIRPORTS SHUT</span>
                  <strong class="big-stat">{closedAirportsCount}</strong>
                </div>
                <div class="lab-card">
                  <span class="eyebrow">PORTS SHUT</span>
                  <strong class="big-stat">{closedSeaportsCount}</strong>
                </div>
              </div>

              <div class="lab-card">
                <span class="eyebrow">GLOBAL NEWS ARCHIVE</span>
                <div class="news-archive">
                  {game.events.length === 0 ? (
                    <p class="lab-empty">No international bulletins recorded yet.</p>
                  ) : (
                    game.events.map((ev, idx) => (
                      <div key={`${ev.day}-${ev.title}-${idx}`} class="archive-row">
                        <span class={`event-dot ${ev.tone}`} />
                        <div>
                          <p>
                            <strong>{ev.title}</strong>
                            <time>DAY {ev.day}</time>
                          </p>
                          <small>{ev.detail}</small>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'cure' && (
            <div class="intel-stack">
              <div class="lab-card">
                <div class="research-title">
                  <span>GLOBAL CURE COMPLETION</span>
                  <strong>{game.cure.toFixed(1)}%</strong>
                </div>
                <div class="research-track cure-big">
                  <span style={{ width: `${game.cure}%` }} />
                </div>
                <p class="cure-detail">
                  {!game.discovered
                    ? `${game.customName} has not been discovered yet. Keep severity low to delay research.`
                    : daysToCure
                      ? `Estimated ${daysToCure} days until deployment at current pace (${game.cureSpeed.toFixed(2)}%/day).`
                      : 'Global research coordination is minimal.'}
                </p>
              </div>

              <div class="lab-card">
                <span class="eyebrow">TOP RESEARCH HUBS</span>
                {topContributors.length === 0 ? (
                  <p class="lab-empty">No nations are actively funding cure research right now.</p>
                ) : (
                  <div class="country-list">
                    {topContributors.map((country) => (
                      <CountryRow
                        key={country.id}
                        country={country}
                        activeColor={activeColor}
                        onPick={() => {
                          onFocusCountry(country.id);
                          onClose();
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'countries' && (
            <div class="intel-stack">
              <div class="filter-pills">
                {(['all', 'infected', 'healthy', 'closed'] as const).map((mode) => (
                  <button
                    key={mode}
                    class={filter === mode ? 'active' : ''}
                    onClick={() => setFilter(mode)}
                  >
                    {mode}
                  </button>
                ))}
              </div>
              <div class="country-list">
                {filteredCountries.slice(0, 60).map((country) => (
                  <CountryRow
                    key={country.id}
                    country={country}
                    activeColor={activeColor}
                    onPick={() => {
                      onFocusCountry(country.id);
                      onClose();
                    }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

const CountryRow = ({
  country,
  activeColor,
  onPick,
}: {
  country: CountryState;
  activeColor: string;
  onPick: () => void;
}) => {
  const inf = countryInfectedCount(country);
  const healthy = countryHealthyCount(country);
  return (
    <button class="country-row-btn" onClick={onPick}>
      <div class="country-row-main">
        <strong>{country.name}</strong>
        <small>
          {climateLabel(country)} · {country.hasAirport ? '✈' : ''} {country.hasSeaport ? '⚓' : ''}
          {country.collapsed ? ' · COLLAPSED' : country.bordersClosed ? ' · LOCKDOWN' : ''}
        </small>
      </div>
      <div class="country-row-nums">
        <span style={{ color: inf > 0 ? activeColor : 'var(--muted)' }}>
          {inf > 0 ? `${formatNumber(inf)} inf` : `${formatNumber(healthy)} ok`}
        </span>
        {country.deaths > 0 && <small>{formatNumber(country.deaths)} dead</small>}
      </div>
    </button>
  );
};
