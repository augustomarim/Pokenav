import type { ReactNode } from "react";

const paths: Record<string, ReactNode> = {
  home: <path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  pokedex: <path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" />,
  compendio: <path d="M4 4v16M8 4v16M12 4l6 16M16 4v0" />,
  mapa: <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15" />,
  montador: <><circle cx="9" cy="8" r="4" /><path d="M2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3" /></>,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  chevronRight: <path d="m9 6 6 6-6 6" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
  moon: <path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  logout: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
  sparkle: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M12 8.5l1.2 2.3 2.3 1.2-2.3 1.2-1.2 2.3-1.2-2.3L8.5 12l2.3-1.2zM5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" />,
  sound: <><path d="M11 5 6 9H2v6h4l5 4z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /></>,
};

export type IconName = keyof typeof paths;

export function Icon({ name, className = "icon" }: { name: IconName; className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

/** The Hoenn PokéNav: the item sprite's proportions and line weights, drawn as rounded vectors (same as public/pokenav.svg). */
export function Logo({ size = 32 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 22 24" aria-hidden="true">
    <path d="M7 4.7H15C16.8 4.7 17.6 5.8 18.4 7.6L19.3 10.2C19.8 11.8 19.8 14.4 19.2 16C18.2 18.8 15.8 21.4 13.4 22.4C12 23 10 23 8.6 22.4C6.2 21.4 3.8 18.8 2.8 16C2.2 14.4 2.2 11.8 2.7 10.2L3.6 7.6C4.4 5.8 5.2 4.7 7 4.7Z" fill="#F8C070" stroke="#8A4A1C" strokeWidth="1.1" strokeLinejoin="round" />
    <path d="M3.9 11.2l0.9-2.6c0.5-1.2 1-1.9 1.8-2.3" fill="none" stroke="#FFE2AA" strokeWidth="1" strokeLinecap="round" />
    <rect x="8.5" y="1.4" width="5" height="5.6" rx="1.4" fill="#B0A8A8" stroke="#8A4A1C" strokeWidth="1.1" />
    <rect x="9.5" y="2.4" width="1.3" height="2.2" rx="0.65" fill="#DAD5D5" />
    <path d="M3.6 12.2h1.2M3.4 14.6h1.2M17.2 12.2h1.2M17.4 14.6h1.2" stroke="#8A4A1C" strokeWidth="0.9" strokeLinecap="round" />
    <ellipse cx="11" cy="13.1" rx="5.4" ry="5.9" fill="#F8C070" stroke="#8A4A1C" strokeWidth="1.1" />
    <circle cx="6" cy="18.4" r="1.45" fill="#F07860" stroke="#8A4A1C" strokeWidth="0.9" />
    <circle cx="16" cy="18.4" r="1.45" fill="#F07860" stroke="#8A4A1C" strokeWidth="0.9" />
    <circle cx="11" cy="13" r="3.4" fill="#F07860" stroke="#8A4A1C" strokeWidth="1" />
    <circle cx="11" cy="13" r="1.55" fill="#6060F0" stroke="#8A4A1C" strokeWidth="0.8" />
    <circle cx="10.5" cy="12.5" r="0.45" fill="#fff" />
  </svg>;
}
