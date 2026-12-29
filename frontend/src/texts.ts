import { lang, tr } from "./i18n";

export type Text = { language: string; text: string; versionGroup?: { identifier: string; generationId: number } };

/** Description for the chosen game: same games first, then the latest older one, then anything. */
export function describe(list: Text[] | undefined, group?: string, generation = 9) {
  if (!list?.length) return undefined;
  const english = list.filter((entry) => entry.language === "en");
  const pool = english.length ? english : list;
  const pick = pool.find((entry) => entry.versionGroup?.identifier === group)
    ?? [...pool].reverse().find((entry) => (entry.versionGroup?.generationId ?? 0) <= generation) ?? pool.at(-1);
  return pick?.text.replace(/\s+/g, " ");
}

/** Original Portuguese summary (Move/Ability.descriptionPt), used only in the Portuguese interface. */
export const portuguese = (text?: string | null) => (lang === "pt" && text ? text : undefined);

export const CATEGORY_NAMES = { Physical: tr("Físico", "Physical"), Special: tr("Especial", "Special"), Status: tr("Status", "Status") };
