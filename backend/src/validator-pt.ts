// Pokémon Showdown's team validator only speaks English. These rules translate the messages
// players actually run into; anything unknown passes through unchanged rather than being lost.
const clauses: Record<string, string> = {
  "Species Clause": "Cláusula de espécie", "Item Clause": "Cláusula de item", "Nickname Clause": "Cláusula de apelido",
  "OHKO Clause": "Cláusula de nocaute em um golpe", "Evasion Moves Clause": "Cláusula de golpes de evasão",
  "Evasion Clause": "Cláusula de evasão", "Moody Clause": "Cláusula de Moody", "Swagger Clause": "Cláusula de Swagger",
  "Baton Pass Clause": "Cláusula de Baton Pass", "Sleep Clause Mod": "Cláusula de sono", "Endless Battle Clause": "Cláusula de batalha infinita",
};
const clause = (text = "") => text.replace(/\b[A-Z][A-Za-z ]*Clause(?: Mod)?\b/g, (name) => clauses[name] ?? name);
const bans: Record<string, string> = { banned: "proibido", unreleased: "não lançado", "not allowed": "não permitido" };
const reason = (text: string) => bans[text] ?? text;
const or = (text: string) => text.split(" or ").join(" ou ");

type Rule = [RegExp, (...groups: string[]) => string];
const rules: Rule[] = [
  [/^(.+) can't learn any moves at all\.$/, (name) => `${name} não aprende nenhum golpe.`],
  [/^(.+) can't learn (.+?)\.?$/, (name, move) => `${name} não aprende ${move} neste jogo.`],
  [/^(.+)'s item (.+) is not in the list of allowed items\.$/, (name, item) => `O item ${item} de ${name} não está na lista de itens permitidos.`],
  [/^(.+)'s item (.+) is (.+)\.$/, (name, item, why) => `O item ${item} de ${name} é ${reason(why)} neste formato.`],
  [/^(.+) not holding an item is (.+)\.$/, (name, why) => `${name} sem item é ${reason(why)} neste formato.`],
  [/^(.+)'s ability (.+) does not exist in (?:Gen \d+|this game)\.$/, (name, ability) => `A habilidade ${ability} de ${name} não existe neste jogo.`],
  [/^(.+)'s ability (.+) is tagged (.+), which is (.+)\.$/, (name, ability, _tag, why) => `A habilidade ${ability} de ${name} é ${reason(why)} neste formato.`],
  [/^(.+)'s nature (.+) does not exist in (?:Gen \d+|this game)\.$/, (name, nature) => `A natureza ${nature} de ${name} não existe neste jogo.`],
  [/^"(.+)" is an invalid nature\.$/, (nature) => `"${nature}" não é uma natureza válida.`],
  [/^(.+) does not exist in Gen (\d+)\.$/, (name, gen) => `${name} não existe na geração ${gen}.`],
  [/^(.+) does not exist in this game(?:, only in (.+))?\.$/, (name, only) => `${name} não existe neste jogo${only ? ` (só em ${only})` : ""}.`],
  [/^(.+) is tagged (.+), which is (.+)\.$/, (name, tag, why) => `${name} é ${reason(why)} neste formato (categoria ${tag}).`],
  [/^(.+) is (.+), which is (.+)\.$/, (name, tag, why) => `${name} é ${reason(why)} neste formato (${tag}).`],
  [/^(.+) can't have (.+)\.$/, (name, ability) => `${name} não pode ter a habilidade ${ability}.`],
  [/^(.+) needs to have an ability\.$/, (name) => `${name} precisa ter uma habilidade.`],
  [/^(.+) has no moves.*$/, (name) => `${name} não tem golpes; escolha pelo menos um.`],
  [/^(.+) has (\d+) moves, which is more than the limit of (\d+)\.$/, (name, count, max) => `${name} tem ${count} golpes; o limite é ${max}.`],
  [/^(.+) has (\d+) total (.+), which is more than this format's limit of (\d+)\.$/, (name, total, stat, max) => `${name} tem ${total} ${stat} no total; o limite do formato é ${max}.`],
  [/^(.+) has more than 255 EVs in (.+)\.$/, (name, stat) => `${name} tem mais de 255 EVs em ${stat}.`],
  [/^(.+) \(level (\d+)\) is above the maximum level of (\d+).*$/, (name, level, max) => `${name} (nível ${level}) passa do nível máximo do formato, ${max}.`],
  [/^(.+) \(level (\d+)\) is below the minimum level of (\d+).*$/, (name, level, min) => `${name} (nível ${level}) está abaixo do nível mínimo do formato, ${min}.`],
  [/^(.+) must be at least level (\d+) to be evolved\.$/, (name, level) => `${name} precisa estar pelo menos no nível ${level} para já ter evoluído.`],
  [/^(.+) must be at least level (\d+).*\.$/, (name, level) => `${name} precisa estar pelo menos no nível ${level}.`],
  [/^(.+) needs to hold (.+) to be in its (.+) forme\.$/, (name, item, form) => `${name} precisa segurar ${or(item)} para ficar na forma ${form}.`],
  [/^(.+) needs to hold (.+)\.$/, (name, item) => `${name} precisa segurar ${or(item)}.`],
  [/^(.+) needs to know the move (.+) to be in its (.+) forme\.$/, (name, move, form) => `${name} precisa conhecer ${move} para ficar na forma ${form}.`],
  [/^(.+) transforms in-battle with (.+), please fix its (ability|item|moves)\.$/, (name, what, field) =>
    `${name} muda de forma em batalha com ${or(what)}; ajuste ${field === "ability" ? "a habilidade" : field === "item" ? "o item" : "os golpes"}.`],
  [/^(.+)'s Hidden Ability is unreleased\.$/, (name) => `A habilidade oculta de ${name} não foi lançada neste jogo.`],
  [/^(.+) must have its Hidden Ability.*\.$/, (name) => `${name} precisa ter a habilidade oculta.`],
  [/^(.+) must not have its Hidden Ability.*\.$/, (name) => `${name} não pode ter a habilidade oculta.`],
  [/^(.+) has a Hidden Ability - it can't use moves from before Gen 5\.$/, (name) => `${name} tem habilidade oculta e não pode usar golpes de antes da geração 5.`],
  [/^(.+)'s nickname "(.+)" is too long\.$/, (_species, nick) => `O apelido "${nick}" é longo demais.`],
  [/^(.+) must not be nicknamed a different Pokémon species than what it actually is\.$/, (name) => `${name} não pode ter como apelido o nome de outro Pokémon.`],
  [/^(.+) has the combination of (.+), which is (?:banned|impossible to obtain legitimately)(.*)\.$/, (name, combo, rule) => `${name} tem a combinação ${combo}, que não é permitida${clause(rule)}.`],
  [/^Your team has the combination of (.+), which is banned(.*)\.$/, (combo, rule) => `O time tem a combinação ${combo}, que é proibida${clause(rule)}.`],
  [/^(.+) has exactly 0 EVs - did you forget to EV it\?.*$/, (name) =>
    `${name} está com 0 EVs. Esqueceu de distribuir? Se foi de propósito, coloque 1 EV em qualquer atributo (não muda nada) para confirmar.`],
  [/^You are limited to one of each (Pokemon|Pokémon|item|move|ability)s? by (.+)\.$/, (what, rule) =>
    `O time só pode ter um de cada ${{ item: "item", move: "golpe", ability: "habilidade" }[what] ?? "Pokémon"} (${clause(rule)}).`],
  [/^\(You have more than one (.+)\)$/, (what) => `(Há mais de um ${what} no time.)`],
  [/^You are limited to (\d+) of (.+?)(?: by (.+))?\.$/, (limit, what, rule) => `O time só pode ter ${limit} de ${what}${rule ? ` (${clause(rule)})` : ""}.`],
  [/^(.+) is limited to (\d+) of (.+?)(?: by (.+))?\.$/, (name, limit, what, rule) => `${name}: no máximo ${limit} de ${what}${rule ? ` (${clause(rule)})` : ""}.`],
  [/^You must bring at least (\d+) Pok[ée]mon \(your team has (\d+)\)\.$/, (min, count) => `Leve pelo menos ${min} Pokémon (o time tem ${count}).`],
  [/^(.+) is only obtainable from events? - it needs to match (?:one of )?its events?:$/, (name) => `${name} só existe por evento e precisa bater com um deles:`],
  [/^(.+) has an event-exclusive move that it doesn't qualify for.*$/, (name) => `${name} tem um golpe exclusivo de evento que não se aplica a ele:`],
  [/^(.+) can't get its egg move combination \((.+)\) from any possible father\.$/, (name, moves) => `Nenhum pai possível passa a combinação de golpes de ovo de ${name} (${moves}).`],
  [/^(.+) must have at least (\d+) perfect IVs.*\.$/, (name, count) => `${name} precisa ter pelo menos ${count} IVs perfeitos.`],
  [/^(.+) must be male to have a Hidden Ability\.$/, (name) => `${name} precisa ser macho para ter a habilidade oculta.`],
  [/^This format is in gen (\d+) and (.+) is from gen (\d+).*\.$/, (gen, name, from) => `Este formato é da geração ${gen} e ${name} vem da geração ${from}.`],
];

export function translateProblem(message: string) {
  for (const [pattern, render] of rules) {
    const match = pattern.exec(message);
    if (match) return render(...match.slice(1).map((group) => group ?? ""));
  }
  return message;
}
