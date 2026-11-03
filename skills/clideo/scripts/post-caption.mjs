#!/usr/bin/env node
// Checks a post caption (the text published with the video, not the burned captions) against the objective rules
// of its platform: references/post-caption-instagram.md and references/post-caption-tiktok.md. Writing it is the
// agent's job; this catches what a script can. It never predicts reach.
//
//   clideo post-caption caption.txt [--platform instagram|tiktok] [--lang pt|en] [--keyword REPOS]
//                                   [--search "TERM"] [--dm-verified] [--allow-trend-tag] [--json]
//
// instagram (default): the 2,200-character and 5-hashtag limits are platform limits → errors.
// tiktok: no verified character or hashtag limit (dossier §8, §11) → warnings; a comment → DM promise is an error
// unless --dm-verified (the automation exists and was tested on TikTok); --search checks the primary search term
// is in the opening. Exit 1 when an error is found (warnings alone exit 0).
import { readFileSync } from "node:fs";

export const PLATFORMS = {
  // limit: number · kind: "error" when the platform enforces it, "warn" when it is an editorial default
  instagram: { chars: [2200, "error"], hashtags: [5, "error"], firstLine: 125, emojis: 2 },
  tiktok: { chars: [2200, "warn"], hashtags: [5, "warn"], firstLine: 140, emojis: 2 },
};
export const LIMITS = { chars: 2200, hashtags: 5, firstLine: 125, emojis: 2 }; // Instagram, kept for callers

// Tags that describe no topic (post-caption-instagram.md §5, post-caption-tiktok.md §6).
const EMPTY_TAGS = new Set(["viral", "viralreels", "fyp", "foryou", "foryoupage", "fy", "xyzbca", "paravoce", "explore", "explorepage", "trending", "reels", "reelsinstagram", "instagood", "likeforlike", "follow4follow", "tiktok", "viralvideo"]);

// One entry per CTA verb family, per language.
const CTA = {
  pt: { comment: /\bcomenta(r|m)?\b|\bnos coment[aá]rios\b|\bme conta\b|\bqual voc|\bqual (desses|deles|delas)\b/i, save: /\bsalva(r)?\b|\bguarda(r)?\b/i, share: /\bmanda (isso|esse|pra|para)\b|\bcompartilha(r)?\b|\benvia(r)?\b/i, follow: /\bsegue\b|\bme siga\b|\bsiga\b/i, link: /\blink na bio\b|\blink no perfil\b|\bcoment[aá]rio fixado\b|\bacessa(r)?\b/i },
  en: { comment: /\bcomment\b|\btell me\b|\bwhich (one|would you)\b/i, save: /\bsave\b|\bbookmark\b/i, share: /\bsend (this|it)\b|\bshare\b/i, follow: /\bfollow\b/i, link: /\blink in (bio|profile)\b|\bpinned comment\b/i },
};
const HYPE = {
  pt: /garant(e|ido|ia)|\bviraliz|\d+ ?(mil|k) (de )?views|o algoritmo (vai|entrega|ama)|segredo do algoritmo|voc[eê] n[aã]o vai acreditar/i,
  en: /guarantee|go viral|\d+k views|hack the algorithm|algorithm secret|you won'?t believe/i,
};
// Claims a caption cannot back without a test, and template hype (TikTok dossier §15, §20, §25 adversarial test).
const UNVERIFIABLE = {
  pt: /\b\d+ ?x mais (r[aá]pid|eficiente|barat)|\bmelhor (ia|ferramenta|modelo|app)? ?do mundo\b|\binsan[oa]\b|\babsurd[oa]\b|\bpare tudo\b|\bvoc[eê] precisa (ver|saber)\b/i,
  en: /\b\d+ ?x faster\b|\bbest (ai|tool|model)? ?in the world\b|\binsane\b|\bstop everything\b|\byou need to see\b/i,
};
// A comment → DM promise ("comment REPOS and I'll send the links").
const DM_PROMISE = {
  pt: /\bcomenta\b[^.\n]{0,40}\b(que|e) (eu )?(te )?(mando|envio|passo)\b|\bte (mando|envio) (no|na|por) (direct|dm|inbox)\b|\brecebe(r)? (no|na) (direct|dm)\b/i,
  en: /\bcomment\b[^.\n]{0,40}\b(and|&) (i'?ll|i will) (send|dm)\b|\bget (it|the link) in (your )?dms?\b/i,
};
const BAIT = {
  pt: /\bcomenta (sim|eu quero|a[ií])\b(?! (qual|o que|por que))|\bmarca \d+ amigos\b|\bcurte,? comenta,? (salva|compartilha)/i,
  en: /\bcomment yes\b|\btag \d+ friends\b|\blike,? comment,? (save|share)/i,
};

const EMOJI = /\p{Extended_Pictographic}/gu;
const norm = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function checkCaption(text, { platform = "instagram", lang = "pt", keyword, search, dmVerified = false, allowTrendTag = false } = {}) {
  const P = PLATFORMS[platform];
  if (!P) throw new Error(`unknown platform ${platform}: ${Object.keys(PLATFORMS).join(", ")}`);
  const name = platform === "tiktok" ? "TikTok" : "Instagram";
  const errors = [];
  const warnings = [];
  const body = text.trim();
  const hashtags = body.match(/(^|\s)#[\p{L}\p{N}_]+/gu)?.map((h) => h.trim()) ?? [];
  const tagsLower = hashtags.map((h) => h.slice(1).toLowerCase());
  const prose = body.replace(/(^|\s)#[\p{L}\p{N}_]+/gu, "").trim();
  const firstLine = body.split(/\n/)[0].trim();
  const L = (key) => (lang === "en" ? key.en : key.pt);
  const push = (kind, msg) => (kind === "error" ? errors : warnings).push(msg);

  const [maxChars, charsKind] = P.chars;
  if (body.length > maxChars)
    push(charsKind, charsKind === "error" ? `${body.length} characters: ${name} allows ${maxChars}` : `${body.length} characters: over ${maxChars}, a limit not verified for ${name} — check it in the app before posting`);
  const [maxTags, tagsKind] = P.hashtags;
  if (hashtags.length > maxTags)
    push(tagsKind, tagsKind === "error" ? `${hashtags.length} hashtags: ${name} allows ${maxTags} per post` : `${hashtags.length} hashtags: the editorial default is 2–5 relevant ones (not a ${name} rule); more rarely adds meaning`);
  const dupes = tagsLower.filter((t, i) => tagsLower.indexOf(t) !== i);
  if (dupes.length) errors.push(`repeated hashtags: ${[...new Set(dupes)].map((t) => "#" + t).join(" ")}`);
  const empty = tagsLower.filter((t) => EMPTY_TAGS.has(t));
  if (empty.length && !allowTrendTag)
    errors.push(`hashtags that describe no topic: ${empty.map((t) => "#" + t).join(" ")}${platform === "tiktok" ? " (TikTok says #fyp/#foryou get no automatic privilege; --allow-trend-tag only when the video is about that tag)" : ""}`);
  if (/\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|^#{1,6}\s/m.test(body)) errors.push(`Markdown markers (**, __, \`, # headings): ${name} shows them as typed`);
  const hype = L(HYPE).exec(body);
  if (hype) errors.push(`promises reach or hypes ("${hype[0]}"): no caption guarantees distribution`);
  if (platform === "tiktok") {
    const dm = L(DM_PROMISE).exec(prose);
    if (dm && !dmVerified) errors.push(`promises a comment → DM delivery ("${dm[0]}"): only when that automation exists and was tested on TikTok (--dm-verified); otherwise pinned comment, link in profile or a real question`);
  }

  if (!prose) errors.push("no text besides hashtags");
  if (firstLine.length > P.firstLine)
    warnings.push(`first line is ${firstLine.length} characters: put the subject and the benefit in the first ~${platform === "tiktok" ? "80–140" : "80–125"} (the visible cut varies by screen)`);
  if (/^#/.test(firstLine)) warnings.push("the caption opens with hashtags");
  const ctas = Object.entries(L(CTA)).filter(([, re]) => re.test(prose)).map(([k]) => k);
  if (ctas.length > 2) warnings.push(`${ctas.length} kinds of call to action (${ctas.join(", ")}): pick one primary`);
  const bait = L(BAIT).exec(prose);
  if (bait) warnings.push(`engagement bait ("${bait[0]}"): ask for an action that means something`);
  const claim = L(UNVERIFIABLE).exec(prose);
  if (claim) warnings.push(`unverifiable or template claim ("${claim[0]}"): keep only what the video shows`);
  const emojis = body.match(EMOJI)?.length ?? 0;
  if (emojis > P.emojis) warnings.push(`${emojis} emojis: 0–2 reads cleaner for a tech profile`);
  const shouting = prose.match(/\b[\p{Lu}]{4,}\b/gu)?.filter((w) => w !== keyword) ?? [];
  if (shouting.length > 2) warnings.push(`words in caps: ${shouting.slice(0, 5).join(" ")}`);
  if (keyword && !new RegExp(`\\b${keyword}\\b`).test(prose)) warnings.push(`the comment keyword ${keyword} is not in the text`);
  if (search) {
    const opening = norm(body.slice(0, Math.max(P.firstLine, firstLine.length)));
    if (!opening.includes(norm(search))) warnings.push(`the search term "${search}" is not in the opening: name the subject the way people search it`);
  }
  if (hashtags.length === 0) warnings.push(platform === "tiktok" ? "no hashtags: one or more topical tags usually make the subject explicit" : "no hashtags: fine if intended; up to 5 topical ones help search");

  return { platform, chars: body.length, proseChars: prose.length, firstLineChars: firstLine.length, hashtags, ctas, emojis, errors, warnings };
}

const VALUE_FLAGS = ["--lang", "--keyword", "--platform", "--search"];

const main = () => {
  const args = process.argv.slice(2);
  const file = args.find((a, i) => !a.startsWith("--") && !VALUE_FLAGS.includes(args[i - 1]));
  if (!file) {
    console.error('usage: clideo post-caption CAPTION.txt [--platform instagram|tiktok] [--lang pt|en] [--keyword WORD] [--search "TERM"] [--dm-verified] [--allow-trend-tag] [--json]');
    process.exit(2);
  }
  const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const r = checkCaption(readFileSync(file, "utf8"), {
    platform: opt("--platform") ?? "instagram",
    lang: opt("--lang") ?? "pt",
    keyword: opt("--keyword"),
    search: opt("--search"),
    dmVerified: args.includes("--dm-verified"),
    allowTrendTag: args.includes("--allow-trend-tag"),
  });
  if (args.includes("--json")) console.log(JSON.stringify(r, null, 2));
  else {
    console.log(`${r.platform}: ${r.chars} chars (${r.proseChars} without hashtags), first line ${r.firstLineChars}, ${r.hashtags.length} hashtags, CTA: ${r.ctas.join(", ") || "none"}, emojis ${r.emojis}`);
    for (const e of r.errors) console.log(`ERROR ${e}`);
    for (const w of r.warnings) console.log(`WARN  ${w}`);
    console.log(r.errors.length ? `FAIL: ${r.errors.length} error(s)` : "OK");
  }
  process.exit(r.errors.length ? 1 : 0);
};

if (import.meta.url === `file://${process.argv[1]}`) main();
