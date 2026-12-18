import { Home } from "./home";
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { installImageFallback } from "./sprites";
import { api, ApiError, mutation, persistSession, SESSION_KEY, storedSession, type Session, type User } from "./api";
import { PokedexPage } from "./pokedex";
// Each section loads its own code on first visit, so the first page opens with a smaller bundle.
const Montador = lazy(() => import("./montador").then((module) => ({ default: module.Montador })));
const FichaPage = lazy(() => import("./ficha").then((module) => ({ default: module.FichaPage })));
const CompendioPage = lazy(() => import("./compendio").then((module) => ({ default: module.CompendioPage })));
const MapPage = lazy(() => import("./map"));
const ProfilePage = lazy(() => import("./account").then((module) => ({ default: module.ProfilePage })));
const SettingsPage = lazy(() => import("./account").then((module) => ({ default: module.SettingsPage })));
import "./styles.css";
import "./theme.css";
import "./pokedex.css";
import "./montador.css";
import "./map.css";
import "./compendio.css";
import { Shell, useTheme, type Section, type Theme } from "./shell";

function Login({ onLogin }: { onLogin: (session: Session) => void }) {
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(""); setBusy(true);
    try {
      onLogin(await api<Session>(register ? "/auth/register" : "/auth/login",
        mutation("POST", { email, password })));
    } catch (failure) { setError((failure as Error).message); }
    finally { setBusy(false); }
  }

  return <div className="auth">
    <section className="card auth-intro">
      <span className="t-eyebrow">PokéNav · Builder</span>
      <h1 className="t-display">Seu próximo time começa aqui</h1>
      <p className="t-muted">Escolha o jogo, organize sua equipe e confira as regras do formato. Seus times ficam salvos na sua conta.</p>
      <a className="btn btn-secondary" href="/pokedex">Explorar a Pokédex</a>
    </section>
    <form className="card auth-form" onSubmit={(event) => void submit(event)}>
      <div className="segmented auth-switch" role="tablist" aria-label="Acesso à conta">
        <button type="button" role="tab" aria-selected={!register} onClick={() => { setRegister(false); setError(""); }}>Entrar</button>
        <button type="button" role="tab" aria-selected={register} onClick={() => { setRegister(true); setError(""); }}>Criar conta</button>
      </div>
      <h2 className="t-h2">{register ? "Crie sua conta" : "Entre no PokéNav"}</h2>
      <label className="mt-field"><span className="t-label t-muted">E-mail</span>
        <input type="email" autoComplete="email" placeholder="treinador@exemplo.com"
          maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      <label className="mt-field"><span className="t-label t-muted">Senha</span>
        <input type="password" autoComplete={register ? "new-password" : "current-password"}
          minLength={12} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} />
        {register && <small className="t-muted">Use pelo menos 12 caracteres.</small>}</label>
      {error && <p className="mt-alert" role="alert">{error}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? "Aguarde…" : register ? "Criar conta" : "Entrar"}</button>
    </form>
  </div>;
}

function App() {
  const [session, setSession] = useState<Session | null>(storedSession);
  const liveSession = useRef(session);
  const pendingRefresh = useRef<Promise<Session> | null>(null);
  const [theme, setTheme] = useTheme();
  const [accountError, setAccountError] = useState("");
  const [, page, identifier] = location.pathname.split("/");
  const active = page === "pokedex" ? "dex" : page === "mapa" ? "map" : page === "teambuilder" ? "builder"
    : page === "login" ? "login" : page === "compendio" ? "compendium"
    : page === "perfil" ? "profile" : page === "configuracoes" ? "settings" : "home";
  const section: Section = active === "login" || active === "profile" || active === "settings" ? "other" : active;

  const saveSession = useCallback((value: Session | null) => {
    liveSession.current = value;
    persistSession(value);
    setSession(value);
  }, []);

  // Login, logout and token refreshes in another tab reach this one through the storage event.
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key !== SESSION_KEY && event.key !== null) return;
      const next = storedSession();
      liveSession.current = next;
      setSession(next);
    }
    addEventListener("storage", sync);
    return () => removeEventListener("storage", sync);
  }, []);

  const request = useCallback(async <T,>(path: string, options: RequestInit = {}) => {
    const previous = liveSession.current;
    if (!previous) throw new Error("Entre para continuar.");
    try { return await api<T>(path, options, previous.accessToken); }
    catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
      if (!liveSession.current || liveSession.current.user.id !== previous.user.id) throw error;
      if (liveSession.current.accessToken !== previous.accessToken) {
        return api<T>(path, options, liveSession.current.accessToken);
      }

      if (!pendingRefresh.current) {
        // Every open tab shares one refresh token, and each token works only once (reuse revokes the
        // session). So refresh under a cross-tab lock, and first check whether another tab already did.
        const refreshOnce = async () => {
          const stored = storedSession();
          if (stored && stored.user.id === previous.user.id && stored.refreshToken !== previous.refreshToken) {
            return { accessToken: stored.accessToken, refreshToken: stored.refreshToken };
          }
          return api<Pick<Session, "accessToken" | "refreshToken">>(
            "/auth/refresh", mutation("POST", { refreshToken: previous.refreshToken }));
        };
        const refresh = (navigator.locks ? navigator.locks.request("pokenav-refresh", refreshOnce) : refreshOnce()).then((tokens) => {
          const current = liveSession.current?.refreshToken;
          if (current !== previous.refreshToken && current !== tokens.refreshToken) throw new Error("A sessão mudou.");
          const next = { ...previous, ...tokens };
          saveSession(next);
          return next;
        }).catch((failure) => {
          if (failure instanceof ApiError && [400, 401].includes(failure.status) &&
              liveSession.current?.refreshToken === previous.refreshToken) saveSession(null);
          throw failure;
        }).finally(() => { pendingRefresh.current = null; });
        pendingRefresh.current = refresh;
      }
      const next = await pendingRefresh.current;
      return api<T>(path, options, next.accessToken);
    }
  }, [saveSession]);

  const saveUser = useCallback((user: User) => {
    if (liveSession.current) saveSession({ ...liveSession.current, user });
  }, [saveSession]);

  /** Applies the theme now; logged in, it is also saved to the account. */
  function changeTheme(next: Theme) {
    setTheme(next);
    if (liveSession.current) void request<User>("/auth/me", mutation("PATCH", { theme: next })).then(saveUser).catch(() => {});
  }

  function signIn(value: Session) {
    saveSession(value);
    if (value.user.theme) localStorage.setItem("pokenav-theme", value.user.theme);
    if (value.user.game) localStorage.setItem("pokenav-game", value.user.game);
    location.assign("/teambuilder");
  }

  async function logout() {
    setAccountError("");
    try { await request("/auth/logout", mutation("POST")); saveSession(null); }
    catch (failure) {
      if (liveSession.current) setAccountError((failure as Error).message);
    }
  }

  return <Shell active={section} user={session?.user} theme={theme} onTheme={changeTheme} onLogout={() => void logout()}>
    {accountError && <p className="error" role="alert">{accountError}</p>}
    <Suspense fallback={<main id="main" className="page"><p role="status" className="empty-note">Carregando…</p></main>}>
    {active === "map" ? <MapPage /> : active === "home" ? <Home user={session?.user} request={request} />
      : active === "compendium" ? <CompendioPage section={identifier} />
      : active === "profile" && session ? <ProfilePage request={request} user={session.user} onUser={saveUser} />
      : active === "settings" && session ? <SettingsPage request={request} user={session.user} onUser={saveUser} theme={theme} onTheme={changeTheme} />
      : active === "dex" ? identifier ? <FichaPage identifier={decodeURIComponent(identifier)} /> : <PokedexPage />
      : session ? <Montador request={request} />
      : <main id="main"><Login onLogin={signIn} /></main>}
    </Suspense>
  </Shell>;
}

installImageFallback();
createRoot(document.getElementById("root")!).render(<App />);
