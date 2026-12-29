import { Home } from "./home";
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { installImageFallback } from "./sprites";
import { api, ApiError, mutation, persistSession, SESSION_KEY, storedSession, type Session, type User } from "./api";
import { PokedexPage } from "./pokedex";
import { tr } from "./i18n";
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
      <h1 className="t-display">{tr("Seu próximo time começa aqui", "Your next team starts here")}</h1>
      <p className="t-muted">{tr("Escolha o jogo, organize sua equipe e confira as regras do formato. Seus times ficam salvos na sua conta.", "Pick the game, organize your team and check the format rules. Your teams are saved to your account.")}</p>
      <a className="btn btn-secondary" href="/pokedex">{tr("Explorar a Pokédex", "Explore the Pokédex")}</a>
    </section>
    <form className="card auth-form" onSubmit={(event) => void submit(event)}>
      <div className="segmented auth-switch" role="tablist" aria-label={tr("Acesso à conta", "Account access")}>
        <button type="button" role="tab" aria-selected={!register} onClick={() => { setRegister(false); setError(""); }}>{tr("Entrar", "Sign in")}</button>
        <button type="button" role="tab" aria-selected={register} onClick={() => { setRegister(true); setError(""); }}>{tr("Criar conta", "Create account")}</button>
      </div>
      <h2 className="t-h2">{register ? tr("Crie sua conta", "Create your account") : tr("Entre no PokéNav", "Sign in to PokéNav")}</h2>
      <label className="mt-field"><span className="t-label t-muted">{tr("E-mail", "Email")}</span>
        <input type="email" autoComplete="email" placeholder={tr("treinador@exemplo.com", "trainer@example.com")}
          maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      <label className="mt-field"><span className="t-label t-muted">{tr("Senha", "Password")}</span>
        <input type="password" autoComplete={register ? "new-password" : "current-password"}
          minLength={12} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} />
        {register && <small className="t-muted">{tr("Use pelo menos 12 caracteres.", "Use at least 12 characters.")}</small>}</label>
      {error && <p className="mt-alert" role="alert">{error}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? tr("Aguarde…", "Please wait…") : register ? tr("Criar conta", "Create account") : tr("Entrar", "Sign in")}</button>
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
    if (!previous) throw new Error(tr("Entre para continuar.", "Sign in to continue."));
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
          if (current !== previous.refreshToken && current !== tokens.refreshToken) throw new Error(tr("A sessão mudou.", "The session changed."));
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
    <Suspense fallback={<main id="main" className="page"><p role="status" className="empty-note">{tr("Carregando…", "Loading…")}</p></main>}>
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
