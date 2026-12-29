import { useResource, type AuthRequest, type User } from "./api";
import { gameLabel } from "./game-picker";
import { Icon, Logo, type IconName } from "./icons";
import { tr } from "./i18n";

type RecentTeam = {
  id: string; name: string; versionId: number; formatId: string | null;
  version: { identifier: string; group: { generationId: number } };
  members: { slot: number; pokemonId: number }[];
  _count: { members: number };
};

// jsDelivr refuses parts of the PokeAPI sprites repo (too large), so read from GitHub directly.
const SPRITES = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon";
export const partyIcon = (pokemonId: number) => `${SPRITES}/versions/generation-vii/icons/${pokemonId}.png`;

export const formatLabel = (id: string) => {
  const match = /^gen(\d+)(.*)$/i.exec(id);
  return match ? `Gen ${match[1]} ${match[2].toUpperCase()}` : id.toUpperCase();
};

const tiles: { href: string; title: string; text: string; icon: IconName }[] = [
  { href: "/pokedex", title: "Pokédex", text: tr("Pokémon por região, com filtros de tipo e ficha completa por jogo.", "Pokémon by region, with type filters and a full page for each game."), icon: "pokedex" },
  { href: "/compendio", title: tr("Compêndio", "Compendium"), text: tr("Itens, Pokébolas, berries, golpes, habilidades e naturezas.", "Items, Poké Balls, berries, moves, abilities and natures."), icon: "compendio" },
  { href: "/mapa/red", title: tr("Mapa", "Map"), text: tr("Rotas e cidades com encontros, treinadores e conexões.", "Routes and towns with encounters, trainers and connections."), icon: "mapa" },
  { href: "/teambuilder", title: "Builder", text: tr("Monte times por jogo e formato e valide as regras.", "Build teams by game and format and check the rules."), icon: "montador" },
];

function TeamRow({ team }: { team: RecentTeam }) {
  const bySlot = new Map(team.members.map((member) => [member.slot, member.pokemonId]));
  const slots = Array.from({ length: 6 }, (_, index) => bySlot.get(index + 1) ?? team.members[index]?.pokemonId);
  const details = [`Pokémon ${gameLabel(team.version.identifier)}`, team.formatId && formatLabel(team.formatId), `${team._count.members}/6`];
  return <a className="team-row" href={`/teambuilder?time=${encodeURIComponent(team.id)}`}>
    <span className="team-minis" aria-hidden="true">
      {slots.map((pokemonId, index) => pokemonId
        ? <span className="team-mini" key={index}><img src={partyIcon(pokemonId)} alt="" loading="lazy" width="40" height="30" /></span>
        : <span className="team-mini empty" key={index} />)}
    </span>
    <span className="team-info"><strong>{team.name}</strong><small>{details.filter(Boolean).join(" · ")}</small></span>
    <Icon name="chevronRight" className="icon chev" />
  </a>;
}

export function Home({ user, request }: { user?: User; request: AuthRequest }) {
  const teams = useResource<RecentTeam[]>(user ? "/teams" : null, request);
  return <main id="main" className="stack-lg">
    <section className="card hero">
      <div className="hero-text">
        <span className="t-eyebrow">{tr("Centro de Treinadores", "Trainer Center")}</span>
        <h1 className="t-display">{user ? tr("Bem-vindo de volta, treinador", "Welcome back, trainer") : tr("Bem-vindo ao PokéNav", "Welcome to PokéNav")}</h1>
        <p>{tr("Explore o mundo Pokémon jogo por jogo: Pokédex, golpes, mapas e seus times em um só lugar.", "Explore the Pokémon world game by game: Pokédex, moves, maps and your teams in one place.")}</p>
        <form className="search-field" action="/pokedex" role="search">
          <Icon name="search" />
          <input type="search" name="q" aria-label={tr("Buscar", "Search")} placeholder={tr("Busque um Pokémon, golpe, item ou local… ex.: Pikachu", "Search for a Pokémon, move, item or place… e.g. Pikachu")} />
        </form>
      </div>
      <div className="hero-emblem" aria-hidden="true"><Logo size={104} /></div>
    </section>

    <section>
      <h2 className="t-h2 section-title">{tr("Para onde vamos?", "Where to?")}</h2>
      <div className="tiles">
        {tiles.map((tile) => <a key={tile.href} className="card tile" href={tile.href}>
          <span className="tile-icon"><Icon name={tile.icon} /></span>
          <span className="t-h3">{tile.title}</span>
          <p>{tile.text}</p>
        </a>)}
      </div>
    </section>

    <section className="card teams">
      <div className="teams-head">
        <h2 className="t-h2">{tr("Seus times recentes", "Your recent teams")}</h2>
        <a className="btn btn-primary" href={user ? "/teambuilder?novo=1" : "/login"}>{tr("Novo time", "New team")}</a>
      </div>
      {!user && <p className="empty-note">{tr("Entre na sua conta para ver e montar seus times.", "Sign in to see and build your teams.")}</p>}
      {teams.error && <p className="empty-note" role="alert">{teams.error}</p>}
      {teams.data?.length === 0 && <p className="empty-note">{tr("Você ainda não criou nenhum time.", "You have not created any teams yet.")}</p>}
      {teams.data?.slice(0, 5).map((team) => <TeamRow key={team.id} team={team} />)}
    </section>
  </main>;
}
