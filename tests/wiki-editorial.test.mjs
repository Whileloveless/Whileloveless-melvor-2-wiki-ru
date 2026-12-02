import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const wiki = runInNewContext(readFileSync(new URL("../dist/editorial.js", import.meta.url), "utf8") + "\nwikiEditorial");
const path = (group, id) => "/wiki/" + group + (id ? "/" + encodeURIComponent(id) : "");

test("the homepage links to both calculators before the guides and to the latest patch", () => {
  const home = wiki.home(path);
  const cover = home.split("</section>")[0];
  assert.match(cover, /href="\/wiki\/article\/%23%2Fidle">AFK-бой/);
  assert.match(cover, /href="\/wiki\/article\/%23%2Fmoney">Золото в час/);
  assert.match(home, /<time datetime="2026-12-02">/);
  assert.match(home, /href="\/wiki\/guides\/patch-0-11-8">Патч 0\.11\.8-alpha/);
});

test("December patch has a stable searchable guide, source, and explains the loot numbers", () => {
  assert.match(wiki.guides["patch-0-11-8"]?.name ?? "", /0\.11\.8-alpha/);
  const patch = wiki.guideBody(path, "patch-0-11-8");
  assert.match(patch, /<time datetime="2026-12-02">/);
  assert.match(patch, /news\.melvoridle\.com\/game-update-v0-11-8-alpha\//);
  assert.match(patch, /не шанс выпадения конкретного предмета/);
  const updates = wiki.guideBody(path, "updates");
  assert.match(updates, /href="\/wiki\/guides\/patch-0-11-8"/);
  assert.match(updates, /<h2 id="part-1">Как теперь смотреть характеристики предметов/);
  assert.match(wiki.searchResults(path, "0.11.8-alpha"), /href="\/wiki\/guides\/patch-0-11-8"/);
});
