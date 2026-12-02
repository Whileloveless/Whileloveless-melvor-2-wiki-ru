import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { gunzipSync } from "node:zlib";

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

test("the gold guide compares five documented methods and is linked from the homepage", () => {
  const guide = wiki.guideBody(path, "gold");
  assert.match(wiki.guides.gold.name, /фармить золото в Melvor Idle 2/);
  assert.match(guide, /<caption>Базовый доход от продажи добычи<\/caption>/);
  assert.match(guide, /26724394/);
  assert.match(guide, /не замер на 0\.11\.8-alpha/);
  assert.match(guide, /href="\/wiki\/article\/%23%2Fmoney"/);
  assert.match(wiki.home(path), /href="\/wiki\/guides\/gold"/);
  assert.match(wiki.searchResults(path, "фармить золото"), /href="\/wiki\/guides\/gold"/);
  const snapshot = JSON.parse(gunzipSync(readFileSync(new URL("../dist/wiki-tools-data.json.gz", import.meta.url))));
  const rows = [...guide.match(/<tbody>([\s\S]*?)<\/tbody>/)[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)];
  assert.equal(rows.length, 5);
  for (const [,row] of rows) {
    const [,encoded] = row.match(/href="\/wiki\/article\/([^"]+)"/);
    const method = snapshot.money.find(method => method.key === decodeURIComponent(encoded));
    assert.ok(method, encoded);
    const [revenue, spent, seconds] = method.levels[method.level];
    const expected = Math.round((revenue - spent) * 3600 / seconds);
    const displayed = Number(row.match(/<td class="numeric">([\d\s]+)<\/td>/)[1].replace(/\s/g,""));
    assert.equal(displayed, expected, method.key);
  }
});
