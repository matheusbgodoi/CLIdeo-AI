// The comparison of a model with its references: a faithful view passes, a wrong outline fails and says where.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { python } from "../skills/clideo/scripts/paths.mjs";

const scratch = mkdtempSync(join(tmpdir(), "clideo-views-"));
after(() => rmSync(scratch, { recursive: true, force: true }));
const [bin, ...flags] = python();
const style = (...args) => spawnSync(process.execPath, ["bin/clideo.mjs", "style", ...args], { encoding: "utf8" });

execFileSync(bin, [...flags, "-c", `
import os, sys
from PIL import Image, ImageDraw
root = sys.argv[1]
def bust(size, scale, x, back, hair, alpha):
    im = Image.new("RGBA", size, (0, 0, 0, 0) if alpha else back)
    d = ImageDraw.Draw(im)
    at = lambda a, b, c, e: (x + a * scale, 40 + b * scale, x + c * scale, 40 + e * scale)
    d.ellipse(at(-hair, 0, hair, 210), fill=(20, 18, 18, 255))
    d.ellipse(at(-70, 40, 70, 200), fill=(190, 120, 80, 255))
    d.rectangle(at(-25, 190, 25, 250), fill=(190, 120, 80, 255))
    d.polygon([(x + a * scale, 40 + b * scale) for a, b in ((-60, 240), (60, 240), (150, 400), (-150, 400))], fill=(200, 80, 30, 255))
    return im if alpha else im.convert("RGB")
for folder in ("refs", "good", "bad"):
    os.makedirs(f"{root}/{folder}")
for name in ("front", "back"):
    bust((500, 480), 1.0, 250, (224, 224, 224, 255), 85, False).save(f"{root}/refs/{name}.png")
    bust((900, 760), 1.6, 500, None, 85, True).save(f"{root}/good/{name}.png")
    bust((900, 760), 1.6, 500, None, 85 if name == "front" else 150, True).save(f"{root}/bad/{name}.png")
`, scratch]);

test("a model that matches from every side passes at another size and place", () => {
  const r = style("views", join(scratch, "refs"), join(scratch, "good"), join(scratch, "a"));
  assert.equal(r.status, 0, r.stderr);
  const { views } = JSON.parse(readFileSync(join(scratch, "a", "report.json")));
  assert.ok(views.front.overlap > 0.97 && views.back.overlap > 0.97, JSON.stringify(views));
});

test("a view with too much hair fails by name, and a missing view is not ignored", () => {
  const r = style("views", join(scratch, "refs"), join(scratch, "bad"), join(scratch, "b"));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /VIEWS: back overlaps/);
  const { views } = JSON.parse(readFileSync(join(scratch, "b", "report.json")));
  assert.ok(views.front.overlap > 0.97);
  assert.ok(views.back.widest[0].model > views.back.widest[0].reference);
  rmSync(join(scratch, "bad", "front.png"));
  assert.match(style("views", join(scratch, "refs"), join(scratch, "bad"), join(scratch, "c")).stderr, /no render for front/);
});

test("pairs cuts picture and render into the same tiles", () => {
  const r = style("pairs", join(scratch, "refs", "front.png"), join(scratch, "refs", "front.png"), join(scratch, "tiles"), "2");
  assert.equal(r.status, 0, r.stderr);
  for (const name of ["row1-col1.jpg", "row2-col2.jpg"]) assert.ok(existsSync(join(scratch, "tiles", name)));
  assert.notEqual(style("pairs", "nothing.png", "nothing.png", join(scratch, "none")).status, 0);
});
