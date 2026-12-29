import { useEffect, useState } from "react";
import { useResource } from "./api";
import type { Version } from "./catalog";
import { art, gameLabel } from "./game-picker";
import { Icon } from "./icons";
import { homeRender } from "./sprites";
import { tr } from "./i18n";

/** The game the user is looking at; shared by the Pokédex and the ficha, remembered per device. */
export function useGame() {
  const [game, setGame] = useState(() => new URLSearchParams(location.search).get("jogo")
    ?? localStorage.getItem("pokenav-game") ?? "emerald");
  useEffect(() => { localStorage.setItem("pokenav-game", game); }, [game]);
  const versions = useResource<Version[]>("/versions");
  const games = versions.data?.filter((entry) => !entry.expansionOf) ?? [];
  const version = games.find((entry) => entry.identifier === game);
  return { game, setGame, games, version, generation: version?.group.generationId ?? 3 };
}

export function GameField({ label, games, value, onChange }: {
  label: string; games: Version[]; value: string; onChange: (game: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return <div className="game-field">
    <span className="t-label t-muted">{label}</span>
    <button type="button" className="choice-field" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <span>Pokémon {gameLabel(value)}</span><Icon name="chevronDown" />
    </button>
    {open && <GameModal games={games} value={value} onClose={() => setOpen(false)}
      onChoose={(game) => { onChange(game); setOpen(false); }} />}
  </div>;
}

function GameModal({ games, value, onChoose, onClose }: {
  games: Version[]; value: string; onChoose: (game: string) => void; onClose: () => void;
}) {
  const current = games.find((entry) => entry.identifier === value);
  const generations = [...new Set(games.map((entry) => entry.group.generationId))].sort((a, b) => a - b);
  const [generation, setGeneration] = useState(current?.group.generationId ?? generations.at(-1) ?? 1);
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [onClose]);
  return <>
    <button type="button" className="scrim modal-scrim" aria-label={tr("Fechar", "Close")} onClick={onClose} />
    <div className="modal card" role="dialog" aria-modal="true" aria-labelledby="game-modal-title">
      <div className="modal-head">
        <div><h2 className="t-h2" id="game-modal-title">{tr("Escolha o jogo", "Choose the game")}</h2>
          <p className="t-muted">{tr("Sprites, números, golpes e textos seguem o jogo escolhido.", "Sprites, numbers, moves and texts follow the chosen game.")}</p></div>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{tr("Fechar", "Close")}</button>
      </div>
      <div className="segmented" role="tablist" aria-label={tr("Geração", "Generation")}>
        {generations.map((entry) => <button key={entry} type="button" role="tab" aria-selected={entry === generation}
          onClick={() => setGeneration(entry)}>Gen {entry}</button>)}
      </div>
      <div className="option-grid">
        {games.filter((entry) => entry.group.generationId === generation).map((entry) => {
          const mascot = art[entry.identifier]?.[0] ?? 133;
          return <button key={entry.id} type="button" className="option-card" aria-pressed={entry.identifier === value}
            onClick={() => onChoose(entry.identifier)}>
            <img src={homeRender(mascot)} alt="" width="72" height="72" loading="lazy" />
            <strong>Pokémon {gameLabel(entry.identifier)}</strong>
            <small>{entry.expansions?.length ? tr(`Inclui ${entry.expansions.map((expansion) => expansion.name).join(" e ")}`, `Includes ${entry.expansions.map((expansion) => expansion.name).join(" and ")}`) : tr(`Geração ${generation}`, `Generation ${generation}`)}</small>
          </button>;
        })}
      </div>
    </div>
  </>;
}
