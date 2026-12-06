import { useEffect, useRef, useState, type ReactNode } from "react";
import { api, useResource } from "./api";
import { nameOf } from "./catalog";
import { CategoryIcon } from "./ficha";
import { GameField, useGame } from "./game-context";
import { gameLabel } from "./game-picker";
import { Icon } from "./icons";
import { NATURES, STATS } from "./montador";
import { TypePills, typeNames } from "./pokedex";
import { itemSprite, partyIcon } from "./sprites";

/* ---------- shapes ---------- */
type Kind = { identifier: string };
type Text = { language: string; text: string; versionGroup?: { identifier: string; generationId: number } };
type Category = "Physical" | "Special" | "Status" | null;
type Move = { id: number; identifier: string; generationId: number; power: number | null; accuracy: number | null; pp: number | null;
  priority: number; type: Kind; category: Category };
type Item = { id: number; identifier: string; cost: number; category: Kind | null };
type Berry = { id: number; growthTime: number | null; maxHarvest: number | null; naturalGiftPower: number | null; size: number | null;
  item: { identifier: string }; flavors: { potency: number; flavor: Kind }[] };
type Named = { id: number; identifier: string };

const TABS = [
  { slug: "golpes", label: "Golpes" }, { slug: "itens", label: "Itens" }, { slug: "pokebolas", label: "Pokébolas" },
  { slug: "berries", label: "Berries" }, { slug: "habilidades", label: "Habilidades" }, { slug: "naturezas", label: "Naturezas" },
] as const;
type Tab = typeof TABS[number]["slug"];

const ITEM_CATEGORIES = [
  { value: "held-items,choice,type-enhancement,bad-held-items,species-specific", label: "Para segurar", from: 2 },
  { value: "healing,status-cures,revival,pp-recovery", label: "Cura", from: 1 },
  { value: "vitamins,stat-boosts,effort-training,effort-drop", label: "Treino", from: 1 },
  { value: "evolution", label: "Evolução", from: 1 },
  { value: "plates", label: "Placas", from: 4 },
  { value: "mega-stones", label: "Mega Stones", from: 6 },
  { value: "z-crystals", label: "Cristais Z", from: 7 },
  { value: "all-machines", label: "TMs e HMs", from: 1 },
];
const BALL_CATEGORIES = "standard-balls,special-balls,apricorn-balls";
const CATEGORY_LABEL: Record<string, string> = {
  "held-items": "Para segurar", choice: "Choice", "type-enhancement": "Potencializa tipo", "bad-held-items": "Efeito negativo",
  "in-a-pinch": "Berry de aperto", "picky-healing": "Berry de cura", "species-specific": "De espécie", healing: "Cura", "status-cures": "Cura status",
  revival: "Reviver", "pp-recovery": "Recupera PP", vitamins: "Vitamina", "stat-boosts": "Batalha", "effort-training": "Treino de EV",
  "effort-drop": "Reduz EV", evolution: "Evolução", plates: "Placa", "mega-stones": "Mega Stone", "z-crystals": "Cristal Z",
  "all-machines": "Máquina", medicine: "Remédio", other: "Outros", loot: "Para vender", collectibles: "Colecionável",
  "plot-advancement": "Item da história", flutes: "Flauta", jewels: "Joia", memories: "Memória", "nature-mints": "Menta",
  scarves: "Lenço", mulch: "Adubo", gameplay: "Jogabilidade", "event-items": "Evento", "dex-completion": "Fóssil", "standard-balls": "Pokébola", "special-balls": "Pokébola especial", "apricorn-balls": "Apricorn Ball",
};
const FLAVORS: Record<string, string> = { spicy: "Picante", dry: "Seco", sweet: "Doce", bitter: "Amargo", sour: "Azedo",
  cool: "Picante", beauty: "Seco", cute: "Doce", smart: "Amargo", tough: "Azedo" };
const CATEGORY_NAMES = { Physical: "Físico", Special: "Especial", Status: "Status" };

/** Description for the chosen game: same games first, then the latest older one, then anything. */
function describe(list: Text[] | undefined, group?: string, generation = 9) {
  if (!list?.length) return undefined;
  const english = list.filter((entry) => entry.language === "en");
  const pool = english.length ? english : list;
  const pick = pool.find((entry) => entry.versionGroup?.identifier === group)
    ?? [...pool].reverse().find((entry) => (entry.versionGroup?.generationId ?? 0) <= generation) ?? pool.at(-1);
  return pick?.text.replace(/\s+/g, " ");
}
const label = (identifier: string) => nameOf(identifier);

/** Pages of 50 from the API, accumulated; `more` loads the next page. */
function usePaged<T>(path: string) {
  const [state, setState] = useState<{ path: string; rows: T[]; done: boolean; loading: boolean; error?: string }>({ path, rows: [], done: false, loading: true });
  const current = useRef(path);
  async function load(offset: number, previous: T[]) {
    setState({ path, rows: previous, done: false, loading: true });
    try {
      const page = await api<T[]>(`${path}${path.includes("?") ? "&" : "?"}offset=${offset}`);
      if (current.current === path) setState({ path, rows: [...previous, ...page], done: page.length < 50, loading: false });
    } catch (error) {
      if (current.current === path) setState({ path, rows: previous, done: true, loading: false, error: (error as Error).message });
    }
  }
  useEffect(() => { current.current = path; void load(0, []); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = state.path === path ? state : { path, rows: [] as T[], done: false, loading: true };
  return { ...live, more: () => void load(live.rows.length, live.rows) };
}

function useParam(name: string): [string, (value: string) => void] {
  const [value, setValue] = useState(() => new URLSearchParams(location.search).get(name) ?? "");
  return [value, (next) => {
    const params = new URLSearchParams(location.search);
    if (next) params.set(name, next); else params.delete(name);
    history.replaceState(null, "", `${location.pathname}${params.toString() ? `?${params}` : ""}`);
    setValue(next);
  }];
}

/* ---------- page ---------- */
export function CompendioPage({ section }: { section?: string }) {
  const { game, setGame, games, version, generation } = useGame();
  const tab: Tab = TABS.some((entry) => entry.slug === section) ? section as Tab : "golpes";
  const [selected, setSelected] = useParam("sel");
  const group = version?.group.identifier;
  const context = { game, group, generation, selected, onSelect: setSelected };
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    const active = tabs.current?.querySelector<HTMLElement>("[aria-current]");
    if (active && tabs.current) tabs.current.scrollLeft = active.offsetLeft - tabs.current.offsetLeft - 8;
  }, [tab]);

  return <main id="main" className="page">
    <header className="page-head">
      <div><h1 className="t-display">Compêndio</h1>
        <p className="t-muted">Golpes, itens, Pokébolas, berries, habilidades e naturezas como são em Pokémon {gameLabel(game)}</p></div>
      <GameField label="Jogo" games={games} value={game} onChange={setGame} />
    </header>
    <nav ref={tabs} className="segmented cp-tabs" aria-label="Seções do compêndio">
      {TABS.map((entry) => <a key={entry.slug} href={`/compendio/${entry.slug}`} aria-current={entry.slug === tab ? "page" : undefined}
>{entry.label}</a>)}
    </nav>
    {tab === "golpes" && <Moves key={game} {...context} />}
    {tab === "itens" && <Items key={game} {...context} />}
    {tab === "pokebolas" && <Items key={game} {...context} balls />}
    {tab === "berries" && <Berries {...context} />}
    {tab === "habilidades" && <Abilities key={game} {...context} />}
    {tab === "naturezas" && <Natures generation={generation} />}
  </main>;
}

type Context = { game: string; group?: string; generation: number; selected: string; onSelect: (value: string) => void };

function Layout({ list, detail, selected }: { list: ReactNode; detail: ReactNode; selected: string }) {
  const aside = useRef<HTMLElement>(null);
  useEffect(() => {
    if (selected && matchMedia("(max-width: 1023px)").matches) aside.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selected]);
  return <div className="cp-layout">
    <section className="card cp-list">{list}</section>
    <aside ref={aside} className="cp-aside">{detail}</aside>
  </div>;
}

function Search({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return <label className="search-field"><Icon name="search" />
    <input type="search" value={value} placeholder={placeholder} aria-label={placeholder} onChange={(event) => onChange(event.target.value)} /></label>;
}
function More({ done, loading, onMore, count }: { done: boolean; loading: boolean; onMore: () => void; count: number }) {
  if (loading) return <p role="status" className="t-muted small cp-status">Carregando…</p>;
  if (!count) return <p className="empty-note">Nada encontrado.</p>;
  return done ? null : <div className="more"><button type="button" className="btn btn-secondary" onClick={onMore}>Mostrar mais</button></div>;
}
function Empty({ text }: { text: string }) {
  return <section className="card cp-detail cp-placeholder"><p className="t-muted">{text}</p></section>;
}
function useDebounced(value: string, delay = 250) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => { const timer = setTimeout(() => setDebounced(value), delay); return () => clearTimeout(timer); }, [value, delay]);
  return debounced;
}

/* ---------- golpes ---------- */
function Moves({ game, group, generation, selected, onSelect }: Context) {
  const [query, setQuery] = useParam("q");
  const [type, setType] = useParam("tipo");
  const search = useDebounced(query);
  const types = useResource<Kind[]>("/types");
  const filters = new URLSearchParams({ upTo: String(generation) });
  if (search.trim()) filters.set("q", search.trim());
  if (type) filters.set("type", type);
  const moves = usePaged<Move>(`/moves?${filters}`);
  const shownTypes = (types.data ?? []).filter((entry) => typeNames[entry.identifier] &&
    !(entry.identifier === "fairy" && generation < 6) && !(["dark", "steel"].includes(entry.identifier) && generation < 2));

  return <Layout selected={selected} list={<>
    <Search value={query} onChange={setQuery} placeholder="Buscar golpe…" />
    <div className="chips cp-chips" role="group" aria-label="Tipo">
      {shownTypes.map((entry) => <button key={entry.identifier} type="button" className={`chip type-chip ${entry.identifier}`} aria-pressed={type === entry.identifier}
        onClick={() => setType(type === entry.identifier ? "" : entry.identifier)}>{typeNames[entry.identifier]}</button>)}
    </div>
    <div className="table-scroll"><table className="moves cp-table">
      <thead><tr><th>Golpe</th><th>Tipo</th><th>Cat.</th><th>Poder</th><th>Precisão</th><th>PP</th></tr></thead>
      <tbody>{moves.rows.map((move) => <tr key={move.id} aria-selected={move.identifier === selected}>
        <td><button type="button" className="cp-pick" onClick={() => onSelect(move.identifier)}>{label(move.identifier)}</button></td>
        <td><TypePills types={[{ type: move.type }]} /></td><td><CategoryIcon category={move.category} /></td>
        <td className="t-mono">{move.power ?? "—"}</td><td className="t-mono">{move.accuracy ?? "—"}</td><td className="t-mono">{move.pp ?? "—"}</td>
      </tr>)}</tbody>
    </table></div>
    <More done={moves.done} loading={moves.loading} onMore={moves.more} count={moves.rows.length} />
  </>} detail={selected ? <MoveDetail key={selected} identifier={selected} game={game} group={group} generation={generation} /> : <Empty text="Escolha um golpe para ver os detalhes." />} />;
}

function MoveDetail({ identifier, group, generation, game }: { identifier: string; group?: string; generation: number; game: string }) {
  const move = useResource<Move & { descriptions: Text[] }>(`/moves/${identifier}`);
  const category = useResource<Move[]>(`/moves?q=${identifier}&upTo=${generation}`);
  if (move.error) return <section className="card cp-detail"><p role="alert">{move.error}</p></section>;
  if (!move.data) return <section className="card cp-detail"><p role="status" className="t-muted">Carregando…</p></section>;
  const data = move.data;
  const kind = category.data?.find((entry) => entry.identifier === identifier)?.category ?? null;
  return <section className="card cp-detail" aria-live="polite">
    <span className="t-label t-muted">Golpe · Geração {data.generationId}</span>
    <h2 className="t-h2">{label(data.identifier)}</h2>
    <div className="cp-badges"><TypePills types={[{ type: data.type }]} /><CategoryIcon category={kind} />
      {kind && <span className="t-muted small">{CATEGORY_NAMES[kind]}</span>}</div>
    {data.generationId > generation && <p className="cp-warning">Este golpe não existe em Pokémon {gameLabel(game)}.</p>}
    <p className="cp-text">{describe(data.descriptions, group, generation) ?? "Sem descrição registrada."}</p>
    <div className="mp-stats cp-stats">
      <span><small className="t-label t-muted">Poder</small><strong className="t-mono">{data.power ?? "—"}</strong></span>
      <span><small className="t-label t-muted">Precisão</small><strong className="t-mono">{data.accuracy ? `${data.accuracy}%` : "—"}</strong></span>
      <span><small className="t-label t-muted">PP</small><strong className="t-mono">{data.pp ?? "—"}</strong></span>
      <span><small className="t-label t-muted">Prioridade</small><strong className="t-mono">{data.priority > 0 ? `+${data.priority}` : data.priority}</strong></span>
    </div>
    {generation <= 3 && kind && <p className="t-muted small">Na geração {generation} a categoria vem do tipo do golpe.</p>}
  </section>;
}

/* ---------- itens e pokébolas ---------- */
function Items({ group, generation, selected, onSelect, balls = false }: Context & { balls?: boolean }) {
  const categories = ITEM_CATEGORIES.filter((entry) => entry.from <= generation);
  const [query, setQuery] = useParam("q");
  const [category, setCategory] = useParam("cat");
  const search = useDebounced(query);
  const active = balls ? BALL_CATEGORIES : categories.find((entry) => entry.label === category)?.value ?? categories[0].value;
  const filters = new URLSearchParams({ upTo: String(generation) });
  if (search.trim()) filters.set("q", search.trim().replace(/\s+/g, "-"));
  if (balls || !search.trim()) filters.set("category", active);
  const items = usePaged<Item>(`/items?${filters}`);
  return <Layout selected={selected} list={<>
    <Search value={query} onChange={setQuery} placeholder={balls ? "Buscar Pokébola…" : "Buscar item…"} />
    {!balls && !search.trim() && <div className="chips cp-chips" role="group" aria-label="Categoria">
      {categories.map((entry) => <button key={entry.label} type="button" className="chip" aria-pressed={entry.value === active}
        onClick={() => setCategory(entry.label)}>{entry.label}</button>)}
    </div>}
    <div className="cp-grid">
      {items.rows.map((item) => <button key={item.id} type="button" className="option-card cp-card" aria-pressed={item.identifier === selected}
        onClick={() => onSelect(item.identifier)}>
        <img className="pixel" src={itemSprite(item.identifier)} alt="" width="48" height="48" loading="lazy" />
        <strong>{label(item.identifier)}</strong>
        <small>{CATEGORY_LABEL[item.category?.identifier ?? ""] ?? label(item.category?.identifier ?? "item")}</small>
      </button>)}
    </div>
    <More done={items.done} loading={items.loading} onMore={items.more} count={items.rows.length} />
  </>} detail={selected ? <ItemDetail key={selected} identifier={selected} group={group} generation={generation} />
    : <Empty text={balls ? "Escolha uma Pokébola para ver os detalhes." : "Escolha um item para ver os detalhes."} />} />;
}

function ItemDetail({ identifier, group, generation }: { identifier: string; group?: string; generation: number }) {
  const item = useResource<Item & { descriptions: Text[]; berry: Berry | null }>(`/items/${identifier}`);
  if (item.error) return <section className="card cp-detail"><p role="alert">{item.error}</p></section>;
  if (!item.data) return <section className="card cp-detail"><p role="status" className="t-muted">Carregando…</p></section>;
  const data = item.data;
  return <section className="card cp-detail" aria-live="polite">
    <span className="cp-hero"><img className="pixel" src={itemSprite(data.identifier)} alt="" width="72" height="72" /></span>
    <span className="t-label t-muted">{CATEGORY_LABEL[data.category?.identifier ?? ""] ?? label(data.category?.identifier ?? "item")}</span>
    <h2 className="t-h2">{label(data.identifier)}</h2>
    <p className="cp-text">{describe(data.descriptions, group, generation) ?? "Sem descrição registrada para este jogo."}</p>
    <div className="mp-stats cp-stats">
      <span><small className="t-label t-muted">Preço</small><strong className="t-mono">{data.cost ? `₽ ${data.cost}` : "—"}</strong></span>
      {data.berry && <span><small className="t-label t-muted">Natural Gift</small><strong className="t-mono">{data.berry.naturalGiftPower ?? "—"}</strong></span>}
    </div>
    {data.berry && <Flavors flavors={data.berry.flavors} />}
  </section>;
}

/* ---------- berries ---------- */
function Flavors({ flavors }: { flavors: Berry["flavors"] }) {
  const max = Math.max(40, ...flavors.map((entry) => entry.potency));
  return <div className="stats cp-flavors" aria-label="Sabores">
    {flavors.map((entry) => <div key={entry.flavor.identifier} className="stat">
      <span>{FLAVORS[entry.flavor.identifier] ?? label(entry.flavor.identifier)}</span><strong className="t-mono">{entry.potency}</strong>
      <span className="bar"><span style={{ width: `${(entry.potency / max) * 100}%` }} /></span>
    </div>)}
  </div>;
}

function Berries({ group, generation, selected, onSelect }: Context) {
  const berries = useResource<Berry[]>("/berries");
  const [query, setQuery] = useParam("q");
  const shown = (berries.data ?? []).filter((berry) => label(berry.item.identifier).toLowerCase().includes(query.trim().toLowerCase()));
  return <Layout selected={selected} list={<>
    {generation < 2 && <p className="cp-warning">Berries só existem a partir da geração 2.</p>}
    <Search value={query} onChange={setQuery} placeholder="Buscar berry…" />
    <div className="cp-grid">
      {shown.map((berry) => <button key={berry.id} type="button" className="option-card cp-card" aria-pressed={berry.item.identifier === selected}
        onClick={() => onSelect(berry.item.identifier)}>
        <img className="pixel" src={itemSprite(berry.item.identifier)} alt="" width="48" height="48" loading="lazy" />
        <strong>{label(berry.item.identifier)}</strong>
        <small>{berry.growthTime ? `Cresce em ${berry.growthTime} h` : "Berry"}</small>
      </button>)}
    </div>
    {!berries.data && !berries.error && <p role="status" className="t-muted small cp-status">Carregando…</p>}
    {berries.error && <p role="alert" className="empty-note">{berries.error}</p>}
  </>} detail={selected ? <ItemDetail key={selected} identifier={selected} group={group} generation={generation} /> : <Empty text="Escolha uma berry para ver sabores e efeito." />} />;
}

/* ---------- habilidades ---------- */
function Abilities({ game, group, generation, selected, onSelect }: Context) {
  const [query, setQuery] = useParam("q");
  const search = useDebounced(query);
  const filters = new URLSearchParams({ upTo: String(generation) });
  if (search.trim()) filters.set("q", search.trim());
  const abilities = usePaged<Named>(`/abilities?${filters}`);
  if (generation < 3) return <section className="card cp-detail cp-placeholder"><p className="t-muted">Habilidades só existem a partir da geração 3. Escolha um jogo mais novo.</p></section>;
  return <Layout selected={selected} list={<>
    <Search value={query} onChange={setQuery} placeholder="Buscar habilidade…" />
    <div className="cp-rows">
      {abilities.rows.map((ability) => <button key={ability.id} type="button" className="mp-row cp-row" aria-current={ability.identifier === selected}
        onClick={() => onSelect(ability.identifier)}><strong>{label(ability.identifier)}</strong><Icon name="chevronRight" /></button>)}
    </div>
    <More done={abilities.done} loading={abilities.loading} onMore={abilities.more} count={abilities.rows.length} />
  </>} detail={selected ? <AbilityDetail key={selected} identifier={selected} game={game} group={group} generation={generation} /> : <Empty text="Escolha uma habilidade para ver o efeito e quem a tem." />} />;
}

function AbilityDetail({ identifier, game, group, generation }: { identifier: string; game: string; group?: string; generation: number }) {
  const ability = useResource<Named & { descriptions: Text[]; pokemon: { isHidden: boolean; pokemon: Named & { species?: { generationId: number } } }[] }>(`/abilities/${identifier}`);
  if (ability.error) return <section className="card cp-detail"><p role="alert">{ability.error}</p></section>;
  if (!ability.data) return <section className="card cp-detail"><p role="status" className="t-muted">Carregando…</p></section>;
  const data = ability.data;
  const owners = data.pokemon.filter(({ pokemon }) => (pokemon.species?.generationId ?? 0) <= generation);
  return <section className="card cp-detail" aria-live="polite">
    <span className="t-label t-muted">Habilidade</span>
    <h2 className="t-h2">{label(data.identifier)}</h2>
    <p className="cp-text">{describe(data.descriptions, group, generation) ?? "Sem descrição registrada."}</p>
    <h3 className="t-label t-muted">Pokémon com esta habilidade ({owners.length})</h3>
    <div className="cp-mons">
      {owners.map(({ pokemon, isHidden }) => <a key={pokemon.id} href={`/pokedex/${pokemon.identifier}?jogo=${game}`} className="cp-mon">
        <img src={partyIcon(pokemon.id)} alt="" width="40" height="30" loading="lazy" />
        <span>{label(pokemon.identifier)}</span>{isHidden && <small className="t-muted">oculta</small>}
      </a>)}
    </div>
    <p className="t-muted small">A lista mostra as habilidades atuais de cada Pokémon; a ficha mostra como era em cada jogo.</p>
  </section>;
}

/* ---------- naturezas ---------- */
function Natures({ generation }: { generation: number }) {
  const natures = useResource<Named[]>("/natures");
  const stat = (id?: number) => STATS.find((entry) => entry.id === id)?.label ?? "—";
  if (generation < 3) return <section className="card cp-detail cp-placeholder"><p className="t-muted">Naturezas só existem a partir da geração 3. Escolha um jogo mais novo.</p></section>;
  return <section className="card panel-pad">
    <p className="t-muted small">Cada natureza aumenta um atributo em 10% e reduz outro em 10%. As cinco neutras não mudam nada.</p>
    <div className="table-scroll"><table className="moves cp-table">
      <thead><tr><th>Natureza</th><th>Aumenta</th><th>Diminui</th></tr></thead>
      <tbody>{(natures.data ?? []).map((nature) => {
        const effect = NATURES[nature.identifier];
        return <tr key={nature.id}><td><strong>{label(nature.identifier)}</strong></td>
          <td className={effect ? "cp-up" : "t-muted"}>{effect ? `↑ ${stat(effect[0])}` : "Neutra"}</td>
          <td className={effect ? "cp-down" : "t-muted"}>{effect ? `↓ ${stat(effect[1])}` : "—"}</td></tr>;
      })}</tbody>
    </table></div>
    {!natures.data && <p role="status" className="t-muted small">Carregando…</p>}
  </section>;
}
