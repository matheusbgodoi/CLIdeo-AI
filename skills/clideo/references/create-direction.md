# Create mode — art direction and motion (the approved bar)

Reference look: clean, smooth, product-first — kinetic type on calm paper, one drawn line that leads the eye,
real UI as flat cards, real devices in soft studio light (sources.md, "create": approved ad + ClickUp 4.0 launch
film as the user's reference). Values are starting points (heuristics) — judge on frames, then on playback.

## Do
- **One protagonist per beat**; the headline (or caption) sits on calm space in the head zone, never over the UI.
- **Kinetic type**: words rise 60 % of their height with a blur from 14 px to 0, ease-out (cubic-bezier .23,1,.32,1),
  0.7 s, 60 ms stagger; exit with ease-in-out, a short rise and blur. (`kit/motion.js` `words` / `wordsAt`.)
- **One stroke weight** for graphics (3–4 px lines, 9 px underline), eased draws, no boil, no misregistration:
  rings that open around a notification, a single trail when something travels, an underline on the spoken CTA word.
- **Real product walkthrough**: the real wizard order; each step on screen long enough to read
  (≈ 1.5–2 s; typing at 0.05–0.11 s per state); the payoff (e.g. the message preview the customer receives) held ~1 s.
  Show where it runs (a browser bar with the product domain) so it does not read as desktop-only; show it on the
  phone too when the product is mobile-friendly.
- **Camera**: spring arrivals or a crisp ease-in-out whip; low handheld drift while it holds; rack focus (blur the
  layer that is not the subject) instead of cutting to a white or flat veil.
- **People in the story** (commenters, customers): fictional, each with their own face; no real customers.
- **Formats**: compose 9:16 and 16:9 separately. On a wide card zoom out until it shows about as much page height as
  the vertical card (`AppCard` `cover`), otherwise the crop turns into an unreadable strip.

## Don't (each one was rejected in review)
- Hand-drawn/"Spider-Verse" scribbles over product UI — read as messy where the viewer must read.
- White or flat veils between scenes; screens that detach from the device; stylised CG devices.
- Magnifier cards cropped from a moving frame (they showed blank or wrong regions); flashes of intermediate states.
- A walkthrough faster than the voice can name it; skipping the step the voice is describing.
- Music that ducks and swells with the voice (pumping) — keep a constant bed.
- Dropping the brand's key offer line (free tier, no card) to save time.
- Heart emojis or cute tone in a company's caption/bio when the profile says "company voice".

## Checks on frames (before any final render)
Contact sheet every 0.5 s of each format; pairs before/after every transition; the CTA end card at full size;
captions never overlapping the card or the device; nothing important under the platform UI (dead zones).
