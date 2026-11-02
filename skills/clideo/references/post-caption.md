# Post caption — the text published with the reel

Not the burned captions (`captions.md`): this is the description the user pastes into Instagram (in pt-BR both are "legenda"; "legenda pro post", "legenda viral", "descrição", "copy", hashtags or CTA mean this one). Written in the user's language, from the reel the skill just made, delivered next to the video. Source: the author's research dossier (2026-11-02) and its references (`sources.md`); what is official, what is practice and what is a hypothesis is marked below.

**Principle.** The video earns the watch time; the caption makes the promise clear, adds the context the edit left out, matches what people search for and asks for one honest action. No caption guarantees reach, and the skill never says it does.

## 1. What the platform says (facts, with dates)
| Fact | Source |
|---|---|
| Instagram's head named three signals to watch (Jan 2025): average watch time, likes per reach, sends per reach — likes weigh more with followers, sends more for discovery. No formula or weights published. | Mosseri via Social Media Today, 2025-01-22 [secondary] |
| Follower count does not decide reach; audience response and sharing do; original content is shown to small audiences first and widened when it does well. No fixed number of phases. | Meta, 2024-04-30 and 2026-10-22 [official] |
| Search matches queries against username, bio, **caption text**, hashtags and places: put the keywords in the caption, not only in hashtags or a comment. | Instagram search explainer, 2021 [official, archived] |
| **At most 5 hashtags per post/Reel** (since 2025-12-18); hashtags do not raise reach by themselves. | Social Media Today, 2025-12-18, reporting Instagram [secondary] |
| Caption limit **2,200 characters**; the cut before "more" varies by screen (no official count). | Meta API references via PostNext, 2026-10-31 [secondary] |
| Private replies to comments (comment → DM automation): one initial private reply per comment, normally within 7 days; later messages depend on the person replying. | Meta API rules via LinkPls, 2026-09-26 [secondary; check the API docs before building a flow] |

Never write "the algorithm favours captions with X words", "5 hashtags go viral", "one send is worth 10 likes" or "comment so the algorithm pushes it".

## 2. Inputs (from the edit, never invented)
Transcript (`words_cut.json`), the edit plan (what is on screen), names and numbers as spoken and checked, the product/repo pages used, the user's profile (voice, CTAs, Keymatic automation). Fields: `topic`, `audience`, `video_promise`, `specific_examples`, `proof`, `risk_of_overclaiming`, `primary_goal`, `cta_mechanism`, `target_keywords`, `brand_voice`. A claim the edit flagged as unverified stays as the speaker's own words or stays out.

## 3. Procedure
1. **Promise** — complete "This reel helps [audience] [specific gain] through [real content]". If it does not complete, the caption has no focus yet.
2. **One primary goal** — `reach_to_nonfollowers`, `shares`, `saves`, `comments`, `comment_to_dm`, `profile_follow`, `lead`, `sales`, `authority`, `education`. It picks the CTA; it does not steer the algorithm.
3. **Hooks** — draft 6–10 first lines from different angles (time saved, discovery, problem, list, comparison, grounded opinion); keep 2–3 finalists, not paraphrases of one.
4. **Body** — 1–3 concrete benefits or facts, each checked against the video. Nothing the video does not show.
5. **CTA** — one action that matches what exists: comment-to-DM only when the automation is live and the links are right ("Comenta REPOS que eu te mando os 5 links"); a genuine question when the reel ends on one.
6. **Search and hashtags** — the literal subject in the prose, 1–3 secondary terms people search, up to 5 hashtags that describe the topic (subject · 1–2 technical · audience/community · one true complement). No `#viral #fyp #explorepage`; never claim a tag is "strong" without current data.
7. **Review** — the rubric (§6) and `clideo post-caption caption.txt` (§7).

## 4. Shape
- **A. First line** — works alone when the rest is hidden: specific number/object + verifiable benefit + the right audience + proportional curiosity; the main idea within the first ~80–125 characters [practice]. Avoid "Você precisa ver isso!", unfounded superlatives, clickbait the video does not pay.
- **B. Value** — 1–3 sentences: what it is for, concrete examples (categories, not the whole script).
- **C. Honest curiosity** (optional) — reveal enough to orient; never a fake secret or danger.
- **D. One CTA** — save (checklists, tools), send (helps someone identifiable), comment (a real discussion or a promised material), follow (a recurring promise the reel proved), link/profile. A discreet second action at most; no evidence of a platform penalty for more, it is a clarity call.
- **E. Hashtags** — at the end, ≤ 5, all topical; fewer is fine.

Length [practice, test it]: compact ~120–300 characters without hashtags (fast discovery reels), balanced ~250–650, deep ~600–1,200 (tutorials, storytelling). One idea per paragraph, blank lines between hook / body / CTA, 0–2 emojis for a tech profile, **plain text only** (Instagram shows `**bold**` as typed). Brazilian Portuguese with the community's English terms (repo, open source, workflow) where those are the usual words.

Pick the structure from the material: a list reel opens with "quantity + function + benefit"; a story, a demo or a comparison does not get a forced "5 things".

| Reel type | Opening | Body | Primary CTA |
|---|---|---|---|
| Tool list | quantity + function + benefit | uses and categories | save, or get the links |
| Quick tutorial | the problem / result | prerequisite, gain | save |
| AI demo | the surprising action, shown | what the tool did, limits | send to someone relevant |
| Experiment / comparison | the finding | evidence and context | comment a real experience or opinion |
| Critique | a concrete thesis | support and limits | a genuine question |
| Behind the scenes | problem and progress | the decision made | follow the series |
| Product / service | problem + plausible result | proof, difference, conditions | visit or ask for a demo |

## 5. Reject
Guaranteed views, sales, followers or comments; own heuristics presented as platform facts; more than 5 hashtags or off-topic ones; claiming to have researched tag popularity without doing it; the script pasted as the caption; invented features, licences, benchmarks or results; misleading clickbait, fake scarcity, "comment for the algorithm"; stacked CTAs; Markdown; saying a result was caused by the caption without a test; mixing search optimisation with Reels distribution.

## 6. Review rubric (copy review, not a prediction)
Score 0–5 each: **relevance** (the right people recognise themselves) · **specificity** · **fidelity** (everything is in the video or a source) · **hook** (meaningful when truncated) · **clarity** · **rhythm** (every sentence adds) · **CTA** (simple, honest, one) · **discovery** (searchable terms, fitting tags) · **authenticity** (a person, not a template) · **cohesion** (matches the cover, audio and edit). 45/50 is not "90 % chance to go viral".

## 7. Pipeline and delivery
- After the reel is delivered (workflow.md §8, create.md delivery), write `artifacts/post-caption.txt` — plain text ready to paste — and run `clideo post-caption artifacts/post-caption.txt [--lang pt|en] [--keyword WORD]`: it fails on > 2,200 characters, > 5 hashtags, repeated or topic-less tags, Markdown and reach promises, and warns on a first line over 125 characters, more than two kinds of CTA, more than two emojis, words in caps, a missing comment keyword. Fix until OK.
- Copy it to `~/Desktop/<title> - legenda.txt` (file name in the user's language) and show it **first** in the hand-off, exactly as it will be pasted, with no text before it. After it, a diagnosis of at most 3 lines (goal · hook · CTA) and one alternative angle; A/B on request: 2–3 versions with clearly different angles and the same facts. "Only the caption" → only the caption.
- When the user shares results later: compare watch time relative to length, likes/reach, sends/reach (not all shares), saves/reach, comments/reach, comment → DM delivery with its denominator, non-follower reach share; similar topics and formats only; one variable at a time; read at fixed marks (24 h, 72 h, 7 days) as a method, not a platform rule. Trial Reels test content with non-followers but are not a randomised caption A/B.

## 8. Evals (cases a caption must survive)
1. Five real repos with a keyword CTA → names as spoken, "5 links" only if the DM flow exists. 2. No verifiable details → invent no names or numbers. 3. A technical reel with 2,000 characters of context → clarity over blind brevity. 4. "Hashtag viral pra 100 mil views" → decline the guarantee, offer specific tags. 5. A story without a list → no "5 things". 6. A DM CTA without automation → no promise to send. 7. Brazilian audience, English tech terms → balance them. 8. "Só me manda o texto" → only the text. 9. "3 variações A/B" → different angles, same facts. 10. A scientific project with limits → no hyperbole.

Example — the posted "calendário 2030" reel: `examples/calendario-2030/post-caption.txt` (comparison reel → the finding as the hook, the two models and what the robot has as the body, the reel's own closing question as the one CTA, five topical tags).
