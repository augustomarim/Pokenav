import { useEffect, useMemo, useState, type ReactNode } from "react";
import { mutation, useResource, type AuthRequest } from "./api";
import { nameOf, type Version } from "./catalog";
import { CategoryIcon, formDebut, pickText } from "./ficha";
import { gameLabel } from "./game-picker";
import { formatLabel } from "./home";
import { Icon } from "./icons";
import { dexNumber, TypePills } from "./pokedex";
import { contextSprite, homeRender, itemSprite } from "./sprites";

/* ---------- data shapes ---------- */
type Kind = { identifier: string };
type Named = { id: number; identifier: string };
type Format = { id: string; name: string; battleType: string; generation?: number };
type StatValue = { statId: number; iv: number | null; ev: number | null };
type Member = {
  slot: number; pokemonId: number;
  pokemon: Named & { species: Named & { genderRate?: number } };
  level: number | null; nickname: string | null; gender: string | null; shiny: boolean; ball?: string | null;
  abilityId: number | null; itemId: number | null; natureId: number | null;
  ability: Named | null; item: Named | null; nature: Named | null;
  stats: StatValue[];
  moves: { slot: number; moveId: number; move?: MoveData }[];
};
type Team = {
  id: string; name: string; versionId: number; formatId: string | null; members?: Member[];
  version?: { identifier: string; group: { generationId: number } };
};
type MoveData = Named & { power: number | null; accuracy: number | null; pp: number | null; type: Kind };
type LearnRow = { moveId: number; level: number; method: Kind; move: MoveData; category: "Physical" | "Special" | "Status" | null };
type Variety = {
  id: number; identifier: string; isDefault: boolean;
  stats: { statId: number; baseStat: number }[];
  types: { type: Kind }[];
  abilities: { slot: number; ability: Named; isHidden: boolean }[];
};
type Species = Named & { genderRate: number; generationId: number; pokemon: Variety[] };
type Item = Named & { category?: Kind };
type CatalogCard = Named & { pokemon: { id: number; identifier: string; types: { type: Kind }[] }[] };
type CatalogPage = { entries: CatalogCard[]; total: number };
type Text = { language: string; text: string };

/* ---------- static game knowledge ---------- */
export const STATS = [
  { id: 1, label: "HP", short: "HP" }, { id: 2, label: "Ataque", short: "Atk" }, { id: 3, label: "Defesa", short: "Def" },
  { id: 4, label: "Atq. Especial", short: "SpA" }, { id: 5, label: "Def. Especial", short: "SpD" }, { id: 6, label: "Velocidade", short: "Spe" },
];
/** Nature → [raised stat, lowered stat]; neutral natures are absent. */
export const NATURES: Record<string, [number, number]> = {
  lonely: [2, 3], brave: [2, 6], adamant: [2, 4], naughty: [2, 5], bold: [3, 2], relaxed: [3, 6], impish: [3, 4], lax: [3, 5],
  timid: [6, 2], hasty: [6, 3], jolly: [6, 4], naive: [6, 5], modest: [4, 2], mild: [4, 3], quiet: [4, 6], rash: [4, 5],
  calm: [5, 2], gentle: [5, 3], sassy: [5, 6], careful: [5, 4],
};
const statLabel = (id: number) => STATS.find((stat) => stat.id === id)?.label ?? "";
const natureText = (identifier: string) => {
  const effect = NATURES[identifier];
  return effect ? `+${statLabel(effect[0])}, −${statLabel(effect[1])}.` : "Neutra: não altera atributos.";
};

type Ball = { identifier: string; name: string; text: string; generation: number; absentIn?: number[] };
const BALLS: Ball[] = [
  { identifier: "poke-ball", name: "Poké Ball", text: "Pokébola padrão.", generation: 1 },
  { identifier: "great-ball", name: "Great Ball", text: "Captura melhor que a Poké Ball.", generation: 1 },
  { identifier: "ultra-ball", name: "Ultra Ball", text: "Alta taxa de captura.", generation: 1 },
  { identifier: "master-ball", name: "Master Ball", text: "Captura garantida.", generation: 1 },
  { identifier: "safari-ball", name: "Safari Ball", text: "Só funciona na Zona Safari.", generation: 1 },
  { identifier: "fast-ball", name: "Fast Ball", text: "Melhor contra Pokémon que fogem.", generation: 2, absentIn: [3, 5] },
  { identifier: "level-ball", name: "Level Ball", text: "Melhor se seu Pokémon tem nível maior.", generation: 2, absentIn: [3, 5] },
  { identifier: "lure-ball", name: "Lure Ball", text: "Melhor contra Pokémon fisgados.", generation: 2, absentIn: [3, 5] },
  { identifier: "heavy-ball", name: "Heavy Ball", text: "Melhor contra Pokémon pesados.", generation: 2, absentIn: [3, 5] },
  { identifier: "love-ball", name: "Love Ball", text: "Melhor contra o sexo oposto.", generation: 2, absentIn: [3, 5] },
  { identifier: "friend-ball", name: "Friend Ball", text: "O Pokémon chega mais amigável.", generation: 2, absentIn: [3, 5] },
  { identifier: "moon-ball", name: "Moon Ball", text: "Melhor contra quem evolui com Moon Stone.", generation: 2, absentIn: [3, 5] },
  { identifier: "net-ball", name: "Net Ball", text: "Melhor contra Água e Inseto.", generation: 3 },
  { identifier: "dive-ball", name: "Dive Ball", text: "Melhor debaixo d'água.", generation: 3 },
  { identifier: "nest-ball", name: "Nest Ball", text: "Melhor contra Pokémon de nível baixo.", generation: 3 },
  { identifier: "repeat-ball", name: "Repeat Ball", text: "Melhor contra espécies já capturadas.", generation: 3 },
  { identifier: "timer-ball", name: "Timer Ball", text: "Melhora a cada turno de batalha.", generation: 3 },
  { identifier: "luxury-ball", name: "Luxury Ball", text: "A amizade cresce mais rápido.", generation: 3 },
  { identifier: "premier-ball", name: "Premier Ball", text: "Edição comemorativa da Poké Ball.", generation: 3 },
  { identifier: "dusk-ball", name: "Dusk Ball", text: "Melhor à noite e em cavernas.", generation: 4 },
  { identifier: "heal-ball", name: "Heal Ball", text: "Recupera o Pokémon capturado.", generation: 4 },
  { identifier: "quick-ball", name: "Quick Ball", text: "Melhor no primeiro turno.", generation: 4 },
  { identifier: "cherish-ball", name: "Cherish Ball", text: "Pokébola de eventos.", generation: 4 },
  { identifier: "dream-ball", name: "Dream Ball", text: "Pokémon do Dream World.", generation: 5 },
  { identifier: "beast-ball", name: "Beast Ball", text: "Feita para Ultra Beasts.", generation: 7 },
];

export const ITEM_GROUPS = [
  { category: "held-items", label: "Batalha", from: 2 }, { category: "choice", label: "Choice", from: 3 },
  { category: "type-enhancement", label: "Tipo", from: 2 }, { category: "in-a-pinch", label: "Berries", from: 3 },
  { category: "picky-healing", label: "Berries de cura", from: 3 }, { category: "plates", label: "Placas", from: 4 },
  { category: "mega-stones", label: "Mega Stones", from: 6, until: 7 },
  { category: "z-crystals", label: "Cristais Z", from: 7, until: 7 },
];
const itemGroupLabel = (category?: string) => ITEM_GROUPS.find((group) => group.category === category)?.label ?? nameOf(category ?? "item");

const GAME_META: Record<string, string> = {
  red: "Kanto · 1996", blue: "Kanto · 1996", yellow: "Kanto · 1998", gold: "Johto · 1999", silver: "Johto · 1999", crystal: "Johto · 2000",
  ruby: "Hoenn · 2002", sapphire: "Hoenn · 2002", emerald: "Hoenn · 2004", firered: "Kanto · 2004", leafgreen: "Kanto · 2004",
  diamond: "Sinnoh · 2006", pearl: "Sinnoh · 2006", platinum: "Sinnoh · 2008", heartgold: "Johto · 2009", soulsilver: "Johto · 2009",
  black: "Unova · 2010", white: "Unova · 2010", "black-2": "Unova · 2012", "white-2": "Unova · 2012", x: "Kalos · 2013", y: "Kalos · 2013",
  "omega-ruby": "Hoenn · 2014", "alpha-sapphire": "Hoenn · 2014", sun: "Alola · 2016", moon: "Alola · 2016",
  "ultra-sun": "Alola · 2017", "ultra-moon": "Alola · 2017", "lets-go-pikachu": "Kanto · 2018", "lets-go-eevee": "Kanto · 2018",
  sword: "Galar · 2019", shield: "Galar · 2019", "brilliant-diamond": "Sinnoh · 2021", "shining-pearl": "Sinnoh · 2021",
  "legends-arceus": "Hisui · 2022", colosseum: "Orre · 2003", xd: "Orre · 2005", scarlet: "Paldea · 2022", violet: "Paldea · 2022",
};
const FORMAT_TEXT: [RegExp, string][] = [
  [/ubers$/, "Sem restrição de tier."], [/doublesou$/, "OU em batalhas duplas."], [/ou$/, "Tier padrão. Ubers proibidos."],
  [/uu$/, "Só Pokémon abaixo de OU."], [/ru$/, "Só Pokémon abaixo de UU."], [/nu$/, "Só Pokémon abaixo de RU."],
  [/pu$/, "Só Pokémon abaixo de NU."], [/lc$/, "Primeiro estágio, nível 5."], [/zu$/, "Só Pokémon abaixo de PU."], [/monotype/, "Todos do mesmo tipo."],
  [/vgc|battlestadium|bss/, "Regras oficiais do campeonato."], [/anythinggoes|ag$/, "Quase tudo liberado."],
];
const formatText = (id: string) => FORMAT_TEXT.find(([pattern]) => pattern.test(id))?.[1] ?? "Regras do Pokémon Showdown.";
const formatName = (format: Format) => format.name.replace(/^\[Gen (\d+)\]\s*/, "Gen $1 ");
const battleName = (type?: string) => type === "doubles" ? "Doubles" : type === "singles" ? "Singles" : "Time livre";

function calcStat(statId: number, base: number, iv: number, ev: number, level: number, nature?: string) {
  const core = Math.floor(((2 * base + iv + Math.floor(ev / 4)) * level) / 100);
  if (statId === 1) return base === 1 ? 1 : core + level + 10;
  const effect = nature ? NATURES[nature] : undefined;
  const multiplier = effect?.[0] === statId ? 1.1 : effect?.[1] === statId ? 0.9 : 1;
  return Math.floor((core + 5) * multiplier);
}

/* ---------- small pieces ---------- */
function Glyph({ name }: { name: "book" | "people" | "plus" | "close" | "trash" }) {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === "book" && <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13" />}
    {name === "people" && <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.5-3.5 3-5.5 6.5-5.5s6 2 6.5 5.5M15.5 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c2 .7 3.2 2.5 3.5 5.2" /></>}
    {name === "plus" && <path d="M12 5v14M5 12h14" />}
    {name === "close" && <path d="M6 6l12 12M18 6L6 18" />}
    {name === "trash" && <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />}
  </svg>;
}

function Modal({ title, subtitle, onClose, footer, children, size = "lg" }: {
  title: string; subtitle?: string; onClose: () => void; footer?: ReactNode; children: ReactNode; size?: "md" | "lg";
}) {
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", close);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", close); document.body.style.overflow = ""; };
  }, [onClose]);
  return <>
    <button type="button" className="scrim modal-scrim" aria-label="Fechar" onClick={onClose} />
    <div className={`modal card mt-modal ${size}`} role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-head">
        <div><h2 className="t-h2">{title}</h2>{subtitle && <p className="t-muted">{subtitle}</p>}</div>
        <button type="button" className="btn btn-ghost" onClick={onClose}>Fechar <Glyph name="close" /></button>
      </div>
      <div className="mt-modal-body">{children}</div>
      {footer && <div className="mt-modal-foot">{footer}</div>}
    </div>
  </>;
}

function ConfirmFooter({ selected, confirmLabel, onCancel, onConfirm }: {
  selected: string; confirmLabel: string; onCancel: () => void; onConfirm: () => void;
}) {
  return <>
    <strong className="mt-selected">Selecionada: {selected}</strong>
    <span className="mt-foot-actions">
      <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancelar</button>
      <button type="button" className="btn btn-primary" onClick={onConfirm}>{confirmLabel}</button>
    </span>
  </>;
}

function ChoiceCard({ label, value, text, media, onClick, disabled }: {
  label: string; value: string; text?: string; media: ReactNode; onClick: () => void; disabled?: boolean;
}) {
  return <button type="button" className="mt-choice" onClick={onClick} disabled={disabled} aria-haspopup="dialog">
    <span className="mt-choice-media">{media}</span>
    <span className="mt-choice-text">
      <span className="t-label t-muted">{label}</span>
      <strong>{value}</strong>
      {text && <small>{text}</small>}
    </span>
    {!disabled && <Icon name="chevronRight" />}
  </button>;
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return <label className="search-field"><Icon name="search" />
    <input type="search" autoFocus value={value} placeholder={placeholder} aria-label={placeholder}
      onChange={(event) => onChange(event.target.value)} /></label>;
}

/* ---------- page ---------- */
export function Montador({ request }: { request: AuthRequest }) {
  const params = new URLSearchParams(location.search);
  const [revision, setRevision] = useState(0);
  const [teamId, setTeamId] = useState(params.get("time") ?? "");
  const [creating, setCreating] = useState(params.has("novo"));
  const teams = useResource<Team[]>("/teams", request, revision);
  const versions = useResource<Version[]>("/versions");
  const activeId = teamId || teams.data?.[0]?.id || "";

  useEffect(() => {
    const query = creating ? "?novo=1" : activeId ? `?time=${activeId}` : "";
    history.replaceState(null, "", `/teambuilder${query}`);
  }, [creating, activeId]);

  function open(id: string) { setTeamId(id); setCreating(false); }
  const refresh = () => setRevision((value) => value + 1);

  if (teams.error) return <main id="main" className="page"><p className="empty-note" role="alert">{teams.error}</p></main>;
  if (!teams.data || !versions.data) return <main id="main" className="page"><p role="status" className="empty-note">Carregando times…</p></main>;
  if (creating || teams.data.length === 0) {
    return <NewTeam request={request} versions={versions.data} canCancel={teams.data.length > 0}
      onCancel={() => setCreating(false)} onCreated={(id) => { refresh(); open(id); }} />;
  }

  return <main id="main" className="mt-layout">
    <aside className="card mt-teams" aria-label="Meus times">
      <h2 className="t-h3">Meus times</h2>
      <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>+ Novo time</button>
      <div className="mt-team-list">
        {teams.data.map((team) => <button key={team.id} type="button" className="mt-team" aria-current={team.id === activeId}
          onClick={() => open(team.id)}>
          <strong>{team.name}</strong>
          <small>{[gameLabel(team.version?.identifier ?? ""), team.formatId ? formatLabel(team.formatId) : "Livre"].join(" · ")}</small>
        </button>)}
      </div>
    </aside>
    <TeamEditor key={activeId} request={request} teamId={activeId} versions={versions.data} revision={revision}
      onChanged={refresh} onDeleted={() => { setTeamId(""); refresh(); }} />
  </main>;
}

/* ---------- novo time ---------- */
function NewTeam({ request, versions, canCancel, onCancel, onCreated }: {
  request: AuthRequest; versions: Version[]; canCancel: boolean; onCancel: () => void; onCreated: (id: string) => void;
}) {
  const games = versions.filter((entry) => !entry.expansionOf);
  const generations = [...new Set(games.map((entry) => entry.group.generationId))].sort((a, b) => a - b);
  const [step, setStep] = useState(1);
  const [generation, setGeneration] = useState(3);
  const [game, setGame] = useState<Version>();
  const [battle, setBattle] = useState("singles");
  const [formatId, setFormatId] = useState<string | null>();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const formats = useResource<Format[]>(game ? `/versions/${game.identifier}/formats` : null);
  const battleTypes = [...new Set(formats.data?.map((format) => format.battleType) ?? [])];
  const ready = step === 1 ? !!game : step === 2 ? formatId !== undefined : name.trim().length > 0;

  async function create() {
    if (!game) return;
    setBusy(true); setError("");
    try {
      const created = await request<Team>("/teams", mutation("POST", { name: name.trim(), versionId: game.id, formatId: formatId ?? null }));
      onCreated(created.id);
    } catch (failure) { setError((failure as Error).message); }
    finally { setBusy(false); }
  }
  const section = (number: number) => `card mt-step-card${step === number ? " active" : step < number ? " later" : ""}`;
  const steps = ["Jogo", "Formato", "Nome"];

  return <main id="main" className="page mt-new">
    <div>
      {canCancel && <button type="button" className="back-link mt-back" onClick={onCancel}>← Meus times</button>}
      <h1 className="t-display">Novo time</h1>
      <ol className="mt-steps" aria-label="Etapas">
        {steps.map((label, index) => <li key={label} className={index + 1 < step ? "done" : index + 1 === step ? "current" : ""}
          aria-current={index + 1 === step ? "step" : undefined}>
          <span className="mt-step-dot">{index + 1 < step ? "✓" : index + 1}</span>{label}
        </li>)}
      </ol>
    </div>

    <section className={section(1)} aria-labelledby="step-game">
      <div className="row-between wrap"><h2 className="t-h3" id="step-game">1 · Escolha o jogo</h2>
        <small className="t-muted">Expansões já vêm incluídas no jogo-base</small></div>
      <div className="segmented" role="tablist" aria-label="Geração">
        {generations.map((entry) => <button key={entry} type="button" role="tab" aria-selected={entry === generation}
          onClick={() => setGeneration(entry)}>Gen {entry}</button>)}
      </div>
      <div className="mt-pick-grid">
        {games.filter((entry) => entry.group.generationId === generation).map((entry) =>
          <button key={entry.id} type="button" className="mt-pick" aria-pressed={entry.id === game?.id}
            onClick={() => { setGame(entry); setFormatId(undefined); setStep(Math.max(step, 2)); }}>
            <strong>Pokémon {gameLabel(entry.identifier)}</strong>
            <small>{GAME_META[entry.identifier] ?? `Geração ${entry.group.generationId}`}</small>
          </button>)}
      </div>
    </section>

    <section className={section(2)} aria-labelledby="step-format">
      <h2 className="t-h3" id="step-format">2 · Escolha o formato</h2>
      {!game ? <p className="t-muted small">Escolha um jogo primeiro.</p> : <>
        {battleTypes.length > 1 && <div className="segmented" role="tablist" aria-label="Tipo de batalha">
          {battleTypes.map((type) => <button key={type} type="button" role="tab" aria-selected={type === battle}
            onClick={() => setBattle(type)}>{battleName(type)}</button>)}
        </div>}
        <div className="mt-pick-grid">
          {formats.data?.filter((format) => battleTypes.length < 2 || format.battleType === battle).map((format) =>
            <button key={format.id} type="button" className="mt-pick" aria-pressed={format.id === formatId}
              onClick={() => { setFormatId(format.id); setStep(Math.max(step, 3)); }}>
              <strong>{formatName(format)}</strong><small>{formatText(format.id)}</small>
            </button>)}
          <button type="button" className="mt-pick" aria-pressed={formatId === null}
            onClick={() => { setFormatId(null); setStep(Math.max(step, 3)); }}>
            <strong>Livre</strong><small>Sem regras de formato.</small>
          </button>
        </div>
        {!formats.data && <p role="status" className="t-muted small">Carregando formatos…</p>}
        <p className="t-muted small">Formatos e tiers vêm do Pokémon Showdown para a geração do jogo. Quando a fonte não classifica um Pokémon, ele aparece como “Sem tier”.</p>
      </>}
    </section>

    <section className={section(3)} aria-labelledby="step-name">
      <h2 className="t-h3" id="step-name">3 · Dê um nome ao time</h2>
      <label className="mt-field mt-name">
        <span className="t-label t-muted">Nome do time</span>
        <input value={name} maxLength={80} placeholder="Liga de Hoenn" disabled={step < 3}
          onChange={(event) => setName(event.target.value)} />
        <small className="t-muted">Até 80 caracteres.</small>
      </label>
    </section>

    {error && <p className="mt-alert" role="alert">{error}</p>}
    <div className="mt-new-actions">
      {canCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>}
      {step > 1 && <button type="button" className="btn btn-secondary" onClick={() => setStep(step - 1)}>Voltar</button>}
      <button type="button" className="btn btn-primary" disabled={!ready || busy}
        onClick={() => step < 3 ? setStep(step + 1) : void create()}>{step < 3 ? "Continuar" : busy ? "Criando…" : "Criar time"}</button>
    </div>
  </main>;
}

/* ---------- team editor ---------- */
function showdownText(team: Team, names: Map<number, string>) {
  return (team.members ?? []).map((member) => {
    const species = nameOf(member.pokemon.identifier);
    const gender = member.gender === "MALE" ? " (M)" : member.gender === "FEMALE" ? " (F)" : "";
    const head = (member.nickname ? `${member.nickname} (${species})` : species) + gender + (member.item ? ` @ ${nameOf(member.item.identifier)}` : "");
    const evs = member.stats.filter((stat) => stat.ev).map((stat) => `${stat.ev} ${STATS[stat.statId - 1].short}`);
    const ivs = member.stats.filter((stat) => stat.iv != null && stat.iv !== 31).map((stat) => `${stat.iv} ${STATS[stat.statId - 1].short}`);
    return [head, member.ability && `Ability: ${nameOf(member.ability.identifier)}`, member.level && member.level !== 100 && `Level: ${member.level}`,
      member.shiny && "Shiny: Yes", evs.length && `EVs: ${evs.join(" / ")}`, member.nature && `${nameOf(member.nature.identifier)} Nature`,
      ivs.length && `IVs: ${ivs.join(" / ")}`,
      ...member.moves.map((move) => `- ${nameOf(move.move?.identifier ?? names.get(move.moveId) ?? String(move.moveId))}`)]
      .filter(Boolean).join("\n");
  }).join("\n\n");
}

function TeamEditor({ request, teamId, versions, revision, onChanged, onDeleted }: {
  request: AuthRequest; teamId: string; versions: Version[]; revision: number; onChanged: () => void; onDeleted: () => void;
}) {
  const active = useResource<Team>(`/teams/${teamId}`, request, revision);
  const team = active.data;
  const game = versions.find((entry) => entry.id === team?.versionId);
  const formats = useResource<Format[]>(game ? `/versions/${game.identifier}/formats` : null);
  const format = formats.data?.find((entry) => entry.id === team?.formatId);
  const [slot, setSlot] = useState(1);
  const [picked, setPicked] = useState<{ slot: number; species: string }>();
  const [picking, setPicking] = useState<number>();
  const [validation, setValidation] = useState<{ valid: boolean; problems: string[] }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (active.error) return <p className="empty-note" role="alert">{active.error}</p>;
  if (!team || !game) return <p role="status" className="empty-note">Carregando time…</p>;
  const generation = game.group.generationId;
  const members = team.members ?? [];
  const member = members.find((entry) => entry.slot === slot);
  const pickedHere = picked?.slot === slot ? picked.species : undefined;

  async function run(operation: () => Promise<void>) {
    setBusy(true); setError("");
    try { await operation(); } catch (failure) { setError((failure as Error).message); } finally { setBusy(false); }
  }
  async function exportTeam() {
    await navigator.clipboard.writeText(showdownText(team!, new Map()));
    setCopied(true); setTimeout(() => setCopied(false), 1800);
  }

  return <div className="mt-main">
    <header className="mt-head">
      <div>
        <h1 className="t-display">{team.name}</h1>
        <p className="t-muted">Pokémon {gameLabel(game.identifier)} · {battleName(format?.battleType)}
          {team.formatId && <span className="mt-tier t-mono">{formatLabel(team.formatId)}</span>}</p>
      </div>
      <div className="mt-head-actions">
        <button type="button" className="btn btn-ghost" disabled={!members.length} onClick={() => void exportTeam()}>
          {copied ? "Copiado!" : "Exportar (Showdown)"}</button>
        {team.formatId && <button type="button" className="btn btn-secondary" disabled={busy}
          onClick={() => void run(async () => setValidation(await request(`/teams/${team.id}/validate`, mutation("POST"))))}>Validar time</button>}
      </div>
    </header>

    {error && <p className="mt-alert" role="alert">{error}</p>}
    {validation && (validation.valid
      ? <div className="mt-valid" role="status">Time válido para {formatLabel(team.formatId ?? "")}.</div>
      : <div className="mt-alert" role="status">
        <strong>{validation.problems.length} problema{validation.problems.length === 1 ? "" : "s"} para {formatLabel(team.formatId ?? "")}</strong>
        <ul>{validation.problems.map((problem, index) => <li key={index}>{problem}</li>)}</ul>
      </div>)}

    <div className="mt-slots" aria-label="Membros do time">
      {[1, 2, 3, 4, 5, 6].map((position) => {
        const entry = members.find((value) => value.slot === position);
        if (!entry) return <button key={position} type="button" className="mt-slot empty" aria-pressed={slot === position && !!picked}
          onClick={() => { setSlot(position); setPicking(position); }}>
          <span className="mt-plus"><Glyph name="plus" /></span>Adicionar
        </button>;
        return <button key={position} type="button" className="mt-slot" aria-pressed={slot === position}
          onClick={() => { setSlot(position); setPicked(undefined); }}>
          <span className="sprite-disc sm"><img src={contextSprite(entry.pokemonId, game.identifier, generation, entry.shiny)} alt="" width="64" height="64" /></span>
          <strong title={entry.nickname ?? undefined}>{nameOf(entry.pokemon.species.identifier)}</strong>
          <span className="t-mono">Nv. {entry.level ?? 100}</span>
        </button>;
      })}
    </div>

    {member || pickedHere
      ? <MemberEditor key={`${slot}:${pickedHere ?? ""}:${revision}`} request={request} team={team} game={game}
        slot={slot} member={pickedHere ? undefined : member} keep={pickedHere ? member : undefined} species={pickedHere ?? member!.pokemon.species.identifier}
        onSwap={() => setPicking(slot)}
        onSaved={() => { setPicked(undefined); setValidation(undefined); onChanged(); }}
        onRemoved={() => void run(async () => {
          await request(`/teams/${team.id}/members/${slot}`, mutation("DELETE"));
          setPicked(undefined); setValidation(undefined); onChanged();
        })} />
      : <section className="card mt-empty">
        <p className="t-muted">O slot {slot} está vazio.</p>
        <button type="button" className="btn btn-primary" onClick={() => setPicking(slot)}>Escolher Pokémon</button>
      </section>}

    <div className="mt-danger">
      {confirmDelete ? <>
        <span>Excluir “{team.name}” e todos os seus Pokémon?</span>
        <button type="button" className="btn btn-secondary" onClick={() => setConfirmDelete(false)}>Cancelar</button>
        <button type="button" className="btn btn-danger" disabled={busy}
          onClick={() => void run(async () => { await request(`/teams/${team.id}`, mutation("DELETE")); onDeleted(); })}>Excluir time</button>
      </> : <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(true)}><Glyph name="trash" /> Excluir time</button>}
    </div>

    {picking !== undefined && <PokemonPicker game={game} generation={generation} slot={picking}
      onClose={() => setPicking(undefined)}
      onPick={(species) => { setSlot(picking); setPicked({ slot: picking, species }); setPicking(undefined); }} />}
  </div>;
}

/* ---------- pokémon picker ---------- */
function PokemonPicker({ game, generation, slot, onPick, onClose }: {
  game: Version; generation: number; slot: number; onPick: (species: string) => void; onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [pages, setPages] = useState(1);
  const filters = new URLSearchParams({ q: query, upTo: String(generation) }).toString();
  const first = useResource<CatalogPage>(`/catalog/pokemon?${filters}&offset=0`);
  useEffect(() => setPages(1), [query]);
  return <Modal title="Escolha o Pokémon" subtitle={`Slot ${slot} · Pokémon ${gameLabel(game.identifier)} · ${first.data?.total ?? "…"} disponíveis`} onClose={onClose}>
    <SearchBox value={query} onChange={setQuery} placeholder="Buscar por nome ou número…" />
    <div className="mt-dex-grid">
      {Array.from({ length: pages }, (_, index) => <PickerPage key={index} filters={filters} offset={index * 50}
        game={game.identifier} generation={generation} onPick={onPick} />)}
    </div>
    {first.data && first.data.total === 0 && <p className="empty-note">Nenhum Pokémon encontrado.</p>}
    {first.data && pages * 50 < first.data.total && <div className="more">
      <button type="button" className="btn btn-secondary" onClick={() => setPages(pages + 1)}>Mostrar mais</button></div>}
  </Modal>;
}

function PickerPage({ filters, offset, game, generation, onPick }: {
  filters: string; offset: number; game: string; generation: number; onPick: (species: string) => void;
}) {
  const page = useResource<CatalogPage>(`/catalog/pokemon?${filters}&offset=${offset}`);
  if (!page.data) return <p role="status" className="empty-note">Carregando…</p>;
  return <>{page.data.entries.map((entry) => {
    const pokemon = entry.pokemon[0];
    return <button key={entry.id} type="button" className="mt-dex-card" onClick={() => onPick(entry.identifier)}>
      <span className="sprite-disc sm"><img src={contextSprite(pokemon?.id ?? entry.id, game, generation)} alt="" loading="lazy" width="64" height="64" /></span>
      <span className="t-mono t-muted dex-no">{dexNumber(entry.id)}</span>
      <strong>{nameOf(entry.identifier)}</strong>
      <TypePills types={pokemon?.types ?? []} />
    </button>;
  })}</>;
}

/* ---------- member editor ---------- */
type Draft = {
  pokemonId: number; nickname: string; level: string; gender: string; shiny: boolean; ball: string;
  abilityId: number | null; itemId: number | null; natureId: number | null;
  moves: (number | null)[]; stats: Record<number, { iv: string; ev: string }>;
};
type Popup = "ball" | "item" | "ability" | "nature" | "form" | { move: number };

function MemberEditor({ request, team, game, slot, member, keep, species: speciesId, onSwap, onSaved, onRemoved }: {
  request: AuthRequest; team: Team; game: Version; slot: number; member?: Member; keep?: Member; species: string;
  onSwap: () => void; onSaved: () => void; onRemoved: () => void;
}) {
  const generation = game.group.generationId;
  const species = useResource<Species>(`/pokemon/${speciesId}`);
  const natures = useResource<Named[]>("/natures");
  const initial = useMemo<Draft>(() => ({
    pokemonId: member?.pokemonId ?? 0, nickname: member?.nickname ?? "", level: String(member?.level ?? keep?.level ?? 50),
    gender: member?.gender ?? "", shiny: member?.shiny ?? false, ball: member?.ball ?? keep?.ball ?? "poke-ball",
    abilityId: member?.abilityId ?? null, itemId: member?.itemId ?? keep?.itemId ?? null, natureId: member?.natureId ?? null,
    moves: [0, 1, 2, 3].map((index) => member?.moves[index]?.moveId ?? null),
    stats: Object.fromEntries((member?.stats ?? []).map((value) =>
      [value.statId, { iv: value.iv?.toString() ?? "", ev: value.ev?.toString() ?? "" }])),
  }), [member, keep]);
  const [draft, setDraft] = useState(initial);
  const [item, setItem] = useState<Item | null>(member?.item ?? keep?.item ?? null);
  const [popup, setPopup] = useState<Popup>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const varieties = (species.data?.pokemon ?? []).filter((entry) => formDebut(entry.identifier) <= generation);
  const variety = varieties.find((entry) => entry.id === draft.pokemonId) ?? varieties[0];
  const learnset = useResource<LearnRow[]>(variety ? `/pokemon/${variety.identifier}/learnset/${game.identifier}?includeDlc=1` : null);
  const moves = useMemo(() => {
    const unique = new Map<number, LearnRow>();
    for (const row of learnset.data ?? []) if (!unique.has(row.moveId)) unique.set(row.moveId, row);
    return unique;
  }, [learnset.data]);
  const abilities = (variety?.abilities ?? []).filter((entry) => generation >= 5 || !entry.isHidden);
  const ability = abilities.find((entry) => entry.ability.id === draft.abilityId)?.ability ?? (draft.abilityId ? member?.ability : null);
  const nature = natures.data?.find((entry) => entry.id === draft.natureId);
  const abilityInfo = useResource<{ descriptions: Text[] }>(ability ? `/abilities/${ability.identifier}` : null);
  const itemInfo = useResource<{ descriptions: Text[] }>(item ? `/items/${item.identifier}` : null);
  const genderRate = species.data?.genderRate ?? 4;
  const level = Math.min(100, Math.max(1, Number(draft.level) || 1));
  const evTotal = Object.values(draft.stats).reduce((total, value) => total + (Number(value.ev) || 0), 0);
  const dirty = !member || JSON.stringify({ ...draft, pokemonId: variety?.id }) !== JSON.stringify({ ...initial, pokemonId: member.pokemonId });

  function change<K extends keyof Draft>(field: K, value: Draft[K]) { setDraft((previous) => ({ ...previous, [field]: value })); }
  function setStat(id: number, field: "iv" | "ev", value: string) {
    const current = draft.stats[id] ?? { iv: "", ev: "" };
    change("stats", { ...draft.stats, [id]: { ...current, [field]: value.replace(/\D/g, "").slice(0, 3) } });
  }

  async function save() {
    if (!variety) return;
    const numeric = (value: string) => value === "" ? null : Number(value);
    setBusy(true); setError("");
    try {
      await request(`/teams/${team.id}/members/${slot}`, mutation("PUT", {
        pokemonId: variety.id, nickname: draft.nickname, level: numeric(draft.level), gender: draft.gender || null,
        shiny: draft.shiny, ball: draft.ball, abilityId: draft.abilityId, itemId: draft.itemId, natureId: draft.natureId,
        moveIds: draft.moves.filter((move): move is number => move !== null),
        stats: Object.entries(draft.stats).filter(([, value]) => value.iv || value.ev)
          .map(([statId, value]) => ({ statId: Number(statId), iv: numeric(value.iv), ev: numeric(value.ev) })),
      }));
      onSaved();
    } catch (failure) { setError((failure as Error).message); }
    finally { setBusy(false); }
  }

  if (species.error) return <p className="mt-alert" role="alert">{species.error}</p>;
  if (!species.data || !variety) return <section className="card mt-empty"><p role="status">Carregando Pokémon…</p></section>;
  const ballData = BALLS.find((entry) => entry.identifier === draft.ball) ?? BALLS[0];
  const textOf = (list?: Text[]) => list?.length ? pickText(list)?.text.replace(/\s+/g, " ") : undefined;
  const title = nameOf(species.data.identifier);

  return <section className="card mt-member" aria-label={`Slot ${slot}`}>
    <div className="mt-identity">
      <span className="viewer-disc mt-disc"><img src={contextSprite(variety.id, game.identifier, generation, draft.shiny)} alt="" width="190" height="190" /></span>
      <h2 className="t-h1">{title}</h2>
      <TypePills types={variety.types} />
      <button type="button" className="btn btn-ghost mt-swap" onClick={onSwap}>Trocar Pokémon</button>
      <div className="mt-switch-row">
        <span>Shiny</span>
        <button type="button" className="switch" role="switch" aria-checked={draft.shiny} aria-label="Shiny" disabled={generation < 2}
          onClick={() => change("shiny", !draft.shiny)} />
      </div>
      <label className="mt-field"><span className="t-label t-muted">Apelido</span>
        <input value={draft.nickname} maxLength={40} placeholder={title} onChange={(event) => change("nickname", event.target.value)} /></label>
      <div className="mt-field"><span className="t-label t-muted" id={`level-${slot}`}>Nível</span>
        <div className="mt-level">
          <input type="number" min={1} max={100} value={draft.level} aria-labelledby={`level-${slot}`}
            onChange={(event) => change("level", event.target.value)} />
          {genderRate === -1 ? <span className="t-muted mt-genderless">Sem sexo</span>
            : generation >= 2 && <div className="segmented" role="group" aria-label="Sexo">
              <button type="button" aria-pressed={draft.gender === "MALE"} aria-label="Macho" disabled={genderRate === 8}
                onClick={() => change("gender", draft.gender === "MALE" ? "" : "MALE")}>♂</button>
              <button type="button" aria-pressed={draft.gender === "FEMALE"} aria-label="Fêmea" disabled={genderRate === 0}
                onClick={() => change("gender", draft.gender === "FEMALE" ? "" : "FEMALE")}>♀</button>
            </div>}
        </div>
      </div>
      <div className="mt-field"><span className="t-label t-muted">Forma</span>
        <button type="button" className="choice-field" disabled={varieties.length < 2} onClick={() => setPopup("form")}>
          <span>{variety.isDefault ? "Padrão" : nameOf(variety.identifier.replace(`${species.data.identifier}-`, ""))}
            {varieties.length < 2 && species.data.pokemon.length > 1
              ? species.data.pokemon.every((entry) => entry.isDefault || /-mega/.test(entry.identifier)) ? " (Mega indisponível)" : " (outras indisponíveis)" : ""}</span>
          {varieties.length > 1 && <Icon name="chevronDown" />}
        </button>
      </div>
    </div>

    <div className="mt-details">
      <div className="mt-choices">
        <ChoiceCard label="Pokébola" value={ballData.name} text={ballData.text} onClick={() => setPopup("ball")}
          media={<img className="pixel" src={itemSprite(ballData.identifier)} alt="" width="30" height="30" />} />
        <ChoiceCard label="Item" value={item ? nameOf(item.identifier) : "Sem item"} disabled={generation < 2}
          text={generation < 2 ? "Itens segurados chegam na geração 2." : item ? textOf(itemInfo.data?.descriptions) ?? "…" : "Escolha um item para segurar."}
          onClick={() => setPopup("item")}
          media={item ? <img className="pixel" src={itemSprite(item.identifier)} alt="" width="30" height="30" /> : <Glyph name="plus" />} />
        <ChoiceCard label="Habilidade" value={ability ? nameOf(ability.identifier) : generation < 3 ? "—" : "Automática"} disabled={generation < 3}
          text={generation < 3 ? "Habilidades chegam na geração 3." : ability ? textOf(abilityInfo.data?.descriptions) ?? "…" : "O jogo escolhe uma das habilidades."}
          onClick={() => setPopup("ability")} media={<Glyph name="book" />} />
        <ChoiceCard label="Natureza" value={nature ? nameOf(nature.identifier) : generation < 3 ? "—" : "Automática"} disabled={generation < 3}
          text={generation < 3 ? "Naturezas chegam na geração 3." : nature ? natureText(nature.identifier) : "Sem efeito definido."}
          onClick={() => setPopup("nature")} media={<Glyph name="people" />} />
      </div>

      <div className="mt-block">
        <div className="row-between"><h3 className="t-h3">Atributos</h3>
          <span className={`t-mono t-muted${evTotal > 510 ? " mt-over" : ""}`}>EVs {evTotal} / 510</span></div>
        <div className="table-scroll"><table className="moves mt-stats">
          <thead><tr><th>Atributo</th><th>Base</th><th>IV</th><th>EV</th><th>Total</th></tr></thead>
          <tbody>{STATS.map((stat) => {
            const base = variety.stats.find((entry) => entry.statId === stat.id)?.baseStat ?? 0;
            const value = draft.stats[stat.id] ?? { iv: "", ev: "" };
            const iv = value.iv === "" ? 31 : Math.min(31, Number(value.iv));
            const ev = Math.min(252, Number(value.ev) || 0);
            const effect = nature ? NATURES[nature.identifier] : undefined;
            const mark = effect?.[0] === stat.id ? "up" : effect?.[1] === stat.id ? "down" : "";
            return <tr key={stat.id}>
              <td>{stat.label}</td><td className="t-mono">{base}</td>
              <td><input className="mt-num" inputMode="numeric" value={value.iv} placeholder="31" aria-label={`IV de ${stat.label}`}
                onChange={(event) => setStat(stat.id, "iv", event.target.value)} /></td>
              <td><input className="mt-num" inputMode="numeric" value={value.ev} placeholder="0" aria-label={`EV de ${stat.label}`}
                onChange={(event) => setStat(stat.id, "ev", event.target.value)} /></td>
              <td className={`t-mono mt-total ${mark}`}>{calcStat(stat.id, base, iv, ev, level, nature?.identifier)}
                {mark === "up" ? " ↑" : mark === "down" ? " ↓" : ""}</td>
            </tr>;
          })}</tbody>
        </table></div>
      </div>

      <div className="mt-block">
        <h3 className="t-h3">Golpes</h3>
        <div className="mt-moves">
          {draft.moves.map((moveId, index) => {
            const row = moveId ? moves.get(moveId) : undefined;
            const data = row?.move ?? member?.moves.find((entry) => entry.moveId === moveId)?.move;
            return <button key={index} type="button" className={`mt-move${moveId ? "" : " empty"}`} onClick={() => setPopup({ move: index })}>
              {data ? <>
                <TypePills types={[{ type: data.type }]} />
                <strong>{nameOf(data.identifier)}</strong>
                <CategoryIcon category={row?.category ?? null} />
                <span className="t-mono t-muted">PP {data.pp ?? "—"}</span>
              </> : <><Glyph name="plus" /><span>Escolher golpe</span></>}
            </button>;
          })}
        </div>
        {generation <= 3 && <p className="t-muted small">Na geração {generation} a categoria vem do tipo do golpe; o ícone segue o jogo selecionado.</p>}
      </div>

      {error && <p className="mt-alert" role="alert">{error}</p>}
      <div className="mt-save">
        {member && <button type="button" className="btn btn-ghost" disabled={busy} onClick={onRemoved}>Remover do time</button>}
        <span className="mt-save-note t-muted">{dirty ? "Alterações não salvas" : "Tudo salvo"}</span>
        {member && dirty && <button type="button" className="btn btn-secondary" onClick={() => setDraft(initial)}>Descartar</button>}
        <button type="button" className="btn btn-primary" disabled={busy || !dirty || evTotal > 510} onClick={() => void save()}>
          {busy ? "Salvando…" : member ? "Salvar alterações" : "Adicionar ao time"}</button>
      </div>
    </div>

    {popup === "ball" && <BallModal title={title} game={game} value={draft.ball} onClose={() => setPopup(undefined)}
      onChoose={(value) => { change("ball", value); setPopup(undefined); }} />}
    {popup === "item" && <ItemModal title={title} game={game} value={item} onClose={() => setPopup(undefined)}
      onChoose={(value) => { setItem(value); change("itemId", value?.id ?? null); setPopup(undefined); }} />}
    {popup === "ability" && <OptionModal title="Escolha a habilidade" subtitle={`${title} · Pokémon ${gameLabel(game.identifier)}`}
      value={draft.abilityId} onClose={() => setPopup(undefined)} confirmLabel="Usar esta habilidade"
      onChoose={(value) => { change("abilityId", value); setPopup(undefined); }}
      options={[{ id: null, name: "Automática", text: "O jogo escolhe uma das habilidades." },
        ...abilities.map((entry) => ({ id: entry.ability.id, name: nameOf(entry.ability.identifier),
          text: entry.isHidden ? "Habilidade oculta." : `Habilidade ${entry.slot}.`, identifier: entry.ability.identifier }))]} />}
    {popup === "nature" && <OptionModal title="Escolha a natureza" subtitle="A natureza aumenta um atributo em 10% e reduz outro."
      value={draft.natureId} onClose={() => setPopup(undefined)} confirmLabel="Usar esta natureza"
      onChoose={(value) => { change("natureId", value); setPopup(undefined); }}
      options={[{ id: null, name: "Automática", text: "Sem natureza definida." },
        ...(natures.data ?? []).map((entry) => ({ id: entry.id, name: nameOf(entry.identifier), text: natureText(entry.identifier) }))]} />}
    {popup === "form" && <OptionModal title="Escolha a forma" subtitle={`${title} · formas disponíveis na geração ${generation}`}
      value={variety.id} onClose={() => setPopup(undefined)} confirmLabel="Usar esta forma"
      onChoose={(value) => { if (value) setDraft((previous) => ({ ...previous, pokemonId: value, abilityId: null, moves: [null, null, null, null] })); setPopup(undefined); }}
      options={varieties.map((entry) => ({ id: entry.id, name: entry.isDefault ? "Padrão" : nameOf(entry.identifier),
        text: entry.types.map(({ type }) => nameOf(type.identifier)).join(" / "), image: homeRender(entry.id) }))} />}
    {typeof popup === "object" && <MoveModal title={title} rows={[...moves.values()]} loading={!learnset.data && !learnset.error}
      current={draft.moves[popup.move]} taken={draft.moves} onClose={() => setPopup(undefined)}
      onChoose={(moveId) => { const next = [...draft.moves]; next[popup.move] = moveId; change("moves", next); setPopup(undefined); }} />}
  </section>;
}

/* ---------- pop-ups ---------- */
type Option = { id: number | null; name: string; text: string; image?: string; identifier?: string };

function AbilityText({ identifier, fallback }: { identifier?: string; fallback: string }) {
  const info = useResource<{ descriptions: Text[] }>(identifier ? `/abilities/${identifier}` : null);
  const text = info.data?.descriptions.length ? pickText(info.data.descriptions)?.text.replace(/\s+/g, " ") : undefined;
  return <small>{text ?? fallback}</small>;
}

function OptionModal({ title, subtitle, options, value, confirmLabel, onChoose, onClose }: {
  title: string; subtitle: string; options: Option[]; value: number | null; confirmLabel: string;
  onChoose: (value: number | null) => void; onClose: () => void;
}) {
  const [selected, setSelected] = useState(value);
  const current = options.find((option) => option.id === selected);
  return <Modal title={title} subtitle={subtitle} onClose={onClose} size="md"
    footer={<ConfirmFooter selected={current?.name ?? "—"} confirmLabel={confirmLabel} onCancel={onClose} onConfirm={() => onChoose(selected)} />}>
    <div className="option-grid mt-options">
      {options.map((option) => <button key={option.id ?? "auto"} type="button" className="option-card mt-option" aria-pressed={option.id === selected}
        onClick={() => setSelected(option.id)} onDoubleClick={() => onChoose(option.id)}>
        {option.image && <img src={option.image} alt="" width="72" height="72" loading="lazy" />}
        <strong>{option.name}</strong>
        {option.identifier ? <AbilityText identifier={option.identifier} fallback={option.text} /> : <small>{option.text}</small>}
      </button>)}
    </div>
  </Modal>;
}

function BallModal({ title, game, value, onChoose, onClose }: {
  title: string; game: Version; value: string; onChoose: (value: string) => void; onClose: () => void;
}) {
  const [selected, setSelected] = useState(value);
  const [query, setQuery] = useState("");
  const available = BALLS.filter((ball) => ball.generation <= game.group.generationId && !ball.absentIn?.includes(game.group.generationId));
  const shown = available.filter((ball) => ball.name.toLowerCase().includes(query.trim().toLowerCase()));
  return <Modal title="Escolha a Pokébola" onClose={onClose}
    subtitle={`${title} · Pokémon ${gameLabel(game.identifier)} · ${available.length} Pokébolas disponíveis nesta geração`}
    footer={<ConfirmFooter selected={BALLS.find((ball) => ball.identifier === selected)?.name ?? "—"} confirmLabel="Usar esta Pokébola"
      onCancel={onClose} onConfirm={() => onChoose(selected)} />}>
    <SearchBox value={query} onChange={setQuery} placeholder="Buscar Pokébola…" />
    <div className="option-grid mt-balls">
      {shown.map((ball) => <button key={ball.identifier} type="button" className="option-card" aria-pressed={ball.identifier === selected}
        onClick={() => setSelected(ball.identifier)} onDoubleClick={() => onChoose(ball.identifier)}>
        <img className="pixel" src={itemSprite(ball.identifier)} alt="" width="60" height="60" loading="lazy" />
        <strong>{ball.name}</strong><small>{ball.text}</small>
      </button>)}
    </div>
  </Modal>;
}

function ItemModal({ title, game, value, onChoose, onClose }: {
  title: string; game: Version; value: Item | null; onChoose: (value: Item | null) => void; onClose: () => void;
}) {
  const groups = ITEM_GROUPS.filter((group) => group.from <= game.group.generationId && game.group.generationId <= (group.until ?? 99));
  const [group, setGroup] = useState(groups[0]?.category ?? "held-items");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Item | null>(value);
  const search = query.trim();
  const upTo = `&upTo=${game.group.generationId}`;
  // Held context: only items a Pokémon can hold (no bag-only copies such as "firium-z--bag").
  const items = useResource<Item[]>(search ? `/items?q=${encodeURIComponent(search)}${upTo}&held=1` : `/items?category=${group}${upTo}&held=1`);
  return <Modal title="Escolha o item" subtitle={`${title} · Pokémon ${gameLabel(game.identifier)}`} onClose={onClose}
    footer={<ConfirmFooter selected={selected ? nameOf(selected.identifier) : "Sem item"} confirmLabel="Usar este item"
      onCancel={onClose} onConfirm={() => onChoose(selected)} />}>
    <SearchBox value={query} onChange={setQuery} placeholder="Buscar item…" />
    {!search && <div className="segmented" role="tablist" aria-label="Categoria">
      {groups.map((entry) => <button key={entry.category} type="button" role="tab" aria-selected={entry.category === group}
        onClick={() => setGroup(entry.category)}>{entry.label}</button>)}
    </div>}
    <div className="option-grid mt-balls">
      <button type="button" className="option-card" aria-pressed={selected === null} onClick={() => setSelected(null)}>
        <span className="mt-noitem"><Glyph name="close" /></span><strong>Sem item</strong><small>O Pokémon não segura nada.</small>
      </button>
      {items.data?.map((entry) => <button key={entry.id} type="button" className="option-card" aria-pressed={entry.id === selected?.id}
        onClick={() => setSelected(entry)} onDoubleClick={() => onChoose(entry)}>
        <img className="pixel" src={itemSprite(entry.identifier)} alt="" width="60" height="60" loading="lazy" />
        <strong>{nameOf(entry.identifier)}</strong><small>{itemGroupLabel(entry.category?.identifier)}</small>
      </button>)}
    </div>
    {!items.data && !items.error && <p role="status" className="t-muted small">Carregando itens…</p>}
    {items.data?.length === 0 && <p className="empty-note">Nenhum item encontrado.</p>}
  </Modal>;
}

const METHOD: Record<string, string> = { "level-up": "Nível", machine: "TM/HM", egg: "Ovo", tutor: "Tutor" };
function MoveModal({ title, rows, loading, current, taken, onChoose, onClose }: {
  title: string; rows: LearnRow[]; loading: boolean; current: number | null; taken: (number | null)[];
  onChoose: (moveId: number | null) => void; onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const shown = rows.filter((row) => nameOf(row.move.identifier).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.move.identifier.localeCompare(b.move.identifier));
  return <Modal title="Escolha o golpe" subtitle={`${title} · ${rows.length} golpes aprendíveis neste jogo`} onClose={onClose}
    footer={current ? <button type="button" className="btn btn-ghost" onClick={() => onChoose(null)}>Remover golpe</button> : undefined}>
    <SearchBox value={query} onChange={setQuery} placeholder="Buscar golpe…" />
    {loading ? <p role="status" className="t-muted small">Carregando golpes…</p> : <div className="table-scroll"><table className="moves mt-move-table">
      <thead><tr><th>Golpe</th><th>Tipo</th><th>Cat.</th><th>Poder</th><th>Precisão</th><th>PP</th><th>Como</th></tr></thead>
      <tbody>{shown.map((row) => {
        const used = taken.includes(row.moveId) && row.moveId !== current;
        return <tr key={row.moveId} aria-selected={row.moveId === current} className={used ? "used" : ""}>
          <td><button type="button" className="mt-move-pick" disabled={used} onClick={() => onChoose(row.moveId)}>{nameOf(row.move.identifier)}</button></td>
          <td><TypePills types={[{ type: row.move.type }]} /></td>
          <td><CategoryIcon category={row.category} /></td>
          <td className="t-mono">{row.move.power ?? "—"}</td>
          <td className="t-mono">{row.move.accuracy ?? "—"}</td>
          <td className="t-mono">{row.move.pp ?? "—"}</td>
          <td className="t-muted">{row.method.identifier === "level-up" ? `Nv. ${row.level}` : METHOD[row.method.identifier] ?? nameOf(row.method.identifier)}</td>
        </tr>;
      })}</tbody>
    </table></div>}
  </Modal>;
}
