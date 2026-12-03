import type { Branch } from '../sim/types';

type PathogenId = 'bacterium' | 'virus' | 'mycelium' | 'symbiont' | 'silent-protein' | 'nano-swarm';

export const PathogenMark = ({ id }: { id: string }) => {
  const kind = id as PathogenId;
  return (
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {kind === 'bacterium' && <g><path d="M15 12h18a12 12 0 0 1 0 24H15a12 12 0 0 1 0-24Z" /><path d="M19 17v14m7-14v14m7-12v10" opacity=".8" /><circle cx="13" cy="21" r="1" fill="currentColor" /><circle cx="35" cy="29" r="1" fill="currentColor" /></g>}
      {kind === 'virus' && <g><circle cx="24" cy="24" r="9" /><circle cx="24" cy="24" r="4" opacity=".7" />{Array.from({ length: 8 }, (_, index) => <g key={index} transform={`rotate(${index * 45} 24 24)`}><path d="M24 15V7m-3 3 3-3 3 3" /></g>)}</g>}
      {kind === 'mycelium' && <g><path d="M24 40V26m0 1-10-9m10 11 11-11M24 32l-9 5m9-1 10 5M14 18l-3-7m3 7 7-2m14 1 2-8m-2 8-7-2" /><circle cx="11" cy="10" r="2" /><circle cx="21" cy="15" r="2" /><circle cx="37" cy="7" r="2" /><circle cx="30" cy="16" r="2" /></g>}
      {kind === 'symbiont' && <g><circle cx="19" cy="24" r="11" /><circle cx="29" cy="24" r="11" /><circle cx="17" cy="22" r="2" fill="currentColor" /><circle cx="31" cy="26" r="2" fill="currentColor" /><path d="M22 18c2 2 2 10 4 12" opacity=".7" /></g>}
      {kind === 'silent-protein' && <g><path d="M9 29c7-21 13 10 20-10s10 13 10-2" /><path d="M9 35c8-13 12 9 20-8s9 8 10-4" opacity=".52" /><circle cx="9" cy="29" r="2" fill="currentColor" /><circle cx="39" cy="17" r="2" fill="currentColor" /></g>}
      {kind === 'nano-swarm' && <g><path d="m15 12 8-4 8 4v9l-8 4-8-4v-9Zm-8 16 8-4 8 4v9l-8 4-8-4v-9Zm18 0 8-4 8 4v9l-8 4-8-4v-9Z" /><circle cx="23" cy="16" r="2" /><circle cx="15" cy="32" r="2" /><circle cx="33" cy="32" r="2" /></g>}
    </svg>
  );
};

export const BranchMark = ({ branch }: { branch: Branch }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {branch === 'transmission' && <g><circle cx="5" cy="12" r="2.5" /><circle cx="19" cy="6" r="2.5" /><circle cx="19" cy="18" r="2.5" /><path d="m7.4 11 9.2-4m-9.2 6 9.2 4" /></g>}
    {branch === 'symptoms' && <g><path d="M12 3v5m0 8v5M3 12h5m8 0h5M5.6 5.6l3.5 3.5m5.8 5.8 3.5 3.5m0-12.8-3.5 3.5m-5.8 5.8-3.5 3.5" /><circle cx="12" cy="12" r="3" /></g>}
    {branch === 'abilities' && <g><path d="m12 2.8 8 4.6v9.2l-8 4.6-8-4.6V7.4l8-4.6Z" /><path d="M8.5 12h7m-3.5-3.5v7" /></g>}
  </svg>
);

export const SettingsMark = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true" focusable="false">
    <path d="M4 7h16M4 17h16" /><circle cx="9" cy="7" r="2" fill="var(--panel)" /><circle cx="15" cy="17" r="2" fill="var(--panel)" />
  </svg>
);

export const GoldMedalMark = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
    <path d="M8 2.5h3.2l.8 4.4H9L8 2.5Zm8 0h-3.2l-.8 4.4H15l1-4.4Z" fill="#e05252" />
    <circle cx="12" cy="14" r="6.8" fill="#f7c948" stroke="#ffe794" strokeWidth="1.2" />
    <circle cx="12" cy="14" r="4.8" fill="#e2a81d" />
    <path d="m12 10.6 1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3 1-2Z" fill="#fff3c4" />
  </svg>
);

export const LockMark = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);
