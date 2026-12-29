import { ChoiceButtons } from "./choice-buttons";
import { useState } from "react";
import { useResource } from "./api";
import { tr } from "./i18n";

export type Version = {
  id: number; identifier: string; group: { identifier: string; generationId: number };
  expansionOf: string | null; expansions: { identifier: string; name: string }[];
};
type Kind = { identifier: string };
type RegionalDex = { id: number; identifier: string };
type Region = RegionalDex & { pokedexes: RegionalDex[] };
type Card = {
  id: number; identifier: string; dexEntries?: { number: number }[];
  pokemon: { id: number; identifier: string; types: { type: Kind }[] }[];
};
type Page = { entries: Card[]; total: number; offset: number; limit: number };
type TierData = { tiers: { identifier: string; singles: string | null; doubles: string | null }[] };
export type Variety = {
  id: number; identifier: string; isDefault: boolean;
  stats: { baseStat: number; stat: Kind }[];
  types: { type: Kind }[];
  abilities: { slot: number; ability: Kind & { id: number }; isHidden: boolean }[];
};
export type Species = Omit<Card, "pokemon" | "dexEntries"> & {
  pokemon: Variety[];
  entries: { language: string; text: string; version: Kind }[];
  dexEntries: { number: number; pokedex: Kind }[];
};
type Historical = Variety & {
  statHistory: { throughGenerationId: number; stat: Kind; baseStat: number }[];
  typeHistory: { throughGenerationId: number; slot: number; type: Kind }[];
  abilityHistory: { throughGenerationId: number; slot: number; ability: (Kind & { id: number }) | null; isHidden: boolean }[];
};
export type Learn = { id: number; level: number; moveId: number; move: Kind; method: Kind };
/** "firium-z--held" → "Firium Z": PokeAPI suffixes the held/bag copies of Z-Crystals. */
export const nameOf = (identifier: string) => identifier.replace(/--(held|bag)$/, "").split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
export const sprite = (id: number) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
const typeNames: Record<string, string> = {
  normal:"Normal", fire:tr("Fogo", "Fire"), water:tr("Água", "Water"), grass:tr("Planta", "Grass"), electric:tr("Elétrico", "Electric"), ice:tr("Gelo", "Ice"),
  fighting:tr("Lutador", "Fighting"), poison:tr("Veneno", "Poison"), ground:tr("Terra", "Ground"), flying:tr("Voador", "Flying"), psychic:tr("Psíquico", "Psychic"),
  bug:tr("Inseto", "Bug"), rock:tr("Pedra", "Rock"), ghost:tr("Fantasma", "Ghost"), dragon:tr("Dragão", "Dragon"), dark:tr("Sombrio", "Dark"), steel:tr("Aço", "Steel"), fairy:tr("Fada", "Fairy"),
};

export function TypeLabels({ types }: { types: { type: Kind }[] }) {
  return <div className="type-list">{types.map(({ type }) => <span className={`type-pill ${type.identifier}`} key={type.identifier}>
    {typeNames[type.identifier] ?? nameOf(type.identifier)}
  </span>)}</div>;
}

function dexLabel(identifier: string) {
  if (identifier === "original-alola") return tr("Alola · Sun e Moon", "Alola · Sun and Moon");
  if (identifier === "updated-alola") return tr("Alola · Ultra Sun e Ultra Moon", "Alola · Ultra Sun and Ultra Moon");
  return nameOf(identifier);
}

function PickerByGeneration({ games, generation, game, onGeneration, onGame }: {
  games: Version[]; generation: string; game: string;
  onGeneration: (value: string) => void; onGame: (value: string) => void;
}) {
  const generations = [...new Set(games.map((entry) => entry.group.generationId))].sort((a, b) => a - b);
  return <>
    <ChoiceButtons label={tr("Geração", "Generation")} value={generation} options={generations.map((entry) =>
      ({ value: String(entry), label: tr(`Geração ${entry}`, `Generation ${entry}`) }))} onChange={onGeneration} />
    <ChoiceButtons label={tr("Jogo", "Game")} value={game} options={games.filter((entry) => String(entry.group.generationId) === generation)
      .map((entry) => ({ value: entry.identifier, label: nameOf(entry.identifier) }))} onChange={onGame} />
  </>;
}


export function PokemonGrid({ onPick, version, doubles }: {
  onPick?: (identifier: string) => void; version?: string; doubles?: boolean;
}) {
  const [query, setQuery] = useState(() => onPick ? "" : new URLSearchParams(location.search).get("q") ?? "");
  const [mode, setMode] = useState(() => !onPick && new URLSearchParams(location.search).get("modo") === "jogo" ? "game" : "region");
  const [region, setRegion] = useState("");
  const [dex, setDex] = useState("");
  const [generation, setGeneration] = useState("7");
  const [game, setGame] = useState("sun");
  const [type, setType] = useState("");
  const [offset, setOffset] = useState(0);
  const { data: regions } = useResource<RegionalDex[]>("/catalog/origins");
  const { data: types } = useResource<Kind[]>("/types");
  const { data: versions } = useResource<Version[]>("/versions");
  const games = versions?.filter((entry) => !entry.expansionOf) ?? [];
  const gameIdentifier = version ?? game;
  const gameDexes = useResource<RegionalDex[]>(mode === "game" ? `/versions/${gameIdentifier}/pokedexes` : null);
  const selectedDex = gameDexes.data?.find((entry) => entry.identifier === dex) ?? gameDexes.data?.[0];
  const params = new URLSearchParams({
    q: query, origin: mode === "region" ? region : "", dex: mode === "game" ? selectedDex?.identifier ?? "" : "",
    type, offset: String(offset),
  });
  const result = useResource<Page>(mode === "game" && !selectedDex ? null : `/catalog/pokemon?${params}`);

  const page = result.data;
  const ids = page?.entries.flatMap((entry) => entry.pokemon[0]?.identifier ?? []) ?? [];
  const tiers = useResource<TierData>(version && ids.length
    ? `/versions/${version}/tiers?pokemon=${encodeURIComponent(ids.join(","))}` : null);
  const tierByPokemon = new Map(tiers.data?.tiers.map((entry) =>
    [entry.identifier, doubles ? entry.doubles : entry.singles]));
  return <>
    <div className="catalog-toolbar panel stack">
      <ChoiceButtons label={tr("Ver Pokédex", "View Pokédex")} value={mode}
        options={[{ value: "region", label: tr("Por região de origem", "By region of origin") }, { value: "game", label: tr("Por jogo", "By game") }]}
        onChange={(value) => { setMode(value); setOffset(0); }} />
      <label>{tr("Buscar", "Search")}<input placeholder={tr("Nome ou número", "Name or number")} value={query} onChange={(e) => { setQuery(e.target.value); setOffset(0); }} /></label>
      {mode === "region" ? <ChoiceButtons label={tr("Região de origem", "Region of origin")} value={region} className="ball-filter"
        options={[{ value: "", label: tr("Todas", "All") }, ...(regions ?? []).map((entry) =>
          ({ value: entry.identifier, label: nameOf(entry.identifier) }))]}
        onChange={(value) => { setRegion(value); setOffset(0); }} /> : <>
        {!version && <PickerByGeneration games={games} generation={generation} game={game}
          onGeneration={(value) => {
            setGeneration(value); setDex(""); setOffset(0);
            const first = games.find((entry) => String(entry.group.generationId) === value);
            if (first) setGame(first.identifier);
          }}
          onGame={(value) => { setGame(value); setDex(""); setOffset(0); }} />}
        {(gameDexes.data?.length ?? 0) > 1 && <ChoiceButtons label={tr("Pokédex do jogo", "Game Pokédex")}
          value={selectedDex?.identifier ?? ""} options={(gameDexes.data ?? []).map((entry) =>
            ({ value: entry.identifier, label: dexLabel(entry.identifier) }))}
          onChange={(value) => { setDex(value); setOffset(0); }} />}
      </>}
      <ChoiceButtons label={tr("Tipo", "Type")} value={type} className="ball-filter"
        options={[{ value: "", label: tr("Todos", "All") }, ...(types ?? []).map((entry) =>
          ({ value: entry.identifier, label: typeNames[entry.identifier] ?? nameOf(entry.identifier) }))]}
        onChange={(value) => { setType(value); setOffset(0); }} />
    </div>
    {mode === "game" && !selectedDex
      ? <p role={gameDexes.error ? "alert" : "status"}>{gameDexes.error ??
        (gameDexes.data ? tr("Esse jogo não tem Pokédex cadastrada no acervo.", "This game has no Pokédex in the catalog.") : tr("Carregando Pokédex do jogo…", "Loading the game's Pokédex…"))}</p>
      : result.error ? <p className="error" role="alert">{result.error}</p> : !page ? <p role="status">{tr("Carregando Pokémon…", "Loading Pokémon…")}</p> : <>
      <div className="result-count">{page.total} Pokémon {mode === "region" && region ? tr(`· Originários de ${nameOf(region)}`, `· Native to ${nameOf(region)}`) : mode === "game" && selectedDex ? `· ${dexLabel(selectedDex.identifier)}` : ""}</div>
      <div className="dex-grid">
        {page.entries.map((entry) => {
          const pokemon = entry.pokemon[0];
          const tier = pokemon && tierByPokemon.get(pokemon.identifier);
          const content = <>
            <span className="card-number">#{String(entry.dexEntries?.[0]?.number ?? entry.id).padStart(3, "0")}</span>
            {tier && <span className="tier">{tier}</span>}
            <img loading="lazy" src={sprite(pokemon?.id ?? entry.id)} alt="" width="78" height="78" />
            <strong>{nameOf(entry.identifier)}</strong>
            <TypeLabels types={pokemon?.types ?? []} />
          </>;
          return onPick ? <button className="monster" key={entry.id} onClick={() => onPick(entry.identifier)}>{content}</button>
            : <a className="monster" key={entry.id} href={`/pokedex/${entry.identifier}`}>{content}</a>;
        })}
      </div>
      {!page.entries.length && <p>{tr("Nenhum Pokémon encontrado com esses filtros.", "No Pokémon match these filters.")}</p>}
      {page.total > page.limit && <nav className="pager" aria-label={tr("Páginas da Pokédex", "Pokédex pages")}>
        <button className="secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - page.limit))}>{tr("Anterior", "Previous")}</button>
        <span>{Math.floor(offset / page.limit) + 1} {tr("de", "of")} {Math.ceil(page.total / page.limit)}</span>
        <button className="secondary" disabled={offset + page.limit >= page.total} onClick={() => setOffset(offset + page.limit)}>{tr("Próxima", "Next")}</button>
      </nav>}
    </>}
  </>;
}

export function DexDetail({ identifier }: { identifier: string }) {
  const { data, error } = useResource<Species>(`/pokemon/${encodeURIComponent(identifier)}`);
  const { data: versions } = useResource<Version[]>("/versions");
  const [version, setVersion] = useState("scarlet");
  const [generation, setGeneration] = useState("9");
  const [selected, setSelected] = useState("");
  const variety = data?.pokemon.find((entry) => entry.identifier === selected) ?? data?.pokemon[0];
  const learned = useResource<Learn[]>(variety && `/pokemon/${variety.identifier}/learnset/${version}` || null);
  const history = useResource<Historical>(variety ? "/pokemon/" + variety.identifier + "/history" : null);
  const currentGeneration = Number(generation);
  const pastStats = history.data?.statHistory.filter((entry) => entry.throughGenerationId >= currentGeneration) ?? [];
  const visibleStats = new Map(variety?.stats.map((entry) => [entry.stat.identifier, entry]));
  const historicalStats = new Set<string>();
  for (const entry of pastStats) {
    if (historicalStats.has(entry.stat.identifier)) continue;
    historicalStats.add(entry.stat.identifier);
    visibleStats.set(entry.stat.identifier, entry);
  }
  if (currentGeneration === 1 && visibleStats.has("special")) {
    visibleStats.delete("special-attack");
    visibleStats.delete("special-defense");
  }

  const pastTypes = history.data?.typeHistory.filter((entry) => entry.throughGenerationId >= currentGeneration) ?? [];
  const visibleTypes = pastTypes.length
    ? pastTypes.filter((entry) => entry.throughGenerationId === pastTypes[0].throughGenerationId)
    : variety?.types ?? [];
  const visibleAbilities = new Map(variety?.abilities.map((entry) =>
    [entry.slot, entry.ability as (Kind & { id: number }) | null]));
  const historicalAbilitySlots = new Set<number>();
  for (const entry of history.data?.abilityHistory ?? []) {
    if (entry.throughGenerationId < currentGeneration || historicalAbilitySlots.has(entry.slot)) continue;
    historicalAbilitySlots.add(entry.slot);
    visibleAbilities.set(entry.slot, entry.ability);
  }
  const entries = data?.entries.filter((entry) => entry.version.identifier === version) ?? [];
  const text = entries.find((entry) => entry.language === "pt-br" || entry.language === "pt") ??
    entries.find((entry) => entry.language === "en") ?? entries[0];
  if (error) return <p role="alert" className="error">{error}</p>;
  if (!data || !variety) return <p role="status">{tr("Carregando ficha…", "Loading Pokémon page…")}</p>;
  return <>
    <a className="back-link" href="/pokedex">← Pokédex</a>
    <div className="detail-hero panel">
      <img src={sprite(variety.id)} alt="" width="144" height="144" />
      <div><span className="eyebrow">#{String(data.id).padStart(3, "0")}</span>
      <h1>{nameOf(data.identifier)}</h1><TypeLabels types={visibleTypes} /></div>
    </div>
    <section className="panel stack detail-context" aria-label={tr("Contexto da ficha", "Page context")}>
      <PickerByGeneration games={versions?.filter((entry) => !entry.expansionOf) ?? []}
        generation={generation} game={version}
        onGeneration={(value) => {
          setGeneration(value);
          const first = versions?.find((entry) => !entry.expansionOf && String(entry.group.generationId) === value);
          if (first) setVersion(first.identifier);
        }} onGame={setVersion} />
      {data.pokemon.length > 1 && <ChoiceButtons label={tr("Variedade", "Variety")} value={variety.identifier}
        options={data.pokemon.map((entry) => ({ value: entry.identifier, label: nameOf(entry.identifier) }))}
        onChange={setSelected} />}
    </section>
    <div className="detail-grid">
      <section className="panel stack"><h2>{tr("Entrada da Pokédex", "Pokédex entry")}</h2>
        <p>{text ? text.text.replace(/[\r\n\f]+/g, " ") : tr("Sem texto cadastrado para o jogo escolhido.", "No text available for the chosen game.")}</p>
        <h2>{tr("Numeração regional", "Regional numbers")}</h2>
        <div className="type-list">{data.dexEntries.map((dex) => <span className="tag" key={dex.pokedex.identifier}>
          {nameOf(dex.pokedex.identifier)} #{dex.number}</span>)}</div>
      </section>
      <section className="panel stack"><h2>{tr("Atributos base", "Base stats")}</h2><p className="muted">{tr(`Geração ${generation} · histórico disponível na PokéAPI`, `Generation ${generation} · history from PokéAPI`)}</p>
        {[...visibleStats.values()].map(({ stat, baseStat }) => <div key={stat.identifier} className="stat-line">
          <span>{nameOf(stat.identifier)}</span><meter max="255" value={baseStat} /> <strong>{baseStat}</strong></div>)}
        <h2>{tr("Habilidades", "Abilities")}</h2>{currentGeneration < 3 ? <p>{tr("Este jogo ainda não tem habilidades.", "This game has no abilities yet.")}</p> : <div className="type-list">{[...visibleAbilities.values()].filter((ability) => ability !== null).map((ability) =>
          <span className="tag" key={ability.id}>{nameOf(ability.identifier)}</span>)}</div>}
      </section>
    </div>
    <section className="panel stack"><h2>{tr("Golpes", "Moves")} · {nameOf(version)}</h2>
      {learned.error ? <p className="error">{learned.error}</p> : !learned.data ? <p>{tr("Carregando golpes…", "Loading moves…")}</p>
        : !learned.data.length ? <p>{tr("Sem golpes cadastrados para essa combinação.", "No moves available for this combination.")}</p>
        : <div className="table-wrap"><table><thead><tr><th>{tr("Golpe", "Move")}</th><th>{tr("Método", "Method")}</th><th>{tr("Nível", "Level")}</th></tr></thead>
          <tbody>{learned.data.map((entry) => <tr key={entry.id}><td>{nameOf(entry.move.identifier)}</td>
            <td>{nameOf(entry.method.identifier)}</td><td>{entry.level || "—"}</td></tr>)}</tbody></table></div>}
    </section>
  </>;
}

