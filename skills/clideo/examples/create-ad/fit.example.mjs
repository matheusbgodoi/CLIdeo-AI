// fit.example.mjs — a `clideo create retime --fit` command (protocol: references/create-voice.md).
// stdin: {"words": [...retimed words...]}  →  stdout: {} when the picture fits, else {"after": "<word>#<n>", "add": 0.1}.
// The picture's own schedule decides: here a product walkthrough with four steps keyed to the narration
// ("…define a palavra, escolhe o post e escreve a mensagem com o link. Uma vez só. Pronto. Agora…").
// Replace the durations with the ones your walkthrough schedule uses (or import that schedule directly).
import { readFileSync } from "node:fs";

const words = JSON.parse(readFileSync(0, "utf8")).words;
const norm = (w) => w.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
const at = (w, n = 1) => { let c = 0; for (const x of words) if (norm(x.w) === norm(w) && ++c === n) return x.s; throw new Error(`missing word ${w}`); };
const T = { NA: at("Na"), PAL: at("palavra"), POST: at("post", 2), MSG: at("mensagem"), UMA: at("Uma"), PRONTO: at("Pronto"), AGORA: at("Agora") };

// the walkthrough's minimum on-screen times (s) — the same numbers the picture's schedule uses
const keywordStep = 1.17, postStep = 1.31, messageStep = 3.635, saveStep = 1.3, liveHold = 0.9;
const cardIn = T.NA + 0.3;
const aEnd = Math.max(T.PAL - 0.85, cardIn + 0.45) + keywordStep;
const bEnd = Math.max(T.POST - 0.3, aEnd) + postStep;
const cEnd = Math.max(T.MSG - 0.8, bEnd) + messageStep;
const D = Math.max(T.UMA - 0.35, cEnd);
const live = Math.max(Math.max(D + saveStep, T.PRONTO - 0.3) + 0.22, T.PRONTO - 0.05);

let need = {};
if (T.POST - 0.3 < aEnd - 0.1) need = { after: "palavra,", add: 0.1 };          // the comma pause after the keyword
else if (T.UMA - 0.35 < cEnd - 0.9) need = { after: "link.", add: 0.1 };        // "Uma vez só." may play over the DM preview
else if (T.PRONTO - 0.3 < D + 1.2) need = { after: "só.", add: 0.1 };
else if (T.AGORA < live + liveHold + 1.05) need = { after: "Pronto.", add: 0.1 };
process.stdout.write(JSON.stringify(need));
