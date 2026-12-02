export const Logo = ({ small = false }: { small?: boolean }) => (
  <div class={`brand-lockup ${small ? 'brand-small' : ''}`} aria-label="Pathogenesis">
    <svg class="brand-mark" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id="cell-core">
          <stop style={{ stopColor: 'var(--mint-bright)' }} />
          <stop offset=".42" style={{ stopColor: 'var(--mint-mid)' }} />
          <stop offset="1" style={{ stopColor: 'var(--mint-deep)' }} />
        </radialGradient>
        <filter id="cell-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3.5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      <g fill="none" stroke="var(--mint)" stroke-linecap="round" filter="url(#cell-glow)">
        <path d="M32 6v9M32 49v9M6 32h9M49 32h9M14 14l6 6M44 44l6 6M50 14l-6 6M20 44l-6 6" stroke-width="2.5"/>
        <circle cx="32" cy="32" r="19" stroke-width="1.3" opacity=".8"/>
      </g>
      <circle cx="32" cy="32" r="13.5" fill="url(#cell-core)"/>
      <circle cx="27" cy="28" r="3" fill="var(--mint-bright)" opacity=".85"/>
      <circle cx="38" cy="36" r="2" fill="var(--bg)" opacity=".8"/>
    </svg>
    <span class="brand-name">Pathogenesis</span>
  </div>
);
