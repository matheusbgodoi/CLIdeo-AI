# Examples — Golden Hour Anime

Two films with the same cast (`keymatic-anime/cast/`, rig v2) and sets (`keymatic-anime/shots/sets.ts`, `interior.ts`).

## "Keymatic — golden hour" (`keymatic-anime`)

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

## "Keymatic — no horário certo" ("right on time", `keymatic-scheduled`)

A 30 s sequel about scheduled posts (1080×1920, 24 fps, seven shots, three dissolves): she pegs the day's posts — little
painted polaroids, each with a clock showing its hour — on a line under the glass and leaves in her sunhat; the robot
waves goodbye; the day passes and each card folds into a paper bird and flies out at its hour; she swings over the
valley while her phone fills with hearts; the birds land at the town's windows; across the street a neighbour still
posting by hand watches them go by, palm on the glass; sunset on the rooftop, a fist bump. Approved and posted by the
user on 2026-11-03, then re-rendered with the corrected rig (continuous limbs, anatomical thumbs, grips that wrap).

```bash
cp -R keymatic-anime keymatic-scheduled keymatic-scheduled.tsx $CLIDEO_ENGINE/src/clideo/projects/   # register keymatic-scheduled in projects/index.ts
echo '{"blocks": [], "durationInSeconds": 30, "fps": 24}' > plan.json
clideo render keymatic-scheduled plan.json picture.mp4 --muted --concurrency=6   # ~50–80 s on an M5
```
Its sound: the first film's music bed from the user's licensed library (not shipped), 70 effects placed on the shot
event tables (`A1_EVENTS` … `A7_EVENTS`): the first film's generated effects plus eight new ones (cards tapped,
clothes-peg clicks, a time-lapse clock, a rope creak, hilltop wind, phone typing, a palm on glass, a surprise blip).

## Rig sheet (`keymatic-rig-sheet.tsx`)
Not a film: frame N renders panel N — the wave (her and the robot), a phone held upright, sitting (hands on the lap,
a phone), the swing (fists on the ropes) and a right × left hand matrix (wave / phone / rope / rest). Render it after
any change to the cast and zoom on the hands (`references/golden-hour-anime.md`, Character rig rules).

Panels 5 and 6 cover the reusable contact and cup actions in `keymatic-anime/cast/gestures.ts`. The low greeting
uses `herFistBumpArm(pose, side, fistCentre, amount)`; the handle-side cup lift uses
`holdCoffee(pose, lift, time, sip)`. Both preserve the accepted proportions. Copy the current shared cast before a
new film and import these actions instead of copying an old film's local pose code. Character corrections must
return to this repository with a regression test; see the reference's correction-persistence workflow.
