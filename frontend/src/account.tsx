import { useState, type FormEvent } from "react";
import { mutation, useResource, type AuthRequest, type User } from "./api";
import { nameOf } from "./catalog";
import { GameField, useGame } from "./game-context";
import { gameLabel } from "./game-picker";
import { Icon } from "./icons";
import { dexNumber } from "./pokedex";
import { Avatar, firstName, type Theme } from "./shell";
import { homeRender } from "./sprites";

type Props = { request: AuthRequest; user: User; onUser: (user: User) => void };
type CatalogCard = { id: number; identifier: string; pokemon: { id: number }[] };

function useSave(request: AuthRequest, onUser: (user: User) => void) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  async function save(changes: Partial<User>, success = "Salvo.") {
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
  const since = user.createdAt ? new Date(user.createdAt).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }) : "";

  return <main id="main" className="page ac-page">
    <header className="page-head"><div><h1 className="t-display">Perfil</h1>
      <p className="t-muted">Como você aparece no PokéNav.</p></div>
      <a className="btn btn-ghost" href="/configuracoes">Configurações</a></header>
    <section className="card ac-hero">
      <button type="button" className="ac-avatar" onClick={() => setPicking(true)} aria-label="Trocar avatar">
        {user.avatar ? <img src={homeRender(user.avatar)} alt="" width="160" height="160" /> : <Avatar user={user} large />}
        <span className="ac-avatar-edit">Trocar</span>
      </button>
      <div className="ac-hero-text">
        <span className="t-label t-muted">Treinador</span>
        <h2 className="t-h1">{user.name || firstName(user)}</h2>
        <p className="t-muted">{user.email}{since && ` · desde ${since}`}</p>
        <div className="mp-stats ac-stats">
          <span><small className="t-label t-muted">Times</small><strong className="t-mono">{stats.data?.teams ?? "…"}</strong></span>
          <span><small className="t-label t-muted">Pokémon nos times</small><strong className="t-mono">{stats.data?.members ?? "…"}</strong></span>
          <span><small className="t-label t-muted">Jogo padrão</small><strong>{user.game ? gameLabel(user.game) : "—"}</strong></span>
        </div>
      </div>
    </section>
    <form className="card panel-pad ac-form" onSubmit={(event: FormEvent) => { event.preventDefault(); void save({ name: name.trim() || null }, "Nome salvo."); }}>
      <h2 className="t-h3">Nome de treinador</h2>
      <label className="mt-field"><span className="t-label t-muted">Nome</span>
        <input value={name} maxLength={40} placeholder={firstName(user)} onChange={(event) => setName(event.target.value)} />
        <small className="t-muted">Aparece no cabeçalho e no menu da conta. Até 40 caracteres.</small></label>
      <Note message={message} />
      <div className="ac-actions">
        {user.avatar && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void save({ avatar: null }, "Avatar removido.")}>Usar iniciais</button>}
        <button className="btn btn-primary" disabled={busy || (name.trim() || null) === (user.name ?? null)}>{busy ? "Salvando…" : "Salvar nome"}</button>
      </div>
    </form>
    <section className="card panel-pad"><h2 className="t-h3">Atalhos</h2>
      <div className="mp-links">
        <a className="mp-link ac-link" href="/teambuilder"><span className="t-label t-muted">Times</span><strong>Abrir o Montador</strong><Icon name="chevronRight" /></a>
        <a className="mp-link ac-link" href="/configuracoes"><span className="t-label t-muted">Conta</span><strong>Senha, tema e aparelhos</strong><Icon name="chevronRight" /></a>
      </div>
    </section>
    {picking && <AvatarPicker current={user.avatar ?? null} onClose={() => setPicking(false)}
      onChoose={(id) => { setPicking(false); void save({ avatar: id }, "Avatar salvo."); }} />}
  </main>;
}

function AvatarPicker({ current, onChoose, onClose }: { current: number | null; onChoose: (id: number) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const page = useResource<{ entries: CatalogCard[] }>(`/catalog/pokemon?${new URLSearchParams({ q: query.trim() })}&offset=0`);
  return <>
    <button type="button" className="scrim modal-scrim" aria-label="Fechar" onClick={onClose} />
    <div className="modal card mt-modal" role="dialog" aria-modal="true" aria-label="Escolha seu avatar">
      <div className="modal-head"><div><h2 className="t-h2">Escolha seu avatar</h2>
        <p className="t-muted">Qualquer Pokémon pode ser o seu parceiro.</p></div>
        <button type="button" className="btn btn-ghost" onClick={onClose}>Fechar</button></div>
      <div className="mt-modal-body">
        <label className="search-field"><Icon name="search" />
          <input type="search" autoFocus value={query} placeholder="Buscar Pokémon…" aria-label="Buscar Pokémon" onChange={(event) => setQuery(event.target.value)} /></label>
        <div className="mt-dex-grid">
          {page.data?.entries.map((entry) => {
            const id = entry.pokemon[0]?.id ?? entry.id;
            return <button key={entry.id} type="button" className="mt-dex-card" aria-pressed={id === current} onClick={() => onChoose(id)}>
              <span className="sprite-disc sm"><img src={homeRender(id)} alt="" width="64" height="64" loading="lazy" /></span>
              <span className="t-mono t-muted dex-no">{dexNumber(entry.id)}</span><strong>{nameOf(entry.identifier)}</strong>
            </button>;
          })}
        </div>
        {!page.data && <p role="status" className="t-muted small">Carregando…</p>}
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
    if (next !== confirm) { setPassword({ ok: false, text: "A confirmação não bate com a nova senha." }); return; }
    setBusy(true); setPassword(undefined);
    try {
      await request("/auth/password", mutation("POST", { current, next }));
      setCurrent(""); setNext(""); setConfirm("");
      setPassword({ ok: true, text: "Senha trocada. Os outros aparelhos foram desconectados." });
    } catch (failure) { setPassword({ ok: false, text: (failure as Error).message }); }
    finally { setBusy(false); }
  }
  async function logoutOthers() {
    setBusy(true); setDevices(undefined);
    try {
      const { revoked } = await request<{ revoked: number }>("/auth/logout-others", mutation("POST"));
      setDevices({ ok: true, text: revoked ? `${revoked} sess${revoked === 1 ? "ão encerrada" : "ões encerradas"}.` : "Nenhum outro aparelho conectado." });
    } catch (failure) { setDevices({ ok: false, text: (failure as Error).message }); }
    finally { setBusy(false); }
  }

  return <main id="main" className="page ac-page">
    <header className="page-head"><div><h1 className="t-display">Configurações</h1>
      <p className="t-muted">Preferências e segurança da conta {user.email}.</p></div>
      <a className="btn btn-ghost" href="/perfil">Perfil</a></header>

    <section className="card panel-pad">
      <h2 className="t-h3">Aparência</h2>
      <div className="ac-row"><div><strong>Tema</strong><p className="t-muted small">Fica salvo na conta e vale em todos os aparelhos.</p></div>
        <div className="segmented" role="group" aria-label="Tema">
          {(["light", "dark"] as const).map((value) => <button key={value} type="button" aria-pressed={theme === value}
            onClick={() => onTheme(value)}>{value === "light" ? "Claro" : "Escuro"}</button>)}
        </div></div>
    </section>

    <section className="card panel-pad">
      <h2 className="t-h3">Jogo padrão</h2>
      <p className="t-muted small">A Pokédex, a ficha, o Compêndio e o Mapa abrem neste jogo.</p>
      <GameField label="Jogo" games={games} value={user.game ?? localStorage.getItem("pokenav-game") ?? "emerald"}
        onChange={(game) => { setGame(game); void prefs.save({ game }, `Jogo padrão: Pokémon ${gameLabel(game)}.`); }} />
      <Note message={prefs.message} />
    </section>

    <form className="card panel-pad ac-form" onSubmit={(event) => void changePassword(event)}>
      <h2 className="t-h3">Trocar senha</h2>
      <input type="email" autoComplete="username" value={user.email} readOnly hidden />
      <label className="mt-field"><span className="t-label t-muted">Senha atual</span>
        <input type="password" autoComplete="current-password" required value={current} onChange={(event) => setCurrent(event.target.value)} /></label>
      <label className="mt-field"><span className="t-label t-muted">Nova senha</span>
        <input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={next} onChange={(event) => setNext(event.target.value)} />
        <small className="t-muted">Pelo menos 12 caracteres.</small></label>
      <label className="mt-field"><span className="t-label t-muted">Confirmar nova senha</span>
        <input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={confirm} onChange={(event) => setConfirm(event.target.value)} /></label>
      <Note message={password} />
      <div className="ac-actions"><button className="btn btn-primary" disabled={busy}>Trocar senha</button></div>
    </form>

    <section className="card panel-pad">
      <h2 className="t-h3">Aparelhos</h2>
      <div className="ac-row"><div><strong>Sair dos outros aparelhos</strong>
        <p className="t-muted small">Encerra todas as sessões abertas, menos esta.</p></div>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void logoutOthers()}>Sair dos outros</button></div>
      <Note message={devices} />
    </section>
  </main>;
}
