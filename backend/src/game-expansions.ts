const groups: readonly string[][] = [
  ["sword-shield", "the-isle-of-armor", "the-crown-tundra"],
  ["scarlet-violet", "the-teal-mask", "the-indigo-disk"],
  ["legends-za", "mega-dimension"],
];

const expansionVersions: Record<string, { parent: string; name: string }> = {
  "the-isle-of-armor-sword": { parent: "sword", name: "The Isle of Armor" },
  "the-isle-of-armor-shield": { parent: "shield", name: "The Isle of Armor" },
  "the-crown-tundra-sword": { parent: "sword", name: "The Crown Tundra" },
  "the-crown-tundra-shield": { parent: "shield", name: "The Crown Tundra" },
  "the-teal-mask-scarlet": { parent: "scarlet", name: "The Teal Mask" },
  "the-teal-mask-violet": { parent: "violet", name: "The Teal Mask" },
  "the-indigo-disk-scarlet": { parent: "scarlet", name: "The Indigo Disk" },
  "the-indigo-disk-violet": { parent: "violet", name: "The Indigo Disk" },
  "mega-dimension": { parent: "legends-za", name: "Mega Dimension" },
};

export function gameFamily(group: string): string[] {
  return groups.find((family) => family.includes(group)) ?? [group];
}

export function expansionOf(version: string) {
  return Object.hasOwn(expansionVersions, version) ? expansionVersions[version] : undefined;
}

export function expansionsFor(version: string) {
  return Object.entries(expansionVersions)
    .filter(([, expansion]) => expansion.parent === version)
    .map(([identifier, { name }]) => ({ identifier, name }));
}

