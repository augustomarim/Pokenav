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
import { tr } from "./i18n";
import { CATEGORY_NAMES, describe, portuguese, type Text } from "./texts";

/* ---------- shapes ---------- */
type Kind = { identifier: string };
type Category = "Physical" | "Special" | "Status" | null;
type Move = { id: number; identifier: string; generationId: number; power: number | null; accuracy: number | null; pp: number | null;
  priority: number; type: Kind; category: Category };
type Item = { id: number; identifier: string; cost: number; category: Kind | null };
type Berry = { id: number; growthTime: number | null; maxHarvest: number | null; naturalGiftPower: number | null; size: number | null;
  item: { identifier: string }; flavors: { potency: number; flavor: Kind }[] };
type Named = { id: number; identifier: string };

const TABS = [
  { slug: "golpes", label: tr("Golpes", "Moves") }, { slug: "itens", label: tr("Itens", "Items") }, { slug: "pokebolas", label: tr("Pokébolas", "Poké Balls") },
  { slug: "berries", label: tr("Berries", "Berries") }, { slug: "habilidades", label: tr("Habilidades", "Abilities") }, { slug: "naturezas", label: tr("Naturezas", "Natures") },
] as const;
type Tab = typeof TABS[number]["slug"];

const ITEM_CATEGORIES = [
  { value: "held-items,choice,type-enhancement,bad-held-items,species-specific", label: tr("Para segurar", "Held items"), from: 2 },
  { value: "healing,status-cures,revival,pp-recovery", label: tr("Cura", "Healing"), from: 1 },
  { value: "vitamins,stat-boosts,effort-training,effort-drop", label: tr("Treino", "Training"), from: 1 },
  { value: "evolution", label: tr("Evolução", "Evolution"), from: 1 },
  { value: "plates", label: tr("Placas", "Plates"), from: 4 },
  { value: "mega-stones", label: tr("Mega Stones", "Mega Stones"), from: 6 },
  { value: "z-crystals", label: tr("Cristais Z", "Z-Crystals"), from: 7 },
  { value: "all-machines", label: tr("TMs e HMs", "TMs and HMs"), from: 1 },
];
const BALL_CATEGORIES = "standard-balls,special-balls,apricorn-balls";
const CATEGORY_LABEL: Record<string, string> = {
  "held-items": tr("Para segurar", "Held item"), choice: tr("Choice", "Choice"), "type-enhancement": tr("Potencializa tipo", "Type boost"), "bad-held-items": tr("Efeito negativo", "Negative effect"),
  "in-a-pinch": tr("Berry de aperto", "Pinch berry"), "picky-healing": tr("Berry de cura", "Healing berry"), "species-specific": tr("De espécie", "Species-specific"), healing: tr("Cura", "Healing"), "status-cures": tr("Cura status", "Status cure"),
  revival: tr("Reviver", "Revival"), "pp-recovery": tr("Recupera PP", "PP recovery"), vitamins: tr("Vitamina", "Vitamin"), "stat-boosts": tr("Batalha", "Battle"), "effort-training": tr("Treino de EV", "EV training"),
  "effort-drop": tr("Reduz EV", "EV reducer"), evolution: tr("Evolução", "Evolution"), plates: tr("Placa", "Plate"), "mega-stones": tr("Mega Stone", "Mega Stone"), "z-crystals": tr("Cristal Z", "Z-Crystal"),
  "all-machines": tr("Máquina", "Machine"), medicine: tr("Remédio", "Medicine"), other: tr("Outros", "Other"), loot: tr("Para vender", "Valuable"), collectibles: tr("Colecionável", "Collectible"),
  "plot-advancement": tr("Item da história", "Key item"), flutes: tr("Flauta", "Flute"), jewels: tr("Joia", "Gem"), memories: tr("Memória", "Memory"), "nature-mints": tr("Menta", "Mint"),
  scarves: tr("Lenço", "Scarf"), mulch: tr("Adubo", "Mulch"), gameplay: tr("Jogabilidade", "Gameplay"), "event-items": tr("Evento", "Event"), "dex-completion": tr("Fóssil", "Fossil"), "standard-balls": tr("Pokébola", "Poké Ball"), "special-balls": tr("Pokébola especial", "Special Poké Ball"), "apricorn-balls": tr("Apricorn Ball", "Apricorn Ball"),
};
const FLAVORS: Record<string, string> = { spicy: tr("Picante", "Spicy"), dry: tr("Seco", "Dry"), sweet: tr("Doce", "Sweet"), bitter: tr("Amargo", "Bitter"), sour: tr("Azedo", "Sour"),
  cool: tr("Picante", "Spicy"), beauty: tr("Seco", "Dry"), cute: tr("Doce", "Sweet"), smart: tr("Amargo", "Bitter"), tough: tr("Azedo", "Sour") };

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
      <div><h1 className="t-display">{tr("Compêndio", "Compendium")}</h1>
        <p className="t-muted">{tr(`Golpes, itens, Pokébolas, berries, habilidades e naturezas como são em Pokémon ${gameLabel(game)}`, `Moves, items, Poké Balls, Berries, Abilities and Natures as they are in Pokémon ${gameLabel(game)}`)}</p></div>
      <GameField label={tr("Jogo", "Game")} games={games} value={game} onChange={setGame} />
    </header>
    <nav ref={tabs} className="segmented cp-tabs" aria-label={tr("Seções do compêndio", "Compendium sections")}>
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
  if (loading) return <p role="status" className="t-muted small cp-status">{tr("Carregando…", "Loading…")}</p>;
  if (!count) return <p className="empty-note">{tr("Nada encontrado.", "Nothing found.")}</p>;
  return done ? null : <div className="more"><button type="button" className="btn btn-secondary" onClick={onMore}>{tr("Mostrar mais", "Show more")}</button></div>;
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
    <Search value={query} onChange={setQuery} placeholder={tr("Buscar golpe…", "Search moves…")} />
    <div className="chips cp-chips" role="group" aria-label={tr("Tipo", "Type")}>
      {shownTypes.map((entry) => <button key={entry.identifier} type="button" className={`chip type-chip ${entry.identifier}`} aria-pressed={type === entry.identifier}
        onClick={() => setType(type === entry.identifier ? "" : entry.identifier)}>{typeNames[entry.identifier]}</button>)}
    </div>
    <div className="table-scroll"><table className="moves cp-table">
      <thead><tr><th>{tr("Golpe", "Move")}</th><th>{tr("Tipo", "Type")}</th><th>{tr("Cat.", "Cat.")}</th><th>{tr("Poder", "Power")}</th><th>{tr("Precisão", "Accuracy")}</th><th>PP</th></tr></thead>
      <tbody>{moves.rows.map((move) => <tr key={move.id} aria-selected={move.identifier === selected}>
        <td><button type="button" className="cp-pick" onClick={() => onSelect(move.identifier)}>{label(move.identifier)}</button></td>
        <td><TypePills types={[{ type: move.type }]} /></td><td><CategoryIcon category={move.category} /></td>
        <td className="t-mono">{move.power ?? "—"}</td><td className="t-mono">{move.accuracy ?? "—"}</td><td className="t-mono">{move.pp ?? "—"}</td>
      </tr>)}</tbody>
    </table></div>
    <More done={moves.done} loading={moves.loading} onMore={moves.more} count={moves.rows.length} />
  </>} detail={selected ? <MoveDetail key={selected} identifier={selected} game={game} group={group} generation={generation} /> : <Empty text={tr("Escolha um golpe para ver os detalhes.", "Pick a move to see its details.")} />} />;
}

function MoveDetail({ identifier, group, generation, game }: { identifier: string; group?: string; generation: number; game: string }) {
  const move = useResource<Move & { descriptions: Text[]; descriptionPt?: string | null }>(`/moves/${identifier}`);
  const category = useResource<Move[]>(`/moves?q=${identifier}&upTo=${generation}`);
  if (move.error) return <section className="card cp-detail"><p role="alert">{move.error}</p></section>;
  if (!move.data) return <section className="card cp-detail"><p role="status" className="t-muted">{tr("Carregando…", "Loading…")}</p></section>;
  const data = move.data;
  const kind = category.data?.find((entry) => entry.identifier === identifier)?.category ?? null;
  return <section className="card cp-detail" aria-live="polite">
    <span className="t-label t-muted">{tr(`Golpe · Geração ${data.generationId}`, `Move · Generation ${data.generationId}`)}</span>
    <h2 className="t-h2">{label(data.identifier)}</h2>
    <div className="cp-badges"><TypePills types={[{ type: data.type }]} /><CategoryIcon category={kind} />
      {kind && <span className="t-muted small">{CATEGORY_NAMES[kind]}</span>}</div>
    {data.generationId > generation && <p className="cp-warning">{tr(`Este golpe não existe em Pokémon ${gameLabel(game)}.`, `This move does not exist in Pokémon ${gameLabel(game)}.`)}</p>}
    <p className="cp-text">{portuguese(data.descriptionPt) ?? describe(data.descriptions, group, generation) ?? tr("Sem descrição registrada.", "No description available.")}</p>
    <div className="mp-stats cp-stats">
      <span><small className="t-label t-muted">{tr("Poder", "Power")}</small><strong className="t-mono">{data.power ?? "—"}</strong></span>
      <span><small className="t-label t-muted">{tr("Precisão", "Accuracy")}</small><strong className="t-mono">{data.accuracy ? `${data.accuracy}%` : "—"}</strong></span>
      <span><small className="t-label t-muted">PP</small><strong className="t-mono">{data.pp ?? "—"}</strong></span>
      <span><small className="t-label t-muted">{tr("Prioridade", "Priority")}</small><strong className="t-mono">{data.priority > 0 ? `+${data.priority}` : data.priority}</strong></span>
    </div>
    {generation <= 3 && kind && <p className="t-muted small">{tr(`Na geração ${generation} a categoria vem do tipo do golpe.`, `In generation ${generation} the category comes from the move's type.`)}</p>}
  </section>;
}

/* ---------- itens e pokébolas ---------- */
function Items({ group, generation, selected, onSelect, balls = false }: Context & { balls?: boolean }) {
  const categories = ITEM_CATEGORIES.filter((entry) => entry.from <= generation);
  const [query, setQuery] = useParam("q");
  const [category, setCategory] = useParam("cat");
  const search = useDebounced(query);
  const active = balls ? BALL_CATEGORIES : categories.find((entry) => entry.value === category)?.value ?? categories[0].value;
  const filters = new URLSearchParams({ upTo: String(generation) });
  if (search.trim()) filters.set("q", search.trim().replace(/\s+/g, "-"));
  if (balls || !search.trim()) filters.set("category", active);
  const items = usePaged<Item>(`/items?${filters}`);
  return <Layout selected={selected} list={<>
    <Search value={query} onChange={setQuery} placeholder={balls ? tr("Buscar Pokébola…", "Search Poké Balls…") : tr("Buscar item…", "Search items…")} />
    {!balls && !search.trim() && <div className="chips cp-chips" role="group" aria-label={tr("Categoria", "Category")}>
      {categories.map((entry) => <button key={entry.value} type="button" className="chip" aria-pressed={entry.value === active}
        onClick={() => setCategory(entry.value)}>{entry.label}</button>)}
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
    : <Empty text={balls ? tr("Escolha uma Pokébola para ver os detalhes.", "Pick a Poké Ball to see its details.") : tr("Escolha um item para ver os detalhes.", "Pick an item to see its details.")} />} />;
}

function ItemDetail({ identifier, group, generation }: { identifier: string; group?: string; generation: number }) {
  const item = useResource<Item & { descriptions: Text[]; berry: Berry | null }>(`/items/${identifier}`);
  if (item.error) return <section className="card cp-detail"><p role="alert">{item.error}</p></section>;
  if (!item.data) return <section className="card cp-detail"><p role="status" className="t-muted">{tr("Carregando…", "Loading…")}</p></section>;
  const data = item.data;
  return <section className="card cp-detail" aria-live="polite">
    <span className="cp-hero"><img className="pixel" src={itemSprite(data.identifier)} alt="" width="72" height="72" /></span>
    <span className="t-label t-muted">{CATEGORY_LABEL[data.category?.identifier ?? ""] ?? label(data.category?.identifier ?? "item")}</span>
    <h2 className="t-h2">{label(data.identifier)}</h2>
    <p className="cp-text">{describe(data.descriptions, group, generation) ?? tr("Sem descrição registrada para este jogo.", "No description available for this game.")}</p>
    <div className="mp-stats cp-stats">
      <span><small className="t-label t-muted">{tr("Preço", "Price")}</small><strong className="t-mono">{data.cost ? `₽ ${data.cost}` : "—"}</strong></span>
      {data.berry && <span><small className="t-label t-muted">Natural Gift</small><strong className="t-mono">{data.berry.naturalGiftPower ?? "—"}</strong></span>}
    </div>
    {data.berry && <Flavors flavors={data.berry.flavors} />}
  </section>;
}

/* ---------- berries ---------- */
function Flavors({ flavors }: { flavors: Berry["flavors"] }) {
  const max = Math.max(40, ...flavors.map((entry) => entry.potency));
  return <div className="stats cp-flavors" aria-label={tr("Sabores", "Flavors")}>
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
    {generation < 2 && <p className="cp-warning">{tr("Berries só existem a partir da geração 2.", "Berries only exist from generation 2 onward.")}</p>}
    <Search value={query} onChange={setQuery} placeholder={tr("Buscar berry…", "Search Berries…")} />
    <div className="cp-grid">
      {shown.map((berry) => <button key={berry.id} type="button" className="option-card cp-card" aria-pressed={berry.item.identifier === selected}
        onClick={() => onSelect(berry.item.identifier)}>
        <img className="pixel" src={itemSprite(berry.item.identifier)} alt="" width="48" height="48" loading="lazy" />
        <strong>{label(berry.item.identifier)}</strong>
        <small>{berry.growthTime ? tr(`Cresce em ${berry.growthTime} h`, `Grows in ${berry.growthTime} h`) : "Berry"}</small>
      </button>)}
    </div>
    {!berries.data && !berries.error && <p role="status" className="t-muted small cp-status">{tr("Carregando…", "Loading…")}</p>}
    {berries.error && <p role="alert" className="empty-note">{berries.error}</p>}
  </>} detail={selected ? <ItemDetail key={selected} identifier={selected} group={group} generation={generation} /> : <Empty text={tr("Escolha uma berry para ver sabores e efeito.", "Pick a Berry to see its flavors and effect.")} />} />;
}

/* ---------- habilidades ---------- */
function Abilities({ game, group, generation, selected, onSelect }: Context) {
  const [query, setQuery] = useParam("q");
  const search = useDebounced(query);
  const filters = new URLSearchParams({ upTo: String(generation) });
  if (search.trim()) filters.set("q", search.trim());
  const abilities = usePaged<Named>(`/abilities?${filters}`);
  if (generation < 3) return <section className="card cp-detail cp-placeholder"><p className="t-muted">{tr("Habilidades só existem a partir da geração 3. Escolha um jogo mais novo.", "Abilities only exist from generation 3 onward. Pick a newer game.")}</p></section>;
  return <Layout selected={selected} list={<>
    <Search value={query} onChange={setQuery} placeholder={tr("Buscar habilidade…", "Search Abilities…")} />
    <div className="cp-rows">
      {abilities.rows.map((ability) => <button key={ability.id} type="button" className="mp-row cp-row" aria-current={ability.identifier === selected}
        onClick={() => onSelect(ability.identifier)}><strong>{label(ability.identifier)}</strong><Icon name="chevronRight" /></button>)}
    </div>
    <More done={abilities.done} loading={abilities.loading} onMore={abilities.more} count={abilities.rows.length} />
  </>} detail={selected ? <AbilityDetail key={selected} identifier={selected} game={game} group={group} generation={generation} /> : <Empty text={tr("Escolha uma habilidade para ver o efeito e quem a tem.", "Pick an Ability to see its effect and which Pokémon have it.")} />} />;
}

function AbilityDetail({ identifier, game, group, generation }: { identifier: string; game: string; group?: string; generation: number }) {
  const ability = useResource<Named & { descriptions: Text[]; descriptionPt?: string | null; pokemon: { isHidden: boolean; pokemon: Named & { species?: { generationId: number } } }[] }>(`/abilities/${identifier}`);
  if (ability.error) return <section className="card cp-detail"><p role="alert">{ability.error}</p></section>;
  if (!ability.data) return <section className="card cp-detail"><p role="status" className="t-muted">{tr("Carregando…", "Loading…")}</p></section>;
  const data = ability.data;
  const owners = data.pokemon.filter(({ pokemon }) => (pokemon.species?.generationId ?? 0) <= generation);
  return <section className="card cp-detail" aria-live="polite">
    <span className="t-label t-muted">{tr("Habilidade", "Ability")}</span>
    <h2 className="t-h2">{label(data.identifier)}</h2>
    <p className="cp-text">{portuguese(data.descriptionPt) ?? describe(data.descriptions, group, generation) ?? tr("Sem descrição registrada.", "No description available.")}</p>
    <h3 className="t-label t-muted">{tr(`Pokémon com esta habilidade (${owners.length})`, `Pokémon with this Ability (${owners.length})`)}</h3>
    <div className="cp-mons">
      {owners.map(({ pokemon, isHidden }) => <a key={pokemon.id} href={`/pokedex/${pokemon.identifier}?jogo=${game}`} className="cp-mon">
        <img src={partyIcon(pokemon.id)} alt="" width="40" height="30" loading="lazy" />
        <span>{label(pokemon.identifier)}</span>{isHidden && <small className="t-muted">{tr("oculta", "hidden")}</small>}
      </a>)}
    </div>
    <p className="t-muted small">{tr("A lista mostra as habilidades atuais de cada Pokémon; a ficha mostra como era em cada jogo.", "This list shows each Pokémon's current Abilities; the Pokédex entry shows what they were in each game.")}</p>
  </section>;
}

/* ---------- naturezas ---------- */
function Natures({ generation }: { generation: number }) {
  const natures = useResource<Named[]>("/natures");
  const stat = (id?: number) => STATS.find((entry) => entry.id === id)?.label ?? "—";
  if (generation < 3) return <section className="card cp-detail cp-placeholder"><p className="t-muted">{tr("Naturezas só existem a partir da geração 3. Escolha um jogo mais novo.", "Natures only exist from generation 3 onward. Pick a newer game.")}</p></section>;
  return <section className="card panel-pad">
    <p className="t-muted small">{tr("Cada natureza aumenta um atributo em 10% e reduz outro em 10%. As cinco neutras não mudam nada.", "Each Nature raises one stat by 10% and lowers another by 10%. The five neutral Natures change nothing.")}</p>
    <div className="table-scroll"><table className="moves cp-table">
      <thead><tr><th>{tr("Natureza", "Nature")}</th><th>{tr("Aumenta", "Raises")}</th><th>{tr("Diminui", "Lowers")}</th></tr></thead>
      <tbody>{(natures.data ?? []).map((nature) => {
        const effect = NATURES[nature.identifier];
        return <tr key={nature.id}><td><strong>{label(nature.identifier)}</strong></td>
          <td className={effect ? "cp-up" : "t-muted"}>{effect ? `↑ ${stat(effect[0])}` : tr("Neutra", "Neutral")}</td>
          <td className={effect ? "cp-down" : "t-muted"}>{effect ? `↓ ${stat(effect[1])}` : "—"}</td></tr>;
      })}</tbody>
    </table></div>
    {!natures.data && <p role="status" className="t-muted small">{tr("Carregando…", "Loading…")}</p>}
  </section>;
}
