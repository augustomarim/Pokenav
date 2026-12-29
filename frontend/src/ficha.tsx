import { useRef, useState, type FocusEvent, type MouseEvent } from "react";
import { useResource } from "./api";
import { nameOf, type Species } from "./catalog";
import { GameField, useGame } from "./game-context";
import { gameLabel } from "./game-picker";
import { Icon } from "./icons";
import { dexNumber, TypePills } from "./pokedex";
import {
  contextSprite, cryUrl, gameSprite, hasPixelSprites, hasShinyPixel, homeRender, latestCryUrl, showdownAnimated, type SpriteStyle,
} from "./sprites";
import { CATEGORY_NAMES, describe, portuguese, type Text } from "./texts";
import { tr } from "./i18n";

type Kind = { identifier: string };
type Stage = { id: number; identifier: string; pokemon: { id: number; types: { type: Kind }[] }[]; evolutions?: Stage[] };
type FullSpecies = Species & { chain: Stage | null };
type Historical = {
  statHistory: { throughGenerationId: number; stat: Kind; baseStat: number }[];
  typeHistory: { throughGenerationId: number; slot: number; type: Kind }[];
  abilityHistory: { throughGenerationId: number; slot: number; ability: (Kind & { id: number }) | null; isHidden: boolean }[];
};
type Move = { identifier: string; power: number | null; accuracy: number | null; pp: number | null; type: Kind };
type Learn = { id: number; level: number; move: Move; method: Kind; category: "Physical" | "Special" | "Status" | null };
type AbilityInfo = { descriptions: { language: string; text: string }[]; descriptionPt?: string | null };

const statNames: Record<string, string> = {
  hp: "HP", attack: tr("Ataque", "Attack"), defense: tr("Defesa", "Defense"), "special-attack": tr("Atq. Especial", "Sp. Atk"),
  "special-defense": tr("Def. Especial", "Sp. Def"), speed: tr("Velocidade", "Speed"), special: tr("Especial", "Special"),
};
const methods = [
  { id: "level-up", label: tr("Por nível", "Level up") }, { id: "machine", label: tr("MT / MO", "TM / HM") },
  { id: "egg", label: tr("Ovo", "Egg") }, { id: "tutor", label: "Tutor" },
];
const categoryNames = { Physical: tr("Físico", "Physical"), Special: tr("Especial", "Special"), Status: "Status" };

/** First generation where a form family exists in the games (by identifier suffix). */
const FORM_DEBUT: [RegExp, number][] = [
  [/-mega(-[xy])?$/, 6], [/-primal$/, 6], [/-alola$/, 7], [/-galar$/, 8], [/-gmax$/, 8], [/-hisui$/, 8], [/-paldea/, 9],
];
export const formDebut = (identifier: string) => FORM_DEBUT.find(([pattern]) => pattern.test(identifier))?.[1] ?? 0;

export function pickText<T extends { language: string }>(list: T[]) {
  const reversed = [...list].reverse();
  return reversed.find((entry) => entry.language === "pt-br" || entry.language === "pt")
    ?? reversed.find((entry) => entry.language === "en") ?? reversed[0];
}

export function CategoryIcon({ category }: { category: Learn["category"] }) {
  if (!category) return <span className="t-muted">—</span>;
  return <span className={`category ${category.toLowerCase()}`} title={categoryNames[category]} aria-label={categoryNames[category]}>
    <svg viewBox="0 0 16 16" aria-hidden="true">
      {category === "Physical" && <path d="M8 1.5l1.3 3.4 3.3-1.6-1.6 3.3 3.5 1.4-3.5 1.4 1.6 3.3-3.3-1.6L8 14.5l-1.3-3.4-3.3 1.6 1.6-3.3L1.5 8l3.5-1.4-1.6-3.3 3.3 1.6z" fill="currentColor" />}
      {category === "Special" && <><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" strokeWidth="1.6" /></>}
      {category === "Status" && <><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M8 2a6 6 0 0 1 0 12z" fill="currentColor" /></>}
    </svg>
  </span>;
}

function Viewer({ pokemonId, game, generation }: { pokemonId: number; game: string; generation: number }) {
  const pixel = hasPixelSprites(game, generation);
  const [style, setStyle] = useState<SpriteStyle>("home");
  const [back, setBack] = useState(false);
  const [shinyChoice, setShiny] = useState(false);
  const current = !pixel && style === "pixel" ? "home" : style;
  const canBack = current !== "home";
  // Generation 1 games had no shiny Pokémon, so their pixel sprites only come in the normal colours.
  const canShiny = current !== "pixel" || hasShinyPixel(generation);
  const shiny = shinyChoice && canShiny;
  const src = current === "pixel" ? gameSprite(pokemonId, game, generation, back && canBack, shiny)
    : current === "home" ? homeRender(pokemonId, shiny) : showdownAnimated(pokemonId, back && canBack, shiny);
  const audio = useRef<HTMLAudioElement | null>(null);
  function playCry() {
    audio.current?.pause();
    const sound = new Audio(cryUrl(pokemonId, generation));
    sound.onerror = () => { if (!sound.src.endsWith(latestCryUrl(pokemonId))) { sound.src = latestCryUrl(pokemonId); void sound.play(); } };
    audio.current = sound;
    void sound.play().catch(() => undefined);
  }
  return <div className="viewer">
    <div className={`viewer-disc ${current}`}><img key={src} src={src} alt="" /></div>
    <div className="viewer-controls">
      <div className="segmented" role="group" aria-label={tr("Estilo do sprite", "Sprite style")}>
        <button type="button" aria-pressed={current === "home"} onClick={() => setStyle("home")}>HOME 3D</button>
        <button type="button" aria-pressed={current === "pixel"} disabled={!pixel}
          title={pixel ? undefined : tr("Este jogo não tem sprites em pixel", "This game has no pixel sprites")} onClick={() => setStyle("pixel")}>Pixel</button>
        <button type="button" aria-pressed={current === "animated"} onClick={() => setStyle("animated")}>{tr("Animado", "Animated")}</button>
      </div>
      <div className="segmented" role="group" aria-label={tr("Lado", "Side")}>
        <button type="button" aria-pressed={!back || !canBack} onClick={() => setBack(false)}>{tr("Frente", "Front")}</button>
        <button type="button" aria-pressed={back && canBack} disabled={!canBack} onClick={() => setBack(true)}>{tr("Costas", "Back")}</button>
      </div>
      <div className="segmented" role="group" aria-label={tr("Cores", "Colours")}>
        <button type="button" aria-pressed={!shiny} onClick={() => setShiny(false)}>{tr("Normal", "Regular")}</button>
        <button type="button" aria-pressed={shiny} disabled={!canShiny}
          title={canShiny ? undefined : tr("Não existiam Pokémon shiny na 1ª geração", "There were no shiny Pokémon in generation 1")} onClick={() => setShiny(true)}>Shiny</button>
      </div>
    </div>
    <div className="cry-row">
      <button type="button" className="btn btn-soft" onClick={playCry}><Icon name="sound" />{tr("Ouvir grito", "Play cry")}</button>
      <small className="t-muted">{generation <= 5 ? tr(`Grito clássico · Ger. ${generation}`, `Classic cry · Gen ${generation}`) : tr("Grito atual", "Current cry")}</small>
    </div>
  </div>;
}

function AbilityRow({ identifier, hidden }: { identifier: string; hidden: boolean }) {
  const info = useResource<AbilityInfo>(`/abilities/${identifier}`);
  const text = info.data && (portuguese(info.data.descriptionPt) ?? pickText(info.data.descriptions)?.text);
  return <div className="ability">
    <strong>{nameOf(identifier)}{hidden && <span className="t-muted"> · {tr("oculta", "hidden")}</span>}</strong>
    <small className="t-muted">{text ?? (info.error ? tr("Sem descrição.", "No description.") : "…")}</small>
  </div>;
}

function Evolution({ chain, current, game, generation }: { chain: Stage; current: number; game: string; generation: number }) {
  const columns: Stage[][] = [[chain]];
  while (columns.at(-1)!.some((stage) => stage.evolutions?.length)) columns.push(columns.at(-1)!.flatMap((stage) => stage.evolutions ?? []));
  return <div className="evolution">
    {columns.map((column, index) => <div className="evo-step" key={index}>
      {index > 0 && <Icon name="chevronRight" className="icon evo-arrow" />}
      <div className="evo-column">
        {column.map((stage) => {
          const pokemon = stage.pokemon[0];
          return <a key={stage.id} href={`/pokedex/${stage.identifier}?jogo=${game}`} className="evo-card"
            aria-current={stage.id === current ? "page" : undefined}>
            <span className="sprite-disc sm"><img src={contextSprite(pokemon?.id ?? stage.id, game, generation)} alt="" loading="lazy" /></span>
            <span className="t-mono t-muted dex-no">{dexNumber(stage.id)}</span>
            <strong className="t-h3">{nameOf(stage.identifier)}</strong>
            <TypePills types={pokemon?.types ?? []} />
          </a>;
        })}
      </div>
    </div>)}
  </div>;
}

type FullMove = Move & { generationId: number; priority: number; descriptions: Text[]; descriptionPt?: string | null };

/** Move name in the learnset: opens the move in the Compêndio; hovering (or focusing) shows a summary card. */
function MoveLink({ identifier, game, category }: { identifier: string; game: string; category: Learn["category"] }) {
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  function show(event: MouseEvent<HTMLAnchorElement> | FocusEvent<HTMLAnchorElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAnchor(rect), 200);
  }
  function hide() { clearTimeout(timer.current); setAnchor(null); }
  return <>
    <a className="move-link" href={`/compendio/golpes?sel=${identifier}&jogo=${game}`}
      onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}><strong>{nameOf(identifier)}</strong></a>
    {anchor && <MovePopover identifier={identifier} category={category} anchor={anchor} />}
  </>;
}

function MovePopover({ identifier, category, anchor }: { identifier: string; category: Learn["category"]; anchor: DOMRect }) {
  const { version, generation } = useGame();
  const move = useResource<FullMove>(`/moves/${identifier}`);
  // Fixed to the viewport so the scrolling table does not clip it; flips above the name near the bottom.
  const below = anchor.bottom + 230 < innerHeight;
  const style = { left: Math.max(8, Math.min(anchor.left, innerWidth - 328)), ...(below ? { top: anchor.bottom + 6 } : { bottom: innerHeight - anchor.top + 6 }) };
  const data = move.data;
  return <div className="card move-popover" role="tooltip" style={style}>
    <strong className="t-h3">{nameOf(identifier)}</strong>
    {!data ? <p className="t-muted small">{move.error ?? tr("Carregando…", "Loading…")}</p> : <>
      <div className="cp-badges"><TypePills types={[{ type: data.type }]} /><CategoryIcon category={category} />
        {category && <span className="t-muted small">{CATEGORY_NAMES[category]}</span>}</div>
      <p className="small">{portuguese(data.descriptionPt) ?? describe(data.descriptions, version?.group.identifier, generation) ?? tr("Sem descrição registrada.", "No description available.")}</p>
      <div className="move-popover-stats t-mono small">
        <span><small className="t-label t-muted">{tr("Poder", "Power")}</small>{data.power ?? "—"}</span>
        <span><small className="t-label t-muted">{tr("Precisão", "Accuracy")}</small>{data.accuracy ? `${data.accuracy}%` : "—"}</span>
        <span><small className="t-label t-muted">PP</small>{data.pp ?? "—"}</span>
        <span><small className="t-label t-muted">{tr("Prioridade", "Priority")}</small>{data.priority > 0 ? `+${data.priority}` : data.priority}</span>
      </div>
      <small className="t-muted">{tr("Clique para abrir no Compêndio", "Click to open in the Compendium")}</small>
    </>}
  </div>;
}

export function FichaPage({ identifier }: { identifier: string }) {
  const { game, setGame, games, generation } = useGame();
  const { data, error } = useResource<FullSpecies>(`/pokemon/${encodeURIComponent(identifier)}`);
  const [selected, setSelected] = useState("");
  const [method, setMethod] = useState("level-up");
  const variety = data?.pokemon.find((entry) => entry.identifier === selected) ?? data?.pokemon[0];
  const history = useResource<Historical>(variety ? `/pokemon/${variety.identifier}/history` : null);
  const learned = useResource<Learn[]>(variety ? `/pokemon/${variety.identifier}/learnset/${game}` : null);
  const gameDexes = useResource<{ identifier: string; region: Kind | null }[]>(`/versions/${game}/pokedexes`);

  if (error) return <p role="alert" className="empty-note">{error}</p>;
  if (!data || !variety) return <p role="status" className="empty-note">{tr("Carregando ficha…", "Loading entry…")}</p>;

  const pastStats = history.data?.statHistory.filter((entry) => entry.throughGenerationId >= generation) ?? [];
  const stats = new Map(variety.stats.map((entry) => [entry.stat.identifier, entry.baseStat]));
  const seenStats = new Set<string>();
  for (const entry of pastStats) {
    if (seenStats.has(entry.stat.identifier)) continue;
    seenStats.add(entry.stat.identifier); stats.set(entry.stat.identifier, entry.baseStat);
  }
  if (generation === 1 && stats.has("special")) { stats.delete("special-attack"); stats.delete("special-defense"); }
  else stats.delete("special");
  const total = [...stats.values()].reduce((sum, value) => sum + value, 0);

  const pastTypes = history.data?.typeHistory.filter((entry) => entry.throughGenerationId >= generation) ?? [];
  const types = pastTypes.length ? pastTypes.filter((entry) => entry.throughGenerationId === pastTypes[0].throughGenerationId) : variety.types;

  const abilities = new Map(variety.abilities.map((entry) => [entry.slot, { ability: entry.ability as Kind | null, hidden: entry.isHidden }]));
  const seenSlots = new Set<number>();
  for (const entry of history.data?.abilityHistory ?? []) {
    if (entry.throughGenerationId < generation || seenSlots.has(entry.slot)) continue;
    seenSlots.add(entry.slot); abilities.set(entry.slot, { ability: entry.ability, hidden: entry.isHidden });
  }
  const shownAbilities = [...abilities.values()].filter((entry) => entry.ability && !(entry.hidden && generation < 5));
  const hasHidden = [...abilities.values()].some((entry) => entry.hidden && entry.ability);

  const regionalDex = gameDexes.data?.map((dex) => data.dexEntries.find((entry) => entry.pokedex.identifier === dex.identifier)).find(Boolean);
  const entries = data.entries.filter((entry) => entry.version.identifier === game);
  const flavor = pickText(entries)?.text.replace(/[\r\n\f]+/g, " ");
  // The same move can come back once per version group (e.g. Ruby and Sapphire rows): keep one per level.
  const seen = new Set<string>();
  const moves = (learned.data ?? []).filter((entry) => entry.method.identifier === method)
    .filter((entry) => {
      const key = `${entry.move.identifier}:${method === "level-up" ? entry.level : ""}`;
      if (seen.has(key)) return false;
      seen.add(key); return true;
    })
    .sort((a, b) => method === "level-up" ? a.level - b.level : a.move.identifier.localeCompare(b.move.identifier));

  return <main id="main" className="page">
    <div className="page-head">
      <a className="back-link" href={`/pokedex?jogo=${game}`}>← Pokédex</a>
      <GameField label={tr("Contexto do jogo", "Game context")} games={games} value={game} onChange={setGame} />
    </div>
    <div className="ficha">
      <div className="ficha-side">
        <section className="card identity">
          <Viewer key={`${variety.id}-${game}`} pokemonId={variety.id} game={game} generation={generation} />
          <span className="t-mono t-muted">{dexNumber(data.id)}{regionalDex && ` · ${nameOf(regionalDex.pokedex.identifier)} ${tr("Nº", "No.")} ${String(regionalDex.number).padStart(3, "0")}`}</span>
          <h1 className="t-display">{nameOf(data.identifier)}</h1>
          <TypePills types={types} />
          {data.pokemon.length > 1 && <div className="chips center" role="group" aria-label={tr("Formas", "Forms")}>
            {data.pokemon.map((entry) => {
              const missing = formDebut(entry.identifier) > generation;
              return <button key={entry.identifier} type="button" className="chip" aria-pressed={entry.identifier === variety.identifier}
                disabled={missing} title={missing ? `Não existe em Pokémon ${gameLabel(game)}` : undefined}
                onClick={() => setSelected(entry.identifier)}>{entry.isDefault ? "Normal" : nameOf(entry.identifier.replace(`${data.identifier}-`, ""))}</button>;
            })}
          </div>}
          {data.pokemon.some((entry) => formDebut(entry.identifier) > generation) &&
            <small className="t-muted">{tr("Formas apagadas não existem em Pokémon", "Greyed-out forms do not exist in Pokémon")} {gameLabel(game)}.</small>}
          <p className="flavor">{flavor ?? `Sem texto da Pokédex em Pokémon ${gameLabel(game)}.`}</p>
        </section>
        <section className="card panel-pad">
          <h2 className="t-h3">{tr("Habilidades", "Abilities")}</h2>
          {generation < 3 ? <p className="t-muted">{tr("Habilidades só existem a partir da geração 3.", "Abilities only exist from generation 3 onwards.")}</p>
            : shownAbilities.map((entry) => <AbilityRow key={entry.ability!.identifier} identifier={entry.ability!.identifier} hidden={entry.hidden} />)}
          {generation >= 3 && generation < 5 && hasHidden && <p className="t-muted small">{tr("A habilidade oculta só aparece a partir de Black e White.", "Hidden abilities only appear from Black and White onwards.")}</p>}
        </section>
      </div>
      <div className="ficha-main">
        <section className="card panel-pad">
          <div className="row-between"><h2 className="t-h3">{tr("Atributos base", "Base stats")}</h2><span className="t-mono t-muted">Total {total}</span></div>
          <div className="stats">
            {[...stats.entries()].map(([stat, value]) => <div className="stat" key={stat}>
              <span className="t-muted">{statNames[stat] ?? nameOf(stat)}</span><span className="t-mono">{value}</span>
              <span className="bar"><span style={{ width: `${Math.min(100, value / 2)}%` }} /></span>
            </div>)}
          </div>
        </section>
        {data.chain && (data.chain.evolutions?.length ?? 0) > 0 && <section className="card panel-pad">
          <h2 className="t-h3">{tr("Evolução", "Evolution")}</h2>
          <Evolution chain={data.chain} current={data.id} game={game} generation={generation} />
        </section>}
        <section className="card panel-pad">
          <div className="row-between wrap">
            <h2 className="t-h3">{tr("Golpes em", "Moves in")} {gameLabel(game)}</h2>
            <div className="tabs" role="tablist">
              {methods.map((entry) => <button key={entry.id} type="button" role="tab" aria-selected={method === entry.id}
                onClick={() => setMethod(entry.id)}>{entry.label}</button>)}
            </div>
          </div>
          {learned.error ? <p className="t-muted" role="alert">{learned.error}</p> : !learned.data ? <p className="t-muted">{tr("Carregando golpes…", "Loading moves…")}</p>
            : !moves.length ? <p className="t-muted">{tr("Nenhum golpe por esse método neste jogo.", "No moves by this method in this game.")}</p>
            : <div className="table-scroll"><table className="moves">
              <thead><tr>{method === "level-up" && <th>{tr("Nível", "Level")}</th>}<th>{tr("Golpe", "Move")}</th><th>{tr("Tipo", "Type")}</th><th>Cat.</th><th>{tr("Poder", "Power")}</th><th>{tr("Precisão", "Accuracy")}</th></tr></thead>
              <tbody>{moves.map((entry) => <tr key={entry.id}>
                {method === "level-up" && <td className="t-mono">{entry.level || "—"}</td>}
                <td><MoveLink identifier={entry.move.identifier} game={game} category={entry.category} /></td>
                <td><TypePills types={[{ type: entry.move.type }]} /></td>
                <td><CategoryIcon category={entry.category} /></td>
                <td className="t-mono">{entry.move.power ?? "—"}</td>
                <td className="t-mono">{entry.move.accuracy ?? "—"}</td>
              </tr>)}</tbody>
            </table></div>}
        </section>
      </div>
    </div>
  </main>;
}
