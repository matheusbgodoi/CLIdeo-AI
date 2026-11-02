#!/usr/bin/env node
// Checks a post caption (the text published with the reel, not the burned captions) against the
// objective rules in references/post-caption.md. Writing it is the agent's job; this catches what a
// script can: length, the 5-hashtag cap, tags that describe nothing, Markdown that Instagram shows
// literally, a first line that hides the promise, stacked CTAs, guaranteed-reach claims.
//
//   clideo post-caption caption.txt [--lang pt|en] [--keyword REPOS] [--json]
//
// Exit 1 when an error is found (warnings alone exit 0).
import { readFileSync } from "node:fs";

export const LIMITS = { chars: 2200, hashtags: 5, firstLine: 125, emojis: 2 };

// Tags that describe no topic (references/post-caption.md §5).
const EMPTY_TAGS = new Set(["viral", "viralreels", "fyp", "foryou", "foryoupage", "fy", "explore", "explorepage", "trending", "reels", "reelsinstagram", "instagood", "likeforlike", "follow4follow"]);

// One entry per CTA verb family, per language.
const CTA = {
  pt: { comment: /\bcomenta(r|m)?\b|\bnos coment[aá]rios\b|\bme conta\b/i, save: /\bsalva(r)?\b|\bguarda(r)?\b/i, share: /\bmanda (isso|esse|pra|para)\b|\bcompartilha(r)?\b|\benvia(r)?\b/i, follow: /\bsegue\b|\bme siga\b|\bsiga\b/i, link: /\blink na bio\b|\bacessa(r)?\b/i },
  en: { comment: /\bcomment\b|\btell me\b/i, save: /\bsave\b|\bbookmark\b/i, share: /\bsend (this|it)\b|\bshare\b/i, follow: /\bfollow\b/i, link: /\blink in bio\b/i },
};
const HYPE = {
  pt: /garant(e|ido|ia)|\bviraliz|100 ?mil views|o algoritmo (vai|entrega)|segredo do algoritmo|voc[eê] n[aã]o vai acreditar/i,
  en: /guarantee|go viral|hack the algorithm|algorithm secret|you won'?t believe/i,
};

const EMOJI = /\p{Extended_Pictographic}/gu;

export function checkCaption(text, { lang = "pt", keyword } = {}) {
  const errors = [];
  const warnings = [];
  const body = text.trim();
  const hashtags = body.match(/(^|\s)#[\p{L}\p{N}_]+/gu)?.map((h) => h.trim()) ?? [];
  const tagsLower = hashtags.map((h) => h.slice(1).toLowerCase());
  const prose = body.replace(/(^|\s)#[\p{L}\p{N}_]+/gu, "").trim();
  const firstLine = body.split(/\n/)[0].trim();

  if (body.length > LIMITS.chars) errors.push(`${body.length} characters: Instagram allows ${LIMITS.chars}`);
  if (hashtags.length > LIMITS.hashtags) errors.push(`${hashtags.length} hashtags: Instagram allows ${LIMITS.hashtags} per post`);
  const dupes = tagsLower.filter((t, i) => tagsLower.indexOf(t) !== i);
  if (dupes.length) errors.push(`repeated hashtags: ${[...new Set(dupes)].map((t) => "#" + t).join(" ")}`);
  const empty = tagsLower.filter((t) => EMPTY_TAGS.has(t));
  if (empty.length) errors.push(`hashtags that describe no topic: ${empty.map((t) => "#" + t).join(" ")}`);
  if (/\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|^#{1,6}\s/m.test(body)) errors.push("Markdown markers (**, __, `, # headings): Instagram shows them as typed");
  const hype = (HYPE[lang] ?? HYPE.pt).exec(body);
  if (hype) errors.push(`promises reach or hypes ("${hype[0]}"): no caption guarantees distribution`);

  if (!prose) errors.push("no text besides hashtags");
  if (firstLine.length > LIMITS.firstLine) warnings.push(`first line is ${firstLine.length} characters: put the promise in the first ~80–125 (the cut before "more" varies by screen)`);
  if (/^#/.test(firstLine)) warnings.push("the caption opens with hashtags");
  const ctas = Object.entries(CTA[lang] ?? CTA.pt).filter(([, re]) => re.test(prose)).map(([k]) => k);
  if (ctas.length > 2) warnings.push(`${ctas.length} kinds of call to action (${ctas.join(", ")}): pick one primary`);
  const emojis = body.match(EMOJI)?.length ?? 0;
  if (emojis > LIMITS.emojis) warnings.push(`${emojis} emojis: 0–2 reads cleaner for a tech profile`);
  const shouting = prose.match(/\b[\p{Lu}]{4,}\b/gu)?.filter((w) => w !== keyword) ?? [];
  if (shouting.length > 2) warnings.push(`words in caps: ${shouting.slice(0, 5).join(" ")}`);
  if (keyword && !new RegExp(`\\b${keyword}\\b`).test(prose)) warnings.push(`the comment keyword ${keyword} is not in the text`);
  if (hashtags.length === 0) warnings.push("no hashtags: fine if intended; up to 5 topical ones help search");

  return { chars: body.length, proseChars: prose.length, firstLineChars: firstLine.length, hashtags, ctas, emojis, errors, warnings };
}

const main = () => {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--lang" && args[args.indexOf(a) - 1] !== "--keyword");
  if (!file) {
    console.error("usage: clideo post-caption CAPTION.txt [--lang pt|en] [--keyword WORD] [--json]");
    process.exit(2);
  }
  const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const r = checkCaption(readFileSync(file, "utf8"), { lang: opt("--lang") ?? "pt", keyword: opt("--keyword") });
  if (args.includes("--json")) console.log(JSON.stringify(r, null, 2));
  else {
    console.log(`${r.chars} chars (${r.proseChars} without hashtags), first line ${r.firstLineChars}, ${r.hashtags.length} hashtags, CTA: ${r.ctas.join(", ") || "none"}, emojis ${r.emojis}`);
    for (const e of r.errors) console.log(`ERROR ${e}`);
    for (const w of r.warnings) console.log(`WARN  ${w}`);
    console.log(r.errors.length ? `FAIL: ${r.errors.length} error(s)` : "OK");
  }
  process.exit(r.errors.length ? 1 : 0);
};

if (import.meta.url === `file://${process.argv[1]}`) main();
