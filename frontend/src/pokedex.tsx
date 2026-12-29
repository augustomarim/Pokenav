import { useEffect, useState } from "react";
import { useResource } from "./api";
import { nameOf, type Version } from "./catalog";
import { GameField, useGame } from "./game-context";
import { gameLabel } from "./game-picker";
import { Icon } from "./icons";
import { contextSprite } from "./sprites";
import { tr } from "./i18n";

type Kind = { identifier: string };
type Card = {
  id: number; identifier: string; dexEntries?: { number: number }[];
  pokemon: { id: number; identifier: string; types: { type: Kind }[] }[];
};
type Page = { entries: Card[]; total: number; offset: number; limit: number };

export const typeNames: Record<string, string> = {
  normal: tr("Normal", "Normal"),
  fire: tr("Fogo", "Fire"),
  water: tr("Água", "Water"),
  grass: tr("Planta", "Grass"),
  electric: tr("Elétrico", "Electric"),
  ice: tr("Gelo", "Ice"),
  fighting: tr("Lutador", "Fighting"),
  poison: tr("Veneno", "Poison"),
  ground: tr("Terra", "Ground"),
  flying: tr("Voador", "Flying"),
  psychic: tr("Psíquico", "Psychic"),
  bug: tr("Inseto", "Bug"),
  rock: tr("Pedra", "Rock"),
  ghost: tr("Fantasma", "Ghost"),
  dragon: tr("Dragão", "Dragon"),
  dark: tr("Sombrio", "Dark"),
  steel: tr("Aço", "Steel"),
  fairy: tr("Fada", "Fairy"),
};
const regionNames: Record<string, string> = { unova: "Unova", kalos: "Kalos", alola: "Alola", galar: "Galar", hisui: "Hisui", paldea: "Paldea" };
const REGION_GENERATION: Record<string, number> = { kanto: 1, johto: 2, hoenn: 3, sinnoh: 4, unova: 5, kalos: 6, alola: 7, galar: 8, hisui: 8, paldea: 9 };
const TYPE_GENERATION: Record<string, number> = { dark: 2, steel: 2, fairy: 6 };
const regionName = (identifier: string) => regionNames[identifier] ?? nameOf(identifier);
export const dexNumber = (value: number) => `${tr("Nº", "No.")} ${String(value).padStart(4, "0")}`;
const regionalNumber = (value: number) => `${tr("Nº", "No.")} ${String(value).padStart(3, "0")}`;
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
  const [shinyParam, setShinyParam] = useParam("shiny");
  const shiny = shinyParam === "1";
  const dexes = useResource<RegionalDex[]>(`/versions/${game}/pokedexes`);
  const currentDex = dexes.data?.some((entry) => entry.identifier === dex) ? dex : "";
  const [copied, setCopied] = useState(false);
  const regions = useResource<Kind[]>("/catalog/origins");
  const types = useResource<Kind[]>("/types");

  useEffect(() => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (region) params.set("regiao", region);
    if (type) params.set("tipo", type);
    if (currentDex) params.set("dex", currentDex);
    if (shiny) params.set("shiny", "1");
    params.set("jogo", game);
    history.replaceState(null, "", `/pokedex?${params}`);
  }, [query, region, type, game, currentDex, shiny]);

  const filters = new URLSearchParams({ q: query, origin: region, type, dex: currentDex, upTo: String(generation) });
  // The whole list comes in one request (the API caches it), so there is no "show more" button.
  const list = useResource<Page>(`/catalog/pokemon?${filters}&limit=all`);
  const total = list.data?.total ?? 0;
  const summary = [region && regionName(region), type && typeNames[type]].filter(Boolean).join(" + ");

  async function copyLink() {
    await navigator.clipboard.writeText(location.href);
    setCopied(true); setTimeout(() => setCopied(false), 1800);
  }

  return <main id="main" className="page">
    <header className="page-head">
      <div>
        <h1 className="t-display">Pokédex</h1>
        <p className="t-muted">{list.data ? `${total} Pokémon` : tr("Carregando…", "Loading…")}{region ? tr(` originários de ${regionName(region)}`, ` from ${regionName(region)}`) : ""}{currentDex ? tr(` na Pokédex de ${dexLabel(currentDex)}`, ` in the ${dexLabel(currentDex)} Pokédex`) : ""} · {tr("dados de Pokémon", "data from Pokémon")} {gameLabel(game)}</p>
      </div>
      <GameField label={tr("Jogo", "Game")} games={games} value={game} onChange={setGame} />
    </header>

    <section className="card filters" aria-label={tr("Filtros", "Filters")}>
      {!!dexes.data?.length && <div className="filter-row" role="group" aria-label={tr("Numeração", "Numbering")}>
        <span className="t-label t-muted filter-label">{tr("Numeração", "Numbering")}</span>
        <div className="segmented dex-mode">
          <button type="button" aria-pressed={!currentDex} onClick={() => setDex("")}>{tr("Nacional", "National")}</button>
          {dexes.data.map((entry) => <button key={entry.identifier} type="button" aria-pressed={currentDex === entry.identifier}
            onClick={() => setDex(entry.identifier)}>{dexLabel(entry.identifier)}</button>)}
        </div>
      </div>}
      <label className="search-field"><Icon name="search" />
        <input type="search" value={query} placeholder={tr("Buscar por nome ou número…", "Search by name or number…")} aria-label={tr("Buscar por nome ou número", "Search by name or number")}
          onChange={(event) => setQuery(event.target.value)} /></label>
      <Chips label={tr("Região", "Region")} value={region} onChange={setRegion}
        options={(regions.data ?? []).filter((entry) => (REGION_GENERATION[entry.identifier] ?? 0) <= generation).map((entry) => ({ value: entry.identifier, label: regionName(entry.identifier) }))} />
      <Chips label={tr("Tipo", "Type")} value={type} onChange={setType} tone
        options={(types.data ?? []).filter((entry) => (TYPE_GENERATION[entry.identifier] ?? 1) <= generation).map((entry) => ({ value: entry.identifier, label: typeNames[entry.identifier] ?? nameOf(entry.identifier) }))} />
      <div className="filters-foot">
        <strong>{list.data ? tr(`${total} resultado${total === 1 ? "" : "s"}`, `${total} result${total === 1 ? "" : "s"}`) : "…"}{summary && ` · ${summary}`}</strong>
        <span className="filters-actions">
          {(query || region || type) && <button type="button" className="btn btn-ghost"
            onClick={() => { setQuery(""); setRegion(""); setType(""); }}>{tr("Limpar filtros", "Clear filters")}</button>}
          <div className="segmented shiny-mode" role="group" aria-label={tr("Cores dos sprites", "Sprite colours")}>
            <button type="button" aria-pressed={!shiny} onClick={() => setShinyParam("")}>{tr("Normal", "Regular")}</button>
            <button type="button" aria-pressed={shiny} onClick={() => setShinyParam("1")}><Icon name="sparkle" />Shiny</button>
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => void copyLink()}>
            {copied ? tr("Link copiado", "Link copied") : tr("Copiar link do filtro", "Copy filter link")}</button>
        </span>
      </div>
    </section>

    {list.error ? <p className="empty-note" role="alert">{list.error}</p> : <>
      <div className="dex-cards">
        {!list.data && <p role="status" className="empty-note">{tr("Carregando Pokémon…", "Loading Pokémon…")}</p>}
        {list.data?.entries.map((entry) => <DexCard key={entry.id} entry={entry} game={game} shiny={shiny} />)}
      </div>
      {list.data && total === 0 && <p className="empty-note">{tr("Nenhum Pokémon encontrado com esses filtros.", "No Pokémon match these filters.")}</p>}
    </>}
  </main>;
}

function DexCard({ entry, game, shiny }: { entry: Card; game: string; shiny: boolean }) {
  const pokemon = entry.pokemon[0];
  return <a className="card dex-card" href={`/pokedex/${entry.identifier}?jogo=${game}`}>
    <span className="sprite-disc"><img src={contextSprite(pokemon?.id ?? entry.id, game, undefined, shiny)} alt="" loading="lazy" decoding="async" width="80" height="80" /></span>
    <span className="t-mono t-muted dex-no">{entry.dexEntries?.[0] ? regionalNumber(entry.dexEntries[0].number) : dexNumber(entry.id)}</span>
    <strong className="t-h3">{nameOf(entry.identifier)}</strong>
    <TypePills types={pokemon?.types ?? []} />
  </a>;
}
