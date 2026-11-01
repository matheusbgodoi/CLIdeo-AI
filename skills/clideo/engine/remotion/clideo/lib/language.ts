/**
 * Spoken-language data for caption segmentation.
 *
 * Captions always show the language that was spoken; these lists only decide
 * layout: `connectors` render small and stick to the next word, `trailing`
 * connectors never end a card (they move to the start of the next one).
 * Plans name the language with a BCP-47 tag ("pt-BR", "en-US"); the base
 * subtag picks the lists. A language without lists still captions correctly,
 * with the connector rules switched off. Add a language by adding its lists.
 */

type WordLists = { connectors: Set<string>; trailing: Set<string> };

const lists = (connectors: string, trailing: string): WordLists => ({
  connectors: new Set(connectors.split(" ")),
  trailing: new Set(trailing.split(" ")),
});

const SHARED = "&";

const WORD_LISTS: Record<string, WordLists> = {
  pt: lists(
    "a ao aos as o os um uma uns umas de da das do dos em na nas no nos por para pra pro " +
      "com sem sob sobre entre e ou mas porque que se como quando onde me te lhe " +
      "isso isto essa esse este já só mais menos é " +
      // English function words common in Portuguese tech speech
      "the of to and in on at for is " +
      SHARED,
    "a ao aos as o os de da das do dos em na nas no nos por para pra pro com sem e ou mas porque que se como quando"
  ),
  // Negations ("no", "not") and pronouns stay content words: they carry meaning.
  en: lists(
    "a an the of to in on at by for from with into onto over about as than and or but so if " +
      "that this these those is are was were be it its " +
      SHARED,
    "a an the of to in on at by for from with into as than and or but that if"
  ),
};

const NONE: WordLists = { connectors: new Set([SHARED]), trailing: new Set() };

// Plans written before the language field existed were Portuguese.
export const LEGACY_LANGUAGE = "pt-BR";

export const baseLanguage = (tag: string | undefined) => (tag ?? LEGACY_LANGUAGE).toLowerCase().split(/[-_]/)[0];

export const hasWordLists = (tag: string | undefined) => baseLanguage(tag) in WORD_LISTS;

export const wordListsFor = (tag: string | undefined): WordLists => WORD_LISTS[baseLanguage(tag)] ?? NONE;
