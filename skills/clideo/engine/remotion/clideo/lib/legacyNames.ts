/**
 * Clideo 0.2 used Portuguese option values (from the CRIAs Captions extension).
 * Plans written then still render: these values map to the English names.
 */

export const LEGACY_MODES: Record<string, string> = { simples: "simple" };

export const LEGACY_PALETTES: Record<string, string> = {
  violeta: "violet",
  vermelho: "red",
  menta: "mint",
  ouro: "gold",
  laranja: "orange",
  branco: "white",
};

export const LEGACY_ENTER_FROM: Record<string, string> = {
  baixo: "bottom",
  cima: "top",
  esquerda: "left",
  direita: "right",
};

export const englishName = <T extends string>(value: T | undefined, legacy: Record<string, string>): T | undefined =>
  value === undefined ? undefined : ((legacy[value] ?? value) as T);
