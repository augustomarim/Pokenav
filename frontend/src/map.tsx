import { useEffect, useMemo, useState, type ReactNode } from "react";
import { api, useResource } from "./api";
import { nameOf } from "./catalog";
import { GameField, useGame } from "./game-context";
import { gameLabel } from "./game-picker";
import { tr } from "./i18n";
import { Icon } from "./icons";
import { dexNumber, TypePills } from "./pokedex";
import { contextSprite } from "./sprites";

/* ---------- data shapes ---------- */
type Kind = { identifier: string };
type Marker = { identifier: string; name: string; kind: "route" | "place"; x: number; y: number; encounters: number; trainers: number; locationId: number };
type GameMap = { label: string; uri: string; sourceUrl: string; markers: Marker[] | null };
type Place = { locationId: number; displayName: string | null; location: { id: number; identifier: string; kind: string | null; region: Kind | null } };
type Encounter = {
  id: number; method: string; minLevel: number; maxLevel: number; rarity: number | null;
  pokemon: { id: number; identifier: string; speciesId: number; types: { type: Kind }[];
    typeHistory?: { throughGenerationId: number; slot: number; type: Kind }[] };
};
type Link = { fromLocationId: number; toLocationId: number; requirement: string | null };
type LocationInfo = {
  displayName: string | null; summary: string | null; incoming: Link[]; outgoing: Link[];
  trainerBattles: { id: string; prizeMoney: number | null; trainer: { name: string | null; trainerClass: string | null } }[];
  location: { id: number; identifier: string; kind: string | null; areas: { identifier: string; encounters: Encounter[] }[] };
};
type Battle = { party: { slot: number; level: number | null; pokemon: { id: number; identifier: string } }[] };

/* ---------- naming ---------- */
const REGION_NAMES: Record<string, string> = { kanto: "Kanto", johto: "Johto", hoenn: "Hoenn", sinnoh: "Sinnoh", unova: "Unova",
  kalos: "Kalos", alola: "Alola", galar: "Galar", hisui: "Hisui", paldea: "Paldea" };
const regionName = (identifier?: string) => identifier ? REGION_NAMES[identifier] ?? nameOf(identifier) : tr("Outros", "Other");
const METHODS: Record<string, string> = {
  walk: tr("Grama alta", "Tall grass"), surf: tr("Surfando", "Surfing"), "old-rod": tr("Vara velha", "Old Rod"), "good-rod": tr("Vara boa", "Good Rod"), "super-rod": tr("Super vara", "Super Rod"),
  "rock-smash": tr("Quebrando pedras", "Rock Smash"), headbutt: tr("Cabeçada em árvores", "Headbutt trees"), gift: tr("Presente", "Gift"), "gift-egg": tr("Ovo de presente", "Gift Egg"),
  "only-one": tr("Encontro único", "One-time encounter"), "dark-grass": tr("Grama escura", "Dark grass"), "grass-spots": tr("Grama balançando", "Rustling grass"), "cave-spots": tr("Poeira na caverna", "Dust clouds"),
  "bridge-spots": tr("Sombra na ponte", "Bridge shadows"), "surf-spots": tr("Água agitada", "Rippling water"), "super-rod-spots": tr("Pesca em água agitada", "Fishing in rippling water"), "yellow-flowers": tr("Flores amarelas", "Yellow flowers"),
  "purple-flowers": tr("Flores roxas", "Purple flowers"), "red-flowers": tr("Flores vermelhas", "Red flowers"), "rough-terrain": tr("Terreno acidentado", "Rough terrain"), "pokeflute": tr("Poké Flute", "Poké Flute"),
};
const methodName = (method: string) => METHODS[method] ?? nameOf(method);

function placeKind(identifier: string, kind?: string | null) {
  if (kind === "ROUTE" || /-route-\d+/.test(identifier)) return "route";
  if (/-(city|town)$/.test(identifier)) return "city";
  return "place";
}
const titleCase = (text: string) => text.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, gap: string, letter: string) => gap + letter.toUpperCase());
const KIND_LABEL = { route: tr("Rota", "Route"), city: tr("Cidade", "Town"), place: tr("Local", "Place") };
function placeName(identifier: string, displayName?: string | null) {
  if (displayName) return displayName;
  const route = /-route-(\d+)$/.exec(identifier);
  return route ? tr(`Rota ${route[1]}`, `Route ${route[1]}`) : nameOf(identifier);
}

/** All of a game's locations (the API pages them by 50). */
function useLocations(game: string) {
  const [state, setState] = useState<{ game: string; places?: Place[]; error?: string }>({ game });
  useEffect(() => {
    const controller = new AbortController();
    setState({ game });
    (async () => {
      const all: Place[] = [];
      for (let offset = 0; ; offset += 50) {
        const page = await api<Place[]>(`/versions/${game}/locations?offset=${offset}`, { signal: controller.signal });
        all.push(...page);
        if (page.length < 50) break;
      }
      return all;
    })().then((places) => { if (!controller.signal.aborted) setState({ game, places }); })
      .catch((error) => { if (!controller.signal.aborted) setState({ game, error: (error as Error).message }); });
    return () => controller.abort();
  }, [game]);
  return state.game === game ? state : { game };
}

/** Types as they were in the game's generation (e.g. no Fairy before generation 6). */
function typesIn(pokemon: Encounter["pokemon"], generation: number) {
  const past = (pokemon.typeHistory ?? []).filter((entry) => entry.throughGenerationId >= generation);
  return past.length ? past.filter((entry) => entry.throughGenerationId === past[0].throughGenerationId) : pokemon.types;
}

/** Compass direction from one marker to another, for the connections list. */
function direction(from?: Marker, to?: Marker) {
  if (!from || !to) return "";
  const dx = to.x - from.x, dy = to.y - from.y;
  if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? tr("Norte", "North") : tr("Sul", "South");
  return dx < 0 ? tr("Oeste", "West") : tr("Leste", "East");
}

/* ---------- page ---------- */
export default function MapPage() {
  const [, , pathGame, identifier] = location.pathname.split("/");
  const context = useGame();
  const [game, setGameState] = useState(pathGame || context.game);
  const version = context.games.find((entry) => entry.identifier === game);
  const generation = version?.group.generationId ?? 1;
  const places = useLocations(game);
  const maps = useResource<GameMap[]>(`/versions/${game}/maps`);
  // One map per region (Crystal has Johto and Kanto); each page picks the one whose markers it needs.
  const regionMaps = (maps.data ?? []).filter((entry) => entry.markers?.length);

  function setGame(next: string) {
    context.setGame(next);
    setGameState(next);
    location.assign(`/mapa/${next}`);
  }

  const field = <GameField label={tr("Versão", "Version")} games={context.games} value={game} onChange={setGame} />;
  if (places.error) return <main id="main" className="page"><p className="empty-note" role="alert">{places.error}</p></main>;
  return identifier
    ? <LocationPage key={identifier} game={game} generation={generation} identifier={decodeURIComponent(identifier)}
        places={places.places} maps={regionMaps} field={field} />
    : <Overview game={game} places={places.places} maps={regionMaps} field={field} />;
}

/* ---------- overview: map + list ---------- */
function Overview({ game, places, maps, field }: { game: string; places?: Place[]; maps: GameMap[]; field: ReactNode }) {
  const regions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const place of places ?? []) {
      const key = place.location.region?.identifier ?? "";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([key]) => key);
  }, [places]);
  const [region, setRegion] = useState("");
  const activeRegion = regions.includes(region) ? region : regions[0] ?? "";
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const [zoom, setZoom] = useState(1);
  const inRegion = (places ?? []).filter((place) => (place.location.region?.identifier ?? "") === activeRegion);
  const map = maps.find((entry) => entry.markers!.some((marker) => inRegion.some((place) => place.location.identifier === marker.identifier)));
  const markers = new Map(map?.markers?.map((marker) => [marker.identifier, marker]));
  const showMap = !!map && inRegion.some((place) => markers.has(place.location.identifier));
  // With a map, list in the order of the map's markers (south to north feels like the game); otherwise alphabetically.
  const ordered = [...inRegion].sort((a, b) => {
    const ma = markers.get(a.location.identifier), mb = markers.get(b.location.identifier);
    if (ma && mb) return (map!.markers!.indexOf(ma)) - (map!.markers!.indexOf(mb));
    if (ma || mb) return ma ? -1 : 1;
    return placeName(a.location.identifier, a.displayName).localeCompare(placeName(b.location.identifier, b.displayName), "pt", { numeric: true });
  });
  const shown = ordered.filter((place) => placeName(place.location.identifier, place.displayName).toLowerCase().includes(query.trim().toLowerCase()));
  const current = ordered.find((place) => place.location.identifier === selected) ?? ordered[0];

  return <main id="main" className="page">
    <header className="page-head">
      <div><h1 className="t-display">{tr("Mapa", "Map")}</h1>
        <p className="t-muted">{tr("Clique numa rota ou cidade para ver encontros, treinadores e conexões", "Click a route or town to see its wild encounters, trainers and connections")}</p></div>
      {field}
    </header>
    {regions.length > 1 && <div className="segmented mp-regions" role="tablist" aria-label={tr("Região", "Region")}>
      {regions.map((entry) => <button key={entry} type="button" role="tab" aria-selected={entry === activeRegion}
        onClick={() => { setRegion(entry); setSelected(""); }}>{regionName(entry)}</button>)}
    </div>}
    {!places ? <p role="status" className="empty-note">{tr("Carregando locais…", "Loading locations…")}</p>
      : places.length === 0 ? <section className="card mp-empty"><h2 className="t-h3">{tr("Sem locais registrados", "No locations recorded")}</h2>
        <p className="t-muted">{tr(`Ainda não há rotas e cidades de Pokémon ${gameLabel(game)} no banco.`, `There are no routes or towns for Pokémon ${gameLabel(game)} in the database yet.`)}</p></section>
      : <div className={`mp-layout${showMap ? "" : " no-map"}`}>
        {showMap && map && <section className="card mp-map-card" aria-label={tr(`Mapa de ${regionName(activeRegion)}`, `Map of ${regionName(activeRegion)}`)}>
          <div className="mp-map-head">
            <span className="mp-legend"><i className="mp-dot route" />{tr("Rotas", "Routes")}</span>
            <span className="mp-legend"><i className="mp-dot place" />{tr("Cidades e locais", "Towns and places")}</span>
            <span className="mp-zoom t-mono">Zoom {Math.round(zoom * 100)}%
              <button type="button" className="icon-btn" aria-label={tr("Diminuir zoom", "Zoom out")} disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.5)}>−</button>
              <button type="button" className="icon-btn" aria-label={tr("Aumentar zoom", "Zoom in")} disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.5)}>+</button></span>
          </div>
          <MapCanvas map={map} game={game} zoom={zoom} selected={current?.location.identifier} onSelect={setSelected} />
          <p className="t-muted small">{map.label}. <a href={map.sourceUrl}>{tr("Fonte do mapa", "Map source")}</a>. {tr("Outras regiões aparecem como lista até ganharem marcadores.", "Other regions are shown as a list until they get markers.")}</p>
        </section>}
        <div className="mp-side">
          {current && <SelectedCard game={game} place={current} />}
          <section className="card mp-list-card">
            <h2 className="t-h3">{tr("Todos os locais", "All locations")} <small className="t-muted t-mono">{ordered.length}</small></h2>
            <label className="search-field"><Icon name="search" />
              <input type="search" value={query} placeholder={tr("Filtrar locais…", "Filter locations…")} aria-label={tr("Filtrar locais", "Filter locations")} onChange={(event) => setQuery(event.target.value)} /></label>
            <div className="mp-list">
              {shown.map((place) => {
                const kind = placeKind(place.location.identifier, place.location.kind);
                return <button key={place.locationId} type="button" className="mp-row" aria-current={place === current}
                  onClick={() => setSelected(place.location.identifier)} onDoubleClick={() => location.assign(`/mapa/${game}/${place.location.identifier}`)}>
                  <i className={`mp-dot ${kind === "route" ? "route" : "place"}`} />
                  <strong>{placeName(place.location.identifier, place.displayName)}</strong>
                  <small>{KIND_LABEL[kind]}</small><Icon name="chevronRight" />
                </button>;
              })}
              {shown.length === 0 && <p className="t-muted small">{tr("Nenhum local com esse nome.", "No location with that name.")}</p>}
            </div>
          </section>
        </div>
      </div>}
  </main>;
}

function MapCanvas({ map, game, zoom = 1, selected, onSelect, linkOnly }: {
  map: GameMap; game: string; zoom?: number; selected?: string; onSelect?: (identifier: string) => void; linkOnly?: boolean;
}) {
  return <div className="mp-scroll">
    <div className="mp-frame" style={{ width: `${zoom * 100}%` }}>
      <img src={map.uri} alt={map.label} width="160" height="144" />
      {map.markers?.map((point) => <div className="mp-point" key={point.identifier} style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }}>
        {linkOnly || !onSelect
          ? <a href={`/mapa/${game}/${point.identifier}`} className={`mp-pin ${point.kind}`} aria-current={point.identifier === selected}
              aria-label={point.name} />
          : <button type="button" className={`mp-pin ${point.kind}`} aria-current={point.identifier === selected} aria-label={point.name}
              aria-describedby={`tip-${point.identifier}`} onClick={() => onSelect(point.identifier)}
              onDoubleClick={() => location.assign(`/mapa/${game}/${point.identifier}`)} />}
        <span id={`tip-${point.identifier}`} role="tooltip" className="mp-tip" data-side={point.x > 0.65 ? "left" : "right"}>
          <strong>{point.name}</strong>{tr(`${point.encounters} encontros · ${point.trainers} treinadores`, `${point.encounters} encounters · ${point.trainers} trainers`)}</span>
      </div>)}
    </div>
  </div>;
}

function useLocationInfo(game: string, identifier?: string) {
  return useResource<LocationInfo>(identifier ? `/versions/${game}/locations/${encodeURIComponent(identifier)}` : null);
}
function speciesCount(info?: LocationInfo) {
  return new Set(info?.location.areas.flatMap((area) => area.encounters.map((entry) => entry.pokemon.speciesId))).size;
}
function neighbours(info?: LocationInfo) {
  return [...new Set([...(info?.outgoing ?? []).map((link) => link.toLocationId), ...(info?.incoming ?? []).map((link) => link.fromLocationId)])]
    .filter((id) => id !== info?.location.id);
}

function SelectedCard({ game, place }: { game: string; place: Place }) {
  const info = useLocationInfo(game, place.location.identifier);
  const kind = placeKind(place.location.identifier, place.location.kind);
  return <section className="card mp-selected" aria-live="polite">
    <span className="t-label t-muted">{tr("Selecionado", "Selected")}</span>
    <h2 className="t-h2">{placeName(place.location.identifier, place.displayName)}</h2>
    <p className="t-muted">{info.data?.summary ?? `${KIND_LABEL[kind]} · ${regionName(place.location.region?.identifier)}`}</p>
    <div className="mp-stats">
      <span><small className="t-label t-muted">Pokémon</small><strong className="t-mono">{info.data ? speciesCount(info.data) : "…"}</strong></span>
      <span><small className="t-label t-muted">{tr("Treinadores", "Trainers")}</small><strong className="t-mono">{info.data ? info.data.trainerBattles.length : "…"}</strong></span>
      <span><small className="t-label t-muted">{tr("Conexões", "Connections")}</small><strong className="t-mono">{info.data ? neighbours(info.data).length : "…"}</strong></span>
    </div>
    <a className="btn btn-primary" href={`/mapa/${game}/${place.location.identifier}`}>{tr("Abrir página do local", "Open location page")}</a>
  </section>;
}

/* ---------- location page ---------- */
function LocationPage({ game, generation, identifier, places, maps, field }: {
  game: string; generation: number; identifier: string; places?: Place[]; maps: GameMap[]; field: ReactNode;
}) {
  const map = maps.find((entry) => entry.markers!.some((marker) => marker.identifier === identifier));
  const info = useLocationInfo(game, identifier);
  const place = places?.find((entry) => entry.location.identifier === identifier);
  const byId = new Map(places?.map((entry) => [entry.locationId, entry]));
  const markers = new Map(map?.markers?.map((marker) => [marker.identifier, marker]));
  const region = regionName(place?.location.region?.identifier);
  const kind = placeKind(identifier, info.data?.location.kind);
  const links = neighbours(info.data).map((id) => byId.get(id)).filter((entry): entry is Place => !!entry);
  const between = kind === "route" && links.length === 2
    ? tr(`Entre ${links.map((entry) => placeName(entry.location.identifier, entry.displayName)).join(" e ")}`, `Between ${links.map((entry) => placeName(entry.location.identifier, entry.displayName)).join(" and ")}`) : "";
  const title = placeName(identifier, info.data?.displayName ?? place?.displayName);

  // One row per species and method: level range and summed encounter rate.
  const groups = useMemo(() => {
    const result = new Map<string, Map<number, { encounter: Encounter; min: number; max: number; rate: number }>>();
    for (const area of info.data?.location.areas ?? []) for (const entry of area.encounters) {
      const rows = result.get(entry.method) ?? new Map();
      const row = rows.get(entry.pokemon.id);
      if (row) { row.min = Math.min(row.min, entry.minLevel); row.max = Math.max(row.max, entry.maxLevel); row.rate += entry.rarity ?? 0; }
      else rows.set(entry.pokemon.id, { encounter: entry, min: entry.minLevel, max: entry.maxLevel, rate: entry.rarity ?? 0 });
      result.set(entry.method, rows);
    }
    return [...result.entries()].map(([method, rows]) => [method, [...rows.values()].sort((a, b) => b.rate - a.rate)] as const);
  }, [info.data]);

  return <main id="main" className="page">
    <header className="page-head">
      <div>
        <a className="back-link mp-back" href={`/mapa/${game}`}>← {tr(`Mapa de ${region}`, `Map of ${region}`)}</a>
        <h1 className="t-display">{title}</h1>
        <p className="t-muted">{[KIND_LABEL[kind], region, info.data?.summary ?? between].filter(Boolean).join(" · ")}</p>
      </div>
      {field}
    </header>
    {info.error ? <p className="empty-note" role="alert">{info.error}</p> : !info.data ? <p role="status" className="empty-note">{tr("Carregando local…", "Loading location…")}</p>
      : <div className="mp-detail">
        <div className="mp-detail-main">
          <section className="card panel-pad">
            <h2 className="t-h3">{tr("Pokémon selvagens", "Wild Pokémon")}</h2>
            {groups.length === 0 && <div className="mp-none"><strong>{tr(`Nenhum Pokémon selvagem aqui em Pokémon ${gameLabel(game)}`, `No wild Pokémon here in Pokémon ${gameLabel(game)}`)}</strong></div>}
            {groups.map(([method, rows]) => <div key={method} className="mp-group">
              <span className="t-label t-muted mp-method">{methodName(method)}</span>
              {rows.map(({ encounter, min, max, rate }) => <div key={encounter.pokemon.id} className="mp-wild">
                <span className="sprite-disc mp-mini"><img src={contextSprite(encounter.pokemon.id, game, generation)} alt="" loading="lazy" width="48" height="48" /></span>
                <span className="mp-wild-name"><a href={`/pokedex/${encounter.pokemon.identifier}?jogo=${game}`}>{nameOf(encounter.pokemon.identifier)}</a>
                  <small className="t-mono t-muted">{dexNumber(encounter.pokemon.speciesId)}</small></span>
                <TypePills types={typesIn(encounter.pokemon, generation)} />
                <span className="t-mono mp-level">{tr("Nv.", "Lv.")} {min === max ? min : `${min}–${max}`}</span>
                {rate > 0 ? <span className="mp-rate"><span className="t-mono">{Math.min(rate, 100)}%</span><span className="bar"><span style={{ width: `${Math.min(rate, 100)}%` }} /></span></span>
                  : <span className="mp-rate t-muted">—</span>}
              </div>)}
            </div>)}
          </section>
          <section className="card panel-pad">
            <h2 className="t-h3">{tr("Treinadores", "Trainers")}</h2>
            {info.data.trainerBattles.length === 0
              ? <div className="mp-none"><strong>{kind === "route" ? tr(`Nenhum treinador nesta rota em Pokémon ${gameLabel(game)}`, `No trainers on this route in Pokémon ${gameLabel(game)}`) : tr(`Nenhum treinador neste local em Pokémon ${gameLabel(game)}`, `No trainers at this location in Pokémon ${gameLabel(game)}`)}</strong>
                <small>{tr("Não há batalhas registradas aqui para este jogo.", "No battles recorded here for this game.")}</small></div>
              : <div className="mp-trainers">{info.data.trainerBattles.map((battle) => <Trainer key={battle.id} game={game} generation={generation} battle={battle} />)}</div>}
          </section>
        </div>
        <aside className="mp-detail-side">
          {map && markers.has(identifier) && <section className="card panel-pad"><h2 className="t-h3">{tr("No mapa", "On the map")}</h2>
            <MapCanvas map={map} game={game} selected={identifier} linkOnly /></section>}
          <section className="card panel-pad"><h2 className="t-h3">{tr("Conexões", "Connections")}</h2>
            {links.length === 0 ? <p className="t-muted small">{tr("Sem conexões registradas.", "No connections recorded.")}</p>
              : <div className="mp-links">{links.map((entry) => <a key={entry.locationId} className="mp-link" href={`/mapa/${game}/${entry.location.identifier}`}>
                <span className="t-label t-muted">{direction(markers.get(identifier), markers.get(entry.location.identifier)) || KIND_LABEL[placeKind(entry.location.identifier, entry.location.kind)]}</span>
                <strong>{placeName(entry.location.identifier, entry.displayName)}</strong><Icon name="chevronRight" />
              </a>)}</div>}
          </section>
        </aside>
      </div>}
  </main>;
}

function Trainer({ game, generation, battle }: { game: string; generation: number; battle: LocationInfo["trainerBattles"][number] }) {
  const [open, setOpen] = useState(false);
  const party = useResource<Battle>(open ? `/versions/${game}/trainers/${battle.id}` : null);
  const name = battle.trainer.name ?? battle.trainer.trainerClass ?? tr("Treinador", "Trainer");
  return <div className="mp-trainer">
    <button type="button" className="mp-trainer-head" aria-expanded={open} onClick={() => setOpen(!open)}>
      <strong>{titleCase(name)}</strong>
      {battle.trainer.trainerClass && battle.trainer.name && !battle.trainer.name.toUpperCase().startsWith(battle.trainer.trainerClass.toUpperCase())
        && <small className="t-muted">{titleCase(battle.trainer.trainerClass)}</small>}
      {battle.prizeMoney != null && <small className="t-mono t-muted mp-prize">₽ {battle.prizeMoney}</small>}
      <Icon name="chevronDown" />
    </button>
    {open && <div className="mp-party">
      {!party.data ? <small className="t-muted" role="status">{tr("Carregando time…", "Loading team…")}</small>
        : party.data.party.map((member) => <a key={member.slot} className="mp-party-mon" href={`/pokedex/${member.pokemon.identifier}?jogo=${game}`}>
          <img src={contextSprite(member.pokemon.id, game, generation)} alt="" width="48" height="48" loading="lazy" />
          <small>{nameOf(member.pokemon.identifier)}</small><small className="t-mono t-muted">{tr("Nv.", "Lv.")} {member.level ?? "?"}</small>
        </a>)}
    </div>}
  </div>;
}
