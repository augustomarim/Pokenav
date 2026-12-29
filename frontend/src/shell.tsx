import { useEffect, useRef, useState, type ReactNode } from "react";
import type { User } from "./api";
import { Icon, Logo, type IconName } from "./icons";
import { partyIcon } from "./sprites";
import { lang, setLang, tr } from "./i18n";

export type Section = "home" | "dex" | "compendium" | "map" | "builder" | "other";

const sections: { id: Section; href: string; label: string; icon: IconName }[] = [
  { id: "home", href: "/", label: tr("Início", "Home"), icon: "home" },
  { id: "dex", href: "/pokedex", label: "Pokédex", icon: "pokedex" },
  { id: "compendium", href: "/compendio", label: tr("Compêndio", "Compendium"), icon: "compendio" },
  { id: "map", href: "/mapa/red", label: tr("Mapa", "Map"), icon: "mapa" },
  { id: "builder", href: "/teambuilder", label: "Builder", icon: "montador" },
];

export type Theme = "light" | "dark";

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem("pokenav-theme");
    if (saved === "light" || saved === "dark") return saved;
    return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("pokenav-theme", theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#161E2A" : "#FFFFFF");
  }, [theme]);
  return [theme, setTheme] as const;
}

const initials = (user: User) => {
  const words = (user.name ?? user.email.split("@")[0]).replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/);
  return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
};
/** The chosen Pokémon, or the initials. */
export function Avatar({ user, large }: { user: User; large?: boolean }) {
  return <span className={`avatar${large ? " avatar-lg" : ""}${user.avatar ? " avatar-mon" : ""}`}>
    {user.avatar ? <img src={partyIcon(user.avatar)} alt="" width="40" height="30" /> : initials(user)}</span>;
}
export const firstName = (user: User) => user.name?.split(" ")[0] ?? user.email.split("@")[0];

function AccountMenu({ user, theme, onTheme, onLogout, onClose }: {
  user: User; theme: Theme; onTheme: (theme: Theme) => void; onLogout: () => void; onClose: () => void;
}) {
  const dark = theme === "dark";
  return <div className="account-menu" role="menu" aria-label={tr("Conta", "Account")}>
    <div className="menu-user"><Avatar user={user} large />
      <div><strong>{user.name ?? firstName(user)}</strong><small>{user.email}</small></div></div>
    <a className="menu-item" role="menuitem" href="/perfil" onClick={onClose}><Icon name="user" />{tr("Perfil", "Profile")}</a>
    <a className="menu-item" role="menuitem" href="/configuracoes" onClick={onClose}><Icon name="settings" />{tr("Configurações", "Settings")}</a>
    <div className="menu-divider" />
    <div className="menu-item" onClick={() => onTheme(dark ? "light" : "dark")}>
      <Icon name="moon" /><span className="grow" id="dark-label">{tr("Modo escuro", "Dark mode")}</span>
      <button type="button" role="switch" className="switch" aria-checked={dark} aria-labelledby="dark-label"
        onClick={(event) => { event.stopPropagation(); onTheme(dark ? "light" : "dark"); }} />
    </div>
    <div className="menu-divider" />
    <button type="button" className="menu-item danger" role="menuitem" onClick={() => { onClose(); onLogout(); }}>
      <Icon name="logout" />{tr("Sair", "Sign out")}</button>
  </div>;
}

/** PT / EN switch; the choice is kept in this browser and reloads the page in the new language. */
export function LanguageSwitch() {
  return <div className="segmented lang-switch" role="group" aria-label={tr("Idioma", "Language")}>
    <button type="button" aria-pressed={lang === "pt"} lang="pt-BR" title="Português" onClick={() => setLang("pt")}>PT</button>
    <button type="button" aria-pressed={lang === "en"} lang="en" title="English" onClick={() => setLang("en")}>EN</button>
  </div>;
}

export function Shell({ active, user, theme, onTheme, onLogout, children }: {
  active: Section; user?: User; theme: Theme; onTheme: (theme: Theme) => void; onLogout: () => void; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent | MouseEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !accountRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", close);
    document.addEventListener("mousedown", close);
    return () => { document.removeEventListener("keydown", close); document.removeEventListener("mousedown", close); };
  }, [open]);
  const menu = user && <AccountMenu user={user} theme={theme} onTheme={onTheme} onLogout={onLogout} onClose={() => setOpen(false)} />;

  return <>
    <header className="app-header"><div className="app-bar">
      <a className="brand-link" href="/" aria-label={tr("PokéNav · Início", "PokéNav · Home")}><Logo />PokéNav</a>
      <nav className="main-nav desktop-only" aria-label={tr("Principal", "Main")}>
        {sections.map((item) => <a key={item.id} className="nav-link" href={item.href}
          aria-current={active === item.id ? "page" : undefined}>{item.label}</a>)}
      </nav>
      <form className="search-field desktop-only" action="/pokedex" role="search">
        <Icon name="search" />
        <input type="search" name="q" aria-label={tr("Buscar", "Search")} placeholder={tr("Buscar Pokémon, golpe ou local…", "Search Pokémon, move or place…")} />
      </form>
      <a className="icon-btn mobile-only" href="/pokedex?busca=1" aria-label={tr("Buscar", "Search")}><Icon name="search" /></a>
      <LanguageSwitch />
      <div className="account" ref={accountRef}>
        {user ? <>
          <button type="button" className="account-btn desktop-only" aria-haspopup="menu" aria-expanded={open}
            onClick={() => setOpen((value) => !value)}>
            <Avatar user={user} /><span className="account-name">{firstName(user)}</span><Icon name="chevronDown" className="icon" />
          </button>
          <button type="button" className="avatar-btn mobile-only" aria-haspopup="menu" aria-expanded={open}
            aria-label={tr("Abrir menu da conta", "Open account menu")} onClick={() => setOpen((value) => !value)}>
            <Avatar user={user} />
          </button>
          {open && <>
            <div className="account-popover desktop-only">{menu}</div>
            <div className="mobile-only">
              <button type="button" className="scrim" aria-label={tr("Fechar menu", "Close menu")} onClick={() => setOpen(false)} />
              <div className="sheet card"><span className="sheet-handle" aria-hidden="true" />{menu}</div>
            </div>
          </>}
        </> : <>
          <button type="button" className="icon-btn" aria-label={theme === "dark" ? tr("Usar tema claro", "Use light theme") : tr("Usar tema escuro", "Use dark theme")}
            aria-pressed={theme === "dark"} onClick={() => onTheme(theme === "dark" ? "light" : "dark")}><Icon name={theme === "dark" ? "sun" : "moon"} /></button>
          <a className="btn btn-secondary" href="/login">{tr("Entrar", "Sign in")}</a>
        </>}
      </div>
    </div></header>
    {open && <div className="scrim page-scrim desktop-only" aria-hidden="true" />}
    <div className="app-main">{children}</div>
    <nav className="tabbar" aria-label={tr("Principal", "Main")}>
      {sections.map((item) => <a key={item.id} className="tab" href={item.href} aria-current={active === item.id ? "page" : undefined}>
        <span className="tab-pill"><Icon name={item.icon} /></span>{item.label}</a>)}
    </nav>
  </>;
}
