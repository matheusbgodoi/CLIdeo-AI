# Example — Golden Hour Anime: "Keymatic — golden hour"

A ~20 s vertical anime short (1080×1920, 24 fps) in the Golden Hour Anime style (`references/golden-hour-anime.md`):
golden-hour sky over a city of terracotta roofs → comment notes rise from the windows and bury the creator in her
rooftop glasshouse → the Keymatic robot, asleep under ivy on a shelf, wakes → folds each note into an orange origami
bird and releases the flock → the birds land at lit windows (the DM arrives) → tea on the rooftop at sunset, a sprout
on the robot's head. Approved by the user on 2026-11-03.

Render in the engine workspace:
```bash
cp -R keymatic-anime.tsx keymatic-anime $CLIDEO_ENGINE/src/clideo/projects/   # and register it in projects/index.ts
echo '{"blocks": [], "durationInSeconds": 20, "fps": 24}' > plan.json
clideo render keymatic-anime plan.json picture.mp4 --muted --concurrency=6   # ~25 s on an M5
```
The approved cut's sound: ~25 effects generated with ElevenLabs sound generation (one per event: phone buzzes, paper
swirl, robot boot, servo, origami folds, the flock, receipt chimes, a cup on stone) plus city and glasshouse
ambiences, and a low constant bed from the user's licensed library — not shipped.
