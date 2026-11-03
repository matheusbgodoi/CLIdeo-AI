# Sources and provenance

| Source | What was taken | License / status |
|---|---|---|
| CRIAs Captions (Matheus's Premiere extension, `matheusbgodoi/crias-captions`) | Caption look (119 MOGRT previews), segmenter rules (`cf-caption-segmenter.js` v1.2.0), fonts declared by the templates | Matheus's own work |
| Matheus's motion-lab skill | Prompt structure, spring damping guidance, audio cue alignment, review discipline | local skill — principles only |
| personal-media MCP `edit_guide` (Matheus's local server) | Cut-point rules (block edges / measured valleys, −38 dB, handles 50/40 ms), take selection, hand-off note | local tool |
| Matheus's Reels safe-zone sheet | Dead zones (top/bottom 420 px, right rail x > 840 from y 1100) | measured 2026-10-31 |
| Matheus's direction (2026-10-31) | Fixed caption place never on the face; split screen with gradient seam and caption on the seam; full on the problem / split when pointing up; GitHub mark + name badges; trap/hip-hop slowed beds synced to the drop; voice leveling | user decisions |
| Example reel "5 repos" (2026-10-31) | Measured numbers: voice LRA 5.4→1.9 LU, ducking settings vs. gap, keying of dark vignettes, Chrome capture hang | measured in this repo's example |
| Matheus's approval of "5 repos" (posted 2026-11-01) | The viral split-screen preset (`viral-split.md`) is the default; its values are the reel's | user decision |
| primer/octicons `mark-github` | GitHub mark used by `GitHubBadge` | MIT |
| cth9191/animate (commit `7e5eb56`, 2026-10-05) | Vendored as `animate/`: procedural canvas animation kit, 7 styles, build/still/export/review tools, story and frame grammar | MIT, Copyright (c) 2026 cth9191 — code copied with its LICENSE (`animate/UPSTREAM.md`); only `SKILL.md` renamed to `ANIMATE.md` |
| ChetasLua, "The Moss Keeper" (github.com/ChetasLua/moss-keeper, an MP4 in one HTML file, no licence; studied 2026-11-03) | The Golden Hour Anime look (`golden-hour-anime.md`): golden light, cloud bands, multiplane haze, dab foliage, cel shading, finish | reference only: no code, frames or assets copied |
| @twoclipping, open prompt template "one shape, a dozen UI states" (shared publicly to be copied, 2026); a colourful variant published as a gist (remorses, 2026-09-25, no licence) | The Morph UI look and rules (`morph-ui.md`); every line of `lib/morph.ts` and the examples is CLIdeo's own | reference only, credited |
| Geist and Geist Mono (Vercel), Cutive Mono (Vernon Adams) — Google Fonts | Morph UI's face; the typewriter face (the one the soundeleon template names) | SIL OFL 1.1, fetched by `clideo setup` |
| soundeleon "Typewriter — AE Opener" (Videohive; Matheus's licensed copy) | The look the `Typewriter` pack mode matches (measured: paper ≈ RGB 159, ink ≈ 88, corners ≈ 38 %, machine framed 22.8 % low, impact on frame 2); its strike sequences, textures, bail and key sounds are used **locally** through `clideo typewriter-pack` and the SFX catalogue, never shipped | user's licensed pack |
| Mixkit "Disco Ain't Old School" (Mixkit free licence) | Music of the approved Morph UI renders (125.0 BPM measured by `clideo beatgrid`) | not shipped |
| JohnHeibel/ClaudeAnimationBase (commit `0ac8bf2`, 2026-09-24) | Vendored as `paint/`: the painted storybook kit (p5.js + p5.brush character, engine, timeline, renderer, animation guide); the author loved its demo (2026-11-03) | MIT, Copyright (c) 2026 John Heibel — copied with its LICENSE (`paint/UPSTREAM.md`); only `package.json` changed (pinned versions) |
| Matheus's approval of the "superpoderes" drawn panel (2026-11-02) | Animated b-roll in the split panel (`animated-broll.md`, `PaperCard` geometry 860×419 at top 428, sketchbook default) | user decision |
| Matheus's notes on the "calendário 2030" reel (2026-11-02, v1 → v3, posted) | Retention rules (`viral-split.md` §6), story reorder and breath heads (`cutting.md`), declip + phrase matching and the breath-gated voice chain (`audio.md`; measurements on that take) | user decision |
| Matheus's research dossier on Reels captions (2026-11-02, `DOSSIE_LEGENDAS_REELS_INSTAGRAM_2026`) | `post-caption-instagram.md` (and the shared method in `post-caption.md`): shape, procedure, rubric, evals, what to reject; its platform facts are cited below with their own dates | author's research |
| Matheus's TikTok research dossier (2026-11-03, `DOSSIE_TIKTOK_2026_LEGENDAS_HOOKS_SEO_VIRALIZACAO_CLAUDE`) and its brief (`PROMPT_CLAUDE_CRIAR_SKILL_TIKTOK_2026`) | `post-caption-tiktok.md` and `post-caption-tiktok-evals.md`: evidence tiers, For You vs Search, 20 hook mechanisms, search method, 2–5 hashtag default, CTAs, rubric (100 points, 85 to pass, critical failures), 18 acceptance cases, pt-BR examples; the checker's TikTok rules | author's research — editorial values tagged [practice] |
| TikTok Support and Newsroom (O01–O13 in `post-caption-tiktok.md` §15, consulted 2026-11-03): how TikTok recommends content, 5 tips for creators (historical), Creator Search Insights, trends, creative best practices for ads, TikTok Next 2026, Comment Insights, account types, content violations, AI-generated content | TikTok platform facts, each tagged official / historical / ads guidance / marketing forecast | official |
| Meta newsroom: new audiences for original content (2024-04-30); follower count does not decide reach (2026-10-22); how AI ranks content (2023-06-29); Trial Reels (2024-12-10) | Platform facts in `post-caption-instagram.md` §1 | official |
| Instagram, "Breaking Down How Instagram Search Works" (2021-08-25, archived) | Keywords in the caption text for search | official |
| Social Media Today (2025-01-22: Mosseri on watch time, likes/reach, sends/reach; 2025-12-18: 5-hashtag limit); Buffer algorithm and search guides; PostNext (2,200 characters, 2026-10-31); LinkPls (comment → DM private-reply rules, 2026-09-26) | `post-caption-instagram.md` §1, marked secondary | secondary |
| Matheus's TikTok safe-zone sheet (540×960, doubled) and YouTube Shorts sheet (1080×1920), 2026-11-02 | Presets `tiktok`, `youtube-shorts` and their intersection `all-platforms` (`safe-zones.md`, `lib/safeZones.ts`) | user reference |
| `@kevinwatt/yt-dlp-mcp` | Recommended MCP for downloading b-roll/music | MIT, external |
| Matheus's product ad "Comentou. Recebeu." r3 (approved 2026-11-02 after 3 review rounds) — **create** | Create mode as a whole (`create*.md`): real UI as a flat card with ≥ ~1.5 s per step, kinetic type values, one-weight lines, constant music bed ~16 LU under the voice (heuristic: what he approved), CTA per channel, upload-only delivery with a caption .txt; every "Don't" in `create-direction.md` is a rejected draft | user decisions + measured in that project |
| ClickUp 4.0 launch film (user's reference, 2026-11-02) | The clean kinetic-type / single-line / flat-UI-card look | reference only, nothing copied |
| ElevenLabs API responses (2026-11-02, Free plan) | Library voices refused through the API (`free_users_not_allowed`, `paid_plan_required`); website generation returns v4 + v4_exp items readable via `/v1/history` | measured |
| CLIdeo measurements, 2026-11-02 | `denoise.md` (noise-floor and speech-level changes on the "calendário 2030" take and noisy copies), `reframe.md` (tracking error, jitter, speed on synthetic and real takes), `analyze.md` (cut precision/recall on two films, thresholds tuned on them), `dub.md` (fit statistics, separation SDR) | measured in this repository's tests |
| Models and engines installed on demand | DeepFilterNet3 (MIT/Apache-2.0), RNNoise models (GregorR/rnnoise-models, stated not copyrightable), YuNet face detector (opencv_zoo, MIT), MossFormer2_SE_48K via clearvoice (Apache-2.0), macOS Vision OCR (system framework) | licences checked 2026-11-02; Demucs weights and Open-Unmix umxl rejected (no commercial grant / NC) |
| ACE-Step 1.5 runs (2026-11-02) | Takes end ~6 s before the requested length → ask longer, fit by bars; licence MIT per model card | measured; licence per upstream card |
| Matheus's SFX library (`Documents/Audio Visual/Audio`, CRIAs Captions `sfxs/`, the Typewriter AE opener's keys), indexed 2026-11-03 | `sfx.md` taxonomy and its classification rules (name → folder → sound), measured onsets/peaks | user's licensed packs — catalogued in place, never copied |
| ElevenLabs sound generation (`/v1/sound-generation`, Free plan, 2026-11-03) | Generated SFX when the library lacks one (`sfx.md` §1) | measured |
| Matheus's After Effects references (2026-11-03): "3D Camera Animations" (Premiumilk, Videohive) and "Typewriter" opener (soundeleon, Videohive) | The looks `Screen3D` and `Typewriter` aim at (tutorial videos watched; no project file, footage, texture or code copied) | reference only |
| Ease curves (`lib/easeWizz.ts`) | Expo/quint/back/elastic/bounce are the standard Penner equations (public formulas); "whizz" is a cubic-bezier written here | own code from public formulas |
| Special Elite (Astigmatic, Google Fonts) | Typewriter face, fetched by `clideo setup` | Apache License 2.0 |
| Cinema Life LUTs 2.3 (Matheus's pack, Normal + Log per camera) | `lut.md` (catalogue, log vs normal); the Apple Log LUT on a Rec.709 take measured as the wrong choice | user's licensed pack — used in place |
| Content-engineering research, 2026-11-03 (`retention.md`): Mosseri on watch time/likes/sends (Social Media Today 2025-01-22), Instagram skip rate (Social Media Today 2025-08-24), TikTok "Creative best practices for performance ads" (2025-06), TikTok Newsroom "How TikTok recommends videos" (2020-06), Meta "Capturing Attention in Feed" (2016-04-20), Verizon Media/Publicis captions study (2019), YouTube Shorts view counting (TechCrunch 2025-03-26), Shorts/Reels 3-minute limits (YouTube Help 2024-10-15; 2025-01), Xue et al. "Message Sensation Value" (arXiv 2604.19995, 2026-04-21) | Platform facts and the inverted-U finding | official / published / secondary as tagged |
| Creator heuristics: Kane Kallaway (hooks, re-hook), Jenny Hoyos (loop, ~34 s), Bernardo Precht (@beprecht; Substack 2026-05 → 08: repertoire × specificity, "delegate execution, keep judgement") | `retention.md` rules tagged [H] | heuristics — calibrate on the user's own retention graphs |

## Resolved conflicts
| Topic | Chosen default | Alternatives |
|---|---|---|
| Reels safe zone | Matheus's sheet (420/420 + rail) | other published boxes are smaller and miss the button rail |
| Loudness | −14 LUFS, TP −1.5 target at the end (AAC stays ≤ −1) | −16 LUFS (quieter than the feed) |
| Pause handling | remove ≥ 0.5 s, keep 0.3–0.6 s breaths (≈5–6 per 100 s) | trim only > 1.5 s (too slow for Reels) |
| Duration | by goal: reach 15–30 s, value 45–90 s | personal-media 90–100 s |
| Text hold | ≥ words/3 + 1 s | motion-lab 0.3 s/word + 0.5 s |
| Caption style | CRIAs track (white, no box, editorial cards) | boxed captions, single highlighted word |

Unsourced retention statistics found in third-party docs (e.g. "87% decide in 3 s") are not used as facts.
