import { useEffect, useState } from "react";
import { useResource } from "./api";
import { nameOf, type Version } from "./catalog";
import { GameField, useGame } from "./game-context";
import { gameLabel } from "./game-picker";
import { Icon } from "./icons";
import { homeRender } from "./sprites";

type Kind = { identifier: string };
type Card = {
  id: number; identifier: string; dexEntries?: { number: number }[];
  pokemon: { id: number; identifier: string; types: { type: Kind }[] }[];
};
type Page = { entries: Card[]; total: number; offset: number; limit: number };

export const typeNames: Record<string, string> = {
  normal: "Normal", fire: "Fogo", water: "Água", grass: "Planta", electric: "Elétrico", ice: "Gelo",
  fighting: "Lutador", poison: "Veneno", ground: "Terra", flying: "Voador", psychic: "Psíquico",
  bug: "Inseto", rock: "Pedra", ghost: "Fantasma", dragon: "Dragão", dark: "Sombrio", steel: "Aço", fairy: "Fada",
};
const regionNames: Record<string, string> = { unova: "Unova", kalos: "Kalos", alola: "Alola", galar: "Galar", hisui: "Hisui", paldea: "Paldea" };
const REGION_GENERATION: Record<string, number> = { kanto: 1, johto: 2, hoenn: 3, sinnoh: 4, unova: 5, kalos: 6, alola: 7, galar: 8, hisui: 8, paldea: 9 };
const TYPE_GENERATION: Record<string, number> = { dark: 2, steel: 2, fairy: 6 };
const regionName = (identifier: string) => regionNames[identifier] ?? nameOf(identifier);
export const dexNumber = (value: number) => `Nº ${String(value).padStart(4, "0")}`;
const regionalNumber = (value: number) => `Nº ${String(value).padStart(3, "0")}`;
type RegionalDex = { id: number; identifier: string };
/** "updated-alola" → "Alola", "isle-of-armor" → "Isle Of Armor". */
export const dexLabel = (identifier: string) =>
  nameOf(identifier.replace(/^(original|updated|extended|letsgo)-/, "").replace(/-(central|coastal|mountain)$/, " $1"));

export function TypePills({ types }: { types: { type: Kind }[] }) {
  return <span className="type-pills">{types.map(({ type }) =>
    <span key={type.identifier} className={`type-pill ${type.identifier}`}>{typeNames[type.identifier] ?? nameOf(type.identifier)}</span>)}</span>;
}

export function BallIcon({ active }: { active: boolean }) {
  return <svg className="ball-icon" viewBox="0 0 20 20" aria-hidden="true">
    <circle cx="10" cy="10" r="8.5" fill={active ? "#fff" : "none"} stroke="currentColor" strokeWidth="1.5" />
    {active && <path d="M1.5 10a8.5 8.5 0 0 1 17 0z" fill="#D22B3F" />}
    <path d="M1.5 10h5.5M13 10h5.5" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="10" cy="10" r="2.6" fill={active ? "#fff" : "none"} stroke="currentColor" strokeWidth="1.5" />
  </svg>;
}

function Chips({ label, value, options, onChange, tone }: {
  label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void; tone?: boolean;
}) {
  return <div className="filter-row" role="group" aria-label={label}>
    <span className="t-label t-muted filter-label">{label}</span>
    <div className="chips">
      {options.map((option) => <button key={option.value} type="button" className={`chip${tone ? ` type-chip ${option.value}` : ""}`} aria-pressed={value === option.value}
        onClick={() => onChange(value === option.value ? "" : option.value)}>
        <BallIcon active={value === option.value} />{option.label}</button>)}
    </div>
  </div>;
}

function useParam(name: string) {
  return useState(() => new URLSearchParams(location.search).get(name) ?? "");
}

export function PokedexPage() {
  const { game, setGame, games, version, generation } = useGame();
  const [query, setQuery] = useParam("q");
  const [region, setRegion] = useParam("regiao");
  const [type, setType] = useParam("tipo");
  const [dex, setDex] = useParam("dex");
  const dexes = useResource<RegionalDex[]>(`/versions/${game}/pokedexes`);
  const currentDex = dexes.data?.some((entry) => entry.identifier === dex) ? dex : "";
  const [pages, setPages] = useState(1);
  const [copied, setCopied] = useState(false);
  const regions = useResource<Kind[]>("/catalog/origins");
  const types = useResource<Kind[]>("/types");

  useEffect(() => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (region) params.set("regiao", region);
    if (type) params.set("tipo", type);
    if (currentDex) params.set("dex", currentDex);
    params.set("jogo", game);
    history.replaceState(null, "", `/pokedex?${params}`);
    setPages(1);
  }, [query, region, type, game, currentDex]);

  const filters = new URLSearchParams({ q: query, origin: region, type, dex: currentDex, upTo: String(generation) });
  const firstPage = useResource<Page>(`/catalog/pokemon?${filters}&offset=0`);
  const total = firstPage.data?.total ?? 0;
  const summary = [region && regionName(region), type && typeNames[type]].filter(Boolean).join(" + ");

  async function copyLink() {
    await navigator.clipboard.writeText(location.href);
    setCopied(true); setTimeout(() => setCopied(false), 1800);
  }

  return <main id="main" className="page">
    <header className="page-head">
      <div>
        <h1 className="t-display">Pokédex</h1>
        <p className="t-muted">{firstPage.data ? `${total} Pokémon` : "Carregando…"}{region ? ` originários de ${regionName(region)}` : ""}{currentDex ? ` na Pokédex de ${dexLabel(currentDex)}` : ""} · dados de Pokémon {gameLabel(game)}</p>
      </div>
      <GameField label="Jogo" games={games} value={game} onChange={setGame} />
    </header>

    <section className="card filters" aria-label="Filtros">
      {!!dexes.data?.length && <div className="filter-row" role="group" aria-label="Numeração">
        <span className="t-label t-muted filter-label">Numeração</span>
        <div className="segmented dex-mode">
          <button type="button" aria-pressed={!currentDex} onClick={() => setDex("")}>Nacional</button>
          {dexes.data.map((entry) => <button key={entry.identifier} type="button" aria-pressed={currentDex === entry.identifier}
            onClick={() => setDex(entry.identifier)}>{dexLabel(entry.identifier)}</button>)}
        </div>
      </div>}
      <label className="search-field"><Icon name="search" />
        <input type="search" value={query} placeholder="Buscar por nome ou número…" aria-label="Buscar por nome ou número"
          onChange={(event) => setQuery(event.target.value)} /></label>
      <Chips label="Região" value={region} onChange={setRegion}
        options={(regions.data ?? []).filter((entry) => (REGION_GENERATION[entry.identifier] ?? 0) <= generation).map((entry) => ({ value: entry.identifier, label: regionName(entry.identifier) }))} />
      <Chips label="Tipo" value={type} onChange={setType} tone
        options={(types.data ?? []).filter((entry) => (TYPE_GENERATION[entry.identifier] ?? 1) <= generation).map((entry) => ({ value: entry.identifier, label: typeNames[entry.identifier] ?? nameOf(entry.identifier) }))} />
      <div className="filters-foot">
        <strong>{firstPage.data ? `${total} resultado${total === 1 ? "" : "s"}` : "…"}{summary && ` · ${summary}`}</strong>
        <span className="filters-actions">
          {(query || region || type) && <button type="button" className="btn btn-ghost"
            onClick={() => { setQuery(""); setRegion(""); setType(""); }}>Limpar filtros</button>}
          <button type="button" className="btn btn-secondary" onClick={() => void copyLink()}>
            {copied ? "Link copiado" : "Copiar link do filtro"}</button>
        </span>
      </div>
    </section>

    {firstPage.error ? <p className="empty-note" role="alert">{firstPage.error}</p> : <>
      <div className="dex-cards">
        {Array.from({ length: pages }, (_, index) => <GridPage key={index} filters={filters.toString()} offset={index * 50}
          game={game} version={version} generation={generation} />)}
      </div>
      {firstPage.data && total === 0 && <p className="empty-note">Nenhum Pokémon encontrado com esses filtros.</p>}
      {firstPage.data && pages * 50 < total && <div className="more">
        <button type="button" className="btn btn-secondary" onClick={() => setPages(pages + 1)}>Mostrar mais</button></div>}
    </>}
  </main>;
}

function GridPage({ filters, offset, game, generation }: {
  filters: string; offset: number; game: string; version?: Version; generation: number;
}) {
  const page = useResource<Page>(`/catalog/pokemon?${filters}&offset=${offset}`);
  if (!page.data) return offset ? <p role="status" className="empty-note">Carregando…</p> : null;
  return <>{page.data.entries.map((entry) => {
    const pokemon = entry.pokemon[0];
    return <a key={entry.id} className="card dex-card" href={`/pokedex/${entry.identifier}?jogo=${game}`}>
      <span className="sprite-disc"><img src={homeRender(pokemon?.id ?? entry.id)} alt="" loading="lazy" width="80" height="80" /></span>
      <span className="t-mono t-muted dex-no">{entry.dexEntries?.[0] ? regionalNumber(entry.dexEntries[0].number) : dexNumber(entry.id)}</span>
      <strong className="t-h3">{nameOf(entry.identifier)}</strong>
      <TypePills types={pokemon?.types ?? []} />
    </a>;
  })}</>;
}
