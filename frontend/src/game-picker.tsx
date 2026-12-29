import { useState } from "react";
import { nameOf, sprite, type Version } from "./catalog";
import { tr } from "./i18n";

export const art: Record<string, [number, string, string?]> = {
  red: [6, "#b52c3d"], blue: [9, "#386bc2"], yellow: [25, "#9e6e05"],
  "red-japan": [6, "#9b2840", tr("Red (Japão)", "Red (Japan)")], "green-japan": [3, "#38804d", tr("Green (Japão)", "Green (Japan)")],
  "blue-japan": [9, "#2f536f", tr("Blue (Japão)", "Blue (Japan)")], gold: [250, "#9f6908"], silver: [249, "#5a6b81"],
  crystal: [245, "#19748a"], ruby: [383, "#a33242"], sapphire: [382, "#22619f"], emerald: [384, "#208257"],
  firered: [6, "#bc3e25", "FireRed"], leafgreen: [3, "#367c30", "LeafGreen"],
  diamond: [483, "#3e6191"], pearl: [484, "#a44f86"], platinum: [487, "#5d5969"],
  heartgold: [250, "#996122", "HeartGold"], soulsilver: [249, "#5a6491", "SoulSilver"],
  black: [643, "#3d424e"], white: [644, "#61718a"], "black-2": [10022, "#3e556d"], "white-2": [10023, "#8a574a"],
  colosseum: [196, "#7d4b8e"], xd: [249, "#55378c", "XD: Gale of Darkness"], x: [716, "#255e91"], y: [717, "#a4324b"],
  "omega-ruby": [10078, "#ad2c3a"], "alpha-sapphire": [10077, "#2558ad"],
  sun: [791, "#a45221"], moon: [792, "#65508f"], "ultra-sun": [10155, "#a47029"], "ultra-moon": [10156, "#4c418d"],
  "lets-go-pikachu": [25, "#a47510", "Let's Go, Pikachu!"], "lets-go-eevee": [133, "#925134", "Let's Go, Eevee!"],
  sword: [888, "#2471a6"], shield: [889, "#aa2e52"], "brilliant-diamond": [483, "#466b94"],
  "shining-pearl": [484, "#965a89"], "legends-arceus": [493, "#4c705b", "Legends: Arceus"],
  scarlet: [1007, "#b64a36"], violet: [1008, "#6d4292"],
  "legends-za": [718, "#26785c", "Legends: Z-A"], champions: [25, "#446448"],
};

export function gameLabel(identifier: string) {
  return art[identifier]?.[2] ?? nameOf(identifier);
}

export function GamePicker({ versions, value, onChange }: {
  versions: Version[]; value: string; onChange: (value: string) => void;
}) {
  const [generation, setGeneration] = useState<number>();
  const games = versions.filter((version) => !version.expansionOf);
  const generations = [...new Set(games.map((version) => version.group.generationId))].sort((a, b) => a - b);
  const chosen = games.find((version) => String(version.id) === value);
  const displayed = generation ?? chosen?.group.generationId ?? generations.at(-1);
  return <fieldset className="game-picker">
    <legend>{tr("Jogo", "Game")}</legend>
    <nav className="generations" aria-label={tr("Gerações dos jogos", "Game generations")}>
      {generations.map((entry) => <button key={entry} type="button" aria-pressed={displayed === entry}
        onClick={() => setGeneration(entry)}>{tr("Geração", "Generation")} {entry}</button>)}
    </nav>
    <div className="game-grid">
      {games.filter((version) => version.group.generationId === displayed).map((version) => {
        const [mascot, accent] = art[version.identifier] ?? [133, "#576679"];
        return <button type="button" className="game-card" key={version.id} style={{ "--game-accent": accent } as React.CSSProperties}
          aria-pressed={value === String(version.id)} onClick={() => onChange(String(version.id))}>
          <span className="game-chip" aria-hidden="true"><img src={sprite(mascot)} alt="" width="56" height="56" /></span>
          <span className="game-card-text"><strong>{gameLabel(version.identifier)}</strong>
            {!!version.expansions?.length && <small>+ {version.expansions.length} {version.expansions.length === 1 ? tr("expansão", "expansion") : tr("expansões", "expansions")}</small>}</span>
        </button>;
      })}
    </div>
    {chosen && <div className="game-selection">
      <strong>{gameLabel(chosen.identifier)}</strong>
      {!!chosen.expansions?.length && <span>{tr("Inclui", "Includes")} {chosen.expansions.map((entry) => entry.name).join(tr(" e ", " and "))}</span>}
    </div>}
  </fieldset>;
}

