import { useState, type FormEvent } from "react";
import { mutation, useResource, type AuthRequest, type User } from "./api";
import { nameOf } from "./catalog";
import { GameField, useGame } from "./game-context";
import { gameLabel } from "./game-picker";
import { Icon } from "./icons";
import { dexNumber } from "./pokedex";
import { Avatar, firstName, type Theme } from "./shell";
import { homeRender } from "./sprites";
import { lang, locale, setLang, tr } from "./i18n";

type Props = { request: AuthRequest; user: User; onUser: (user: User) => void };
type CatalogCard = { id: number; identifier: string; pokemon: { id: number }[] };

function useSave(request: AuthRequest, onUser: (user: User) => void) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  async function save(changes: Partial<User>, success = tr("Salvo.", "Saved.")) {
    setBusy(true); setMessage(undefined);
    try { onUser(await request<User>("/auth/me", mutation("PATCH", changes))); setMessage({ ok: true, text: success }); }
    catch (failure) { setMessage({ ok: false, text: (failure as Error).message }); }
    finally { setBusy(false); }
  }
  return { busy, message, save };
}
function Note({ message }: { message?: { ok: boolean; text: string } }) {
  if (!message) return null;
  return <p className={message.ok ? "ac-ok" : "mt-alert"} role={message.ok ? "status" : "alert"}>{message.text}</p>;
}

/* ---------- perfil ---------- */
export function ProfilePage({ request, user, onUser }: Props) {
  const stats = useResource<{ teams: number; members: number }>("/auth/me/stats", request);
  const [name, setName] = useState(user.name ?? "");
  const [picking, setPicking] = useState(false);
  const { busy, message, save } = useSave(request, onUser);
  const since = user.createdAt ? new Date(user.createdAt).toLocaleDateString(locale, { month: "long", year: "numeric" }) : "";

  return <main id="main" className="page ac-page">
    <header className="page-head"><div><h1 className="t-display">{tr("Perfil", "Profile")}</h1>
      <p className="t-muted">{tr("Como você aparece no PokéNav.", "How you appear on PokéNav.")}</p></div>
      <a className="btn btn-ghost" href="/configuracoes">{tr("Configurações", "Settings")}</a></header>
    <section className="card ac-hero">
      <button type="button" className="ac-avatar" onClick={() => setPicking(true)} aria-label={tr("Trocar avatar", "Change avatar")}>
        {user.avatar ? <img src={homeRender(user.avatar)} alt="" width="160" height="160" /> : <Avatar user={user} large />}
        <span className="ac-avatar-edit">{tr("Trocar", "Change")}</span>
      </button>
      <div className="ac-hero-text">
        <span className="t-label t-muted">{tr("Treinador", "Trainer")}</span>
        <h2 className="t-h1">{user.name || firstName(user)}</h2>
        <p className="t-muted">{user.email}{since && tr(` · desde ${since}`, ` · since ${since}`)}</p>
        <div className="mp-stats ac-stats">
          <span><small className="t-label t-muted">{tr("Times", "Teams")}</small><strong className="t-mono">{stats.data?.teams ?? "…"}</strong></span>
          <span><small className="t-label t-muted">{tr("Pokémon nos times", "Pokémon in teams")}</small><strong className="t-mono">{stats.data?.members ?? "…"}</strong></span>
          <span><small className="t-label t-muted">{tr("Jogo padrão", "Default game")}</small><strong>{user.game ? gameLabel(user.game) : "—"}</strong></span>
        </div>
      </div>
    </section>
    <form className="card panel-pad ac-form" onSubmit={(event: FormEvent) => { event.preventDefault(); void save({ name: name.trim() || null }, tr("Nome salvo.", "Name saved.")); }}>
      <h2 className="t-h3">{tr("Nome de treinador", "Trainer name")}</h2>
      <label className="mt-field"><span className="t-label t-muted">{tr("Nome", "Name")}</span>
        <input value={name} maxLength={40} placeholder={firstName(user)} onChange={(event) => setName(event.target.value)} />
        <small className="t-muted">{tr("Aparece no cabeçalho e no menu da conta. Até 40 caracteres.", "Shown in the header and the account menu. Up to 40 characters.")}</small></label>
      <Note message={message} />
      <div className="ac-actions">
        {user.avatar && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void save({ avatar: null }, tr("Avatar removido.", "Avatar removed."))}>{tr("Usar iniciais", "Use initials")}</button>}
        <button className="btn btn-primary" disabled={busy || (name.trim() || null) === (user.name ?? null)}>{busy ? tr("Salvando…", "Saving…") : tr("Salvar nome", "Save name")}</button>
      </div>
    </form>
    <section className="card panel-pad"><h2 className="t-h3">{tr("Atalhos", "Shortcuts")}</h2>
      <div className="mp-links">
        <a className="mp-link ac-link" href="/teambuilder"><span className="t-label t-muted">{tr("Times", "Teams")}</span><strong>{tr("Abrir o Builder", "Open the Builder")}</strong><Icon name="chevronRight" /></a>
        <a className="mp-link ac-link" href="/configuracoes"><span className="t-label t-muted">{tr("Conta", "Account")}</span><strong>{tr("Senha, tema, idioma e aparelhos", "Password, theme, language and devices")}</strong><Icon name="chevronRight" /></a>
      </div>
    </section>
    {picking && <AvatarPicker current={user.avatar ?? null} onClose={() => setPicking(false)}
      onChoose={(id) => { setPicking(false); void save({ avatar: id }, tr("Avatar salvo.", "Avatar saved.")); }} />}
  </main>;
}

function AvatarPicker({ current, onChoose, onClose }: { current: number | null; onChoose: (id: number) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const page = useResource<{ entries: CatalogCard[] }>(`/catalog/pokemon?${new URLSearchParams({ q: query.trim() })}&offset=0`);
  return <>
    <button type="button" className="scrim modal-scrim" aria-label={tr("Fechar", "Close")} onClick={onClose} />
    <div className="modal card mt-modal" role="dialog" aria-modal="true" aria-label={tr("Escolha seu avatar", "Choose your avatar")}>
      <div className="modal-head"><div><h2 className="t-h2">{tr("Escolha seu avatar", "Choose your avatar")}</h2>
        <p className="t-muted">{tr("Qualquer Pokémon pode ser o seu parceiro.", "Any Pokémon can be your partner.")}</p></div>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{tr("Fechar", "Close")}</button></div>
      <div className="mt-modal-body">
        <label className="search-field"><Icon name="search" />
          <input type="search" autoFocus value={query} placeholder={tr("Buscar Pokémon…", "Search Pokémon…")} aria-label={tr("Buscar Pokémon", "Search Pokémon")} onChange={(event) => setQuery(event.target.value)} /></label>
        <div className="mt-dex-grid">
          {page.data?.entries.map((entry) => {
            const id = entry.pokemon[0]?.id ?? entry.id;
            return <button key={entry.id} type="button" className="mt-dex-card" aria-pressed={id === current} onClick={() => onChoose(id)}>
              <span className="sprite-disc sm"><img src={homeRender(id)} alt="" width="64" height="64" loading="lazy" /></span>
              <span className="t-mono t-muted dex-no">{dexNumber(entry.id)}</span><strong>{nameOf(entry.identifier)}</strong>
            </button>;
          })}
        </div>
        {!page.data && <p role="status" className="t-muted small">{tr("Carregando…", "Loading…")}</p>}
      </div>
    </div>
  </>;
}

/* ---------- configurações ---------- */
export function SettingsPage({ request, user, onUser, theme, onTheme }: Props & { theme: Theme; onTheme: (theme: Theme) => void }) {
  const { games, setGame } = useGame();
  const prefs = useSave(request, onUser);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [password, setPassword] = useState<{ ok: boolean; text: string }>();
  const [devices, setDevices] = useState<{ ok: boolean; text: string }>();
  const [busy, setBusy] = useState(false);

  async function changePassword(event: FormEvent) {
    event.preventDefault();
    if (next !== confirm) { setPassword({ ok: false, text: tr("A confirmação não bate com a nova senha.", "The confirmation does not match the new password.") }); return; }
    setBusy(true); setPassword(undefined);
    try {
      await request("/auth/password", mutation("POST", { current, next }));
      setCurrent(""); setNext(""); setConfirm("");
      setPassword({ ok: true, text: tr("Senha trocada. Os outros aparelhos foram desconectados.", "Password changed. Your other devices were signed out.") });
    } catch (failure) { setPassword({ ok: false, text: (failure as Error).message }); }
    finally { setBusy(false); }
  }
  async function logoutOthers() {
    setBusy(true); setDevices(undefined);
    try {
      const { revoked } = await request<{ revoked: number }>("/auth/logout-others", mutation("POST"));
      setDevices({ ok: true, text: revoked ? tr(`${revoked} sess${revoked === 1 ? "ão encerrada" : "ões encerradas"}.`, `${revoked} session${revoked === 1 ? "" : "s"} ended.`) : tr("Nenhum outro aparelho conectado.", "No other devices signed in.") });
    } catch (failure) { setDevices({ ok: false, text: (failure as Error).message }); }
    finally { setBusy(false); }
  }

  return <main id="main" className="page ac-page">
    <header className="page-head"><div><h1 className="t-display">{tr("Configurações", "Settings")}</h1>
      <p className="t-muted">{tr("Preferências e segurança da conta", "Preferences and security for")} {user.email}.</p></div>
      <a className="btn btn-ghost" href="/perfil">{tr("Perfil", "Profile")}</a></header>

    <section className="card panel-pad">
      <h2 className="t-h3">{tr("Aparência", "Appearance")}</h2>
      <div className="ac-row"><div><strong>{tr("Tema", "Theme")}</strong><p className="t-muted small">{tr("Fica salvo na conta e vale em todos os aparelhos.", "Saved to your account and applied on every device.")}</p></div>
        <div className="segmented" role="group" aria-label={tr("Tema", "Theme")}>
          {(["light", "dark"] as const).map((value) => <button key={value} type="button" aria-pressed={theme === value}
            onClick={() => onTheme(value)}>{value === "light" ? tr("Claro", "Light") : tr("Escuro", "Dark")}</button>)}
        </div></div>
      <div className="ac-row"><div><strong>{tr("Idioma", "Language")}</strong><p className="t-muted small">{tr("Fica salvo neste aparelho. A página recarrega ao trocar.", "Saved on this device. The page reloads when you switch.")}</p></div>
        <div className="segmented" role="group" aria-label={tr("Idioma", "Language")}>
          {(["pt", "en"] as const).map((value) => <button key={value} type="button" aria-pressed={lang === value}
            lang={value === "pt" ? "pt-BR" : "en"} onClick={() => setLang(value)}>{value === "pt" ? "Português" : "English"}</button>)}
        </div></div>
    </section>

    <section className="card panel-pad">
      <h2 className="t-h3">{tr("Jogo padrão", "Default game")}</h2>
      <p className="t-muted small">{tr("A Pokédex, a ficha, o Compêndio e o Mapa abrem neste jogo.", "The Pokédex, Pokémon pages, Compendium and Map open in this game.")}</p>
      <GameField label={tr("Jogo", "Game")} games={games} value={user.game ?? localStorage.getItem("pokenav-game") ?? "emerald"}
        onChange={(game) => { setGame(game); void prefs.save({ game }, tr(`Jogo padrão: Pokémon ${gameLabel(game)}.`, `Default game: Pokémon ${gameLabel(game)}.`)); }} />
      <Note message={prefs.message} />
    </section>

    <form className="card panel-pad ac-form" onSubmit={(event) => void changePassword(event)}>
      <h2 className="t-h3">{tr("Trocar senha", "Change password")}</h2>
      <input type="email" autoComplete="username" value={user.email} readOnly hidden />
      <label className="mt-field"><span className="t-label t-muted">{tr("Senha atual", "Current password")}</span>
        <input type="password" autoComplete="current-password" required value={current} onChange={(event) => setCurrent(event.target.value)} /></label>
      <label className="mt-field"><span className="t-label t-muted">{tr("Nova senha", "New password")}</span>
        <input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={next} onChange={(event) => setNext(event.target.value)} />
        <small className="t-muted">{tr("Pelo menos 12 caracteres.", "At least 12 characters.")}</small></label>
      <label className="mt-field"><span className="t-label t-muted">{tr("Confirmar nova senha", "Confirm new password")}</span>
        <input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={confirm} onChange={(event) => setConfirm(event.target.value)} /></label>
      <Note message={password} />
      <div className="ac-actions"><button className="btn btn-primary" disabled={busy}>{tr("Trocar senha", "Change password")}</button></div>
    </form>

    <section className="card panel-pad">
      <h2 className="t-h3">{tr("Aparelhos", "Devices")}</h2>
      <div className="ac-row"><div><strong>{tr("Sair dos outros aparelhos", "Sign out of other devices")}</strong>
        <p className="t-muted small">{tr("Encerra todas as sessões abertas, menos esta.", "Ends every open session except this one.")}</p></div>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void logoutOthers()}>{tr("Sair dos outros", "Sign out others")}</button></div>
      <Note message={devices} />
    </section>
  </main>;
}
