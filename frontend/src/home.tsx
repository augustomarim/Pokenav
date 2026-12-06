import { useResource, type AuthRequest, type User } from "./api";
import { gameLabel } from "./game-picker";
import { Icon, Logo, type IconName } from "./icons";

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
  { href: "/pokedex", title: "Pokédex", text: "Pokémon por região, com filtros de tipo e ficha completa por jogo.", icon: "pokedex" },
  { href: "/compendio", title: "Compêndio", text: "Itens, Pokébolas, berries, golpes, habilidades e naturezas.", icon: "compendio" },
  { href: "/mapa/red", title: "Mapa", text: "Rotas e cidades com encontros, treinadores e conexões.", icon: "mapa" },
  { href: "/teambuilder", title: "Montador", text: "Monte times por jogo e formato e valide as regras.", icon: "montador" },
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
        <span className="t-eyebrow">Centro de Treinadores</span>
        <h1 className="t-display">{user ? "Bem-vindo de volta, treinador" : "Bem-vindo ao PokéNav"}</h1>
        <p>Explore o mundo Pokémon jogo por jogo: Pokédex, golpes, mapas e seus times em um só lugar.</p>
        <form className="search-field" action="/pokedex" role="search">
          <Icon name="search" />
          <input type="search" name="q" aria-label="Buscar" placeholder="Busque um Pokémon, golpe, item ou local… ex.: Pikachu" />
        </form>
      </div>
      <div className="hero-emblem" aria-hidden="true"><Logo size={104} /></div>
    </section>

    <section>
      <h2 className="t-h2 section-title">Para onde vamos?</h2>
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
        <h2 className="t-h2">Seus times recentes</h2>
        <a className="btn btn-primary" href={user ? "/teambuilder?novo=1" : "/login"}>Novo time</a>
      </div>
      {!user && <p className="empty-note">Entre na sua conta para ver e montar seus times.</p>}
      {teams.error && <p className="empty-note" role="alert">{teams.error}</p>}
      {teams.data?.length === 0 && <p className="empty-note">Você ainda não criou nenhum time.</p>}
      {teams.data?.slice(0, 5).map((team) => <TeamRow key={team.id} team={team} />)}
    </section>
  </main>;
}
