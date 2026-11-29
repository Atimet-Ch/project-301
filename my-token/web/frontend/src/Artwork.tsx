import type { ReactNode } from 'react';
/**
 * Artwork components for the application..
 */
export type Role = 'dwarf' | 'lantern' | 'cartwright' | 'blacksmith';

export const roles: { id: Role; label: string; english: string }[] = [
  { id: 'dwarf', label: 'นักขุดคนแคระ', english: 'Dwarf Miner' },
  { id: 'lantern', label: 'ผู้ถือตะเกียง', english: 'Lantern Bearer' },
  { id: 'cartwright', label: 'นายช่างรถเข็น', english: 'Cartwright' },
  { id: 'blacksmith', label: 'ช่างตีเหล็กกิลด์', english: 'Guild Blacksmith' }
];

export function Crest() {
  return <svg viewBox="0 0 36 36" className="h-10 w-10 shrink-0" aria-hidden="true">
    <path d="M18 3 30 7.5v10C30 25 25 31 18 33 11 31 6 25 6 17.5v-10Z" fill="#3a2314" stroke="#1e1108" strokeWidth="2"/>
    <path d="M11 24 25 10M25 24 11 10" stroke="#e4be76" strokeWidth="2.2"/>
    <path d="M20 8.5Q25 9 27 15M16 8.5Q11 9 9 15" stroke="#d6d3d1" strokeWidth="2.4" fill="none"/>
    <rect x="15.5" y="14" width="5" height="7" rx="1" fill="#f59e0b" stroke="#1e1108"/>
  </svg>;
}

export function Portrait({ role, className = 'h-12 w-12' }: { role: Role; className?: string }) {
  let headwear: ReactNode;
  if (role === 'dwarf') headwear = <><path d="M14 29C15 16 22 10 32 10s17 6 18 19Z" fill="#71635a" stroke="#20150f" strokeWidth="2"/><rect x="27" y="13" width="10" height="9" rx="2" fill="#e1a23f"/><path d="M19 36q13 6 26 0-1 18-13 21-12-3-13-21" fill="#8b4e29" stroke="#3b2418" strokeWidth="2"/></>;
  else if (role === 'lantern') headwear = <><path d="M13 55q2-42 19-42t19 42Z" fill="#435a3b" stroke="#26351f" strokeWidth="2"/><circle cx="32" cy="33" r="11" fill="#e4b98c"/><circle cx="46" cy="45" r="6" fill="#e8a940" stroke="#65421b"/></>;
  else if (role === 'cartwright') headwear = <><ellipse cx="32" cy="24" rx="21" ry="5" fill="#6d462e" stroke="#25170f"/><path d="M20 23q1-12 12-12t12 12Z" fill="#865737" stroke="#25170f"/><circle cx="27" cy="21" r="3" fill="#c2afa0"/><circle cx="37" cy="21" r="3" fill="#c2afa0"/></>;
  else headwear = <><path d="M19 26Q19 12 32 12t13 14Z" fill="#8b3022" stroke="#421912" strokeWidth="2"/><path d="M17 56 21 43h22l4 13Z" fill="#5b4130"/></>;
  return <svg viewBox="0 0 64 64" className={`${className} octagonal-locket bg-timber-dark`} aria-hidden="true">
    <rect x="21" y="25" width="22" height="20" rx="6" fill="#e2b389"/>
    {headwear}
    <circle cx="28" cy="32" r="1.7" fill="#2b1d12"/><circle cx="36" cy="32" r="1.7" fill="#2b1d12"/>
  </svg>;
}

export function Scene() {
  return <div className="fixed inset-0 pointer-events-none overflow-hidden mine-scene" aria-hidden="true">
    <img src="/images/mine-town-bg.jpg" alt="" className="mine-scene-image"/>
  </div>;
}
