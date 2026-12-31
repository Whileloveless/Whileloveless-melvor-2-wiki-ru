import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile,stat} from "node:fs/promises";
import path from "node:path";
import {test} from "node:test";
import {gunzipSync} from "node:zlib";

const siteRoot=path.resolve(process.argv[2] || "_site");
const baseUrl=new URL(process.argv[3] || "https://whileloveless.github.io/melvor-2-wiki-ru/");
const base=baseUrl.pathname.replace(/\/$/,"");
const origin=baseUrl.origin;
const file=part=>readFile(path.join(siteRoot,part),"utf8");
const canonical=(route)=>origin + base + route;

test("Russian home, permanent article and illustration work at the repository path", async () => {
  const home=await file("index.html");
  assert.match(home,/<html lang="ru"/);
  assert.match(home,/<title>Melvor Idle 2/);
  assert.ok(home.includes('rel="canonical" href="' + canonical("/") + '"'));
  assert.ok(home.includes('href="' + base + '/wiki/items/"'));
  assert.ok(home.includes('<link rel="preload" as="image" href="' + base + '/hero.webp">'));
  assert.ok(home.includes('src="' + base + '/site-config.js"'));
  const app=await file("app.js");
  const digest=createHash("sha256").update(app).digest("hex").slice(0,12);
  const entryScript="app." + digest + ".js";
  assert.ok(home.includes('src="' + base + '/' + entryScript + '"'));
  assert.equal(await file(entryScript),app);
  assert.ok(home.includes('action="' + base + '/wiki/search/"'));
  const item=await file("wiki/items/Shrimp/index.html");
  assert.match(item,/<h1>Креветка<\/h1>/);
  assert.doesNotMatch(item, /<link rel="preload" as="image"/);
  assert.ok(item.includes('property="og:url" content="' + canonical("/wiki/items/Shrimp/") + '"'));
  assert.ok(item.includes('property="og:image" content="' + canonical("/hero.webp") + '"'));
  assert.match(item,/21,74%/);
  assert.ok(item.includes('rel="canonical" href="' + canonical("/wiki/items/Shrimp/") + '"'));
  assert.ok(item.includes('href="' + base + '/wiki/items/RawShrimp/"'));
  assert.ok(item.includes('src="' + base + '/' + entryScript + '"'));
  assert.ok(item.includes('src="' + base + '/assets/1302-b41ed02d0947.webp"'));
  assert.ok((await stat(path.join(siteRoot,"assets/1302-b41ed02d0947.webp"))).size > 0);
});

test("sitemap points to real HTML pages without hash routes or encoded slashes", async () => {
  const sitemap=await file("sitemap.xml");
  const links=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match=>match[1].replaceAll("&amp;","&"));
  assert.equal(await file("sitemap.txt"),links.join("\n") + "\n");
  assert.ok(links.length >= 9607);
  assert.equal(new Set(links).size,links.length);
  for (const url of links) {
    assert.ok(url.startsWith(canonical("/")),url);
    assert.doesNotMatch(url,/[#?]|%2f|\/search\//i);
  }
  for (const route of ["/","/wiki/items/Shrimp/","/wiki/article/Currency~2FMelvorBase~3AGoldPieces/","/wiki/items/page/2/"]) {
    assert.ok(links.includes(canonical(route)),route);
    assert.ok((await stat(path.join(siteRoot,route.slice(1),"index.html"))).size > 0,route);
  }
  const next=await file("wiki/items/page/2/index.html");
  assert.ok(next.includes('href="' + base + '/wiki/items/page/3/"'));
  assert.ok(next.includes('rel="canonical" href="' + canonical("/wiki/items/page/2/") + '"'));
  const search=await file("wiki/search/index.html");
  const missing=await file("404.html");
  assert.match(search,/noindex, follow/);
  assert.match(missing,/data-static-not-found/);
  assert.match(missing,/noindex, follow/);
  assert.doesNotMatch(await file("robots.txt"),/Disallow: \/\s*$/m);
});

test("editorial guides, patch notes and item tips are accessible without JavaScript", async () => {
  const home = await file("index.html");
  const directory = await file("wiki/guides/index.html");
  const sitemap = await file("sitemap.xml");
  const guides = ["start", "progress", "combat", "quests", "mastery", "gold", "astrology", "herblore", "agility", "updates", "patch-0-11-8", "patch-0-11-9"];
  assert.match(home, /0\.11\.9-alpha/);
  assert.ok(home.includes('href="' + base + '/wiki/guides/patch-0-11-9/"'));
  assert.ok(home.includes('href="' + base + '/wiki/guides/start/"'));
  for (const guide of guides) {
    const route = "/wiki/guides/" + guide + "/";
    const html = await file(route.slice(1) + "index.html");
    assert.ok(directory.includes('href="' + base + route + '"'), route);
    assert.ok(sitemap.includes("<loc>" + canonical(route) + "</loc>"), route);
    assert.ok(html.includes('rel="canonical" href="' + canonical(route) + '"'), route);
    assert.match(html, /https:\/\/news\.melvoridle\.com\//, route);
    assert.ok([...html.matchAll(/<h2 id="/g)].length >= 4, route);
  }
  const gold = await file("wiki/guides/gold/index.html");
  assert.ok(home.includes('href="' + base + '/wiki/guides/gold/"'));
  assert.match(gold, /<caption>Базовый доход от продажи добычи<\/caption>/);
  assert.ok(gold.includes('href="' + base + '/wiki/article/~23~2Fmoney/"'));
  assert.ok(gold.includes('href="' + base + '/wiki/article/FishingRecipe~2FMelvorBase~3APebbleBank/"'));
  const update = await file("wiki/guides/updates/index.html");
  assert.match(update, /game-update-v0-11-7-alpha/);
  const latest = await file("wiki/guides/patch-0-11-9/index.html");
  assert.match(latest, /<time datetime="2026-12-16">/);
  assert.match(latest, /game-update-v0-11-9-alpha/);
  assert.match(latest, /одноразовое расширение банка на 50 ячеек/);
  assert.match(latest, /У старых находок эти сведения не появятся/);
  assert.ok(latest.includes('property="og:url" content="' + canonical("/wiki/guides/patch-0-11-9/") + '"'));
  assert.match(update, /для Android уже есть внутренние сборки/i);
  const oldPatch = await file("wiki/guides/patch-0-11-8/index.html");
  assert.match(oldPatch, /<time datetime="2026-12-02">/);
  assert.match(oldPatch, /game-update-v0-11-8-alpha/);
  assert.ok(oldPatch.includes('property="og:url" content="' + canonical("/wiki/guides/patch-0-11-8/") + '"'));
  const cover = home.split('</section>')[0];
  assert.ok(cover.includes('href="' + base + '/wiki/article/~23~2Fidle/"'));
  assert.ok(cover.includes('href="' + base + '/wiki/article/~23~2Fmoney/"'));
  const sword = await file("wiki/items/StoneSword/index.html");
  assert.match(sword, /Как сделать каменный меч/);
  assert.ok(sword.includes('href="' + base + '/wiki/guides/start/"'));
});

test("Agility training shortcut is documented in both guides and linked to its source", async () => {
  const skillGuide = await file("wiki/guides/agility/index.html");
  const patchGuide = await file("wiki/guides/patch-0-11-8/index.html");
  for (const html of [skillGuide, patchGuide]) {
    assert.match(html, /нажмите на панель с уровнем нужной техники/);
    assert.match(html, /игра откроет место её тренировки/);
    assert.match(html, /https:\/\/news\.melvoridle\.com\/game-update-v0-11-8-alpha\//);
  }
  assert.ok(skillGuide.includes('href="' + base + '/wiki/guides/patch-0-11-8/"'));
  assert.ok(patchGuide.includes('href="' + base + '/wiki/guides/agility/"'));
});

test("Ivory Athenaeum gear and both keys are documented without moving the Sunken Tower anchor", async () => {
  const guide = await file("wiki/guides/quests/index.html");
  const patch = await file("wiki/guides/patch-0-11-8/index.html");
  const quest = await file("wiki/quests/MQ12/index.html");
  assert.match(guide, /id="part-6">Как подготовиться к Затонувшей башне/);
  assert.match(guide, /id="part-7">Почему не открывается The Ivory Athenaeum/);
  assert.match(guide, /в комплекте навыка «Воровство», а не в боевом наборе/);
  assert.match(guide, /15 единиц шёлка .Silk, не Spider Silk. и 90 рун тела/);
  assert.match(guide, /Lower Floors.*Ivory Athenaeum Key.*в том же слоте.*Abyssal Vault Key/);
  assert.match(guide, /allthings\.how\/melvor-idle-2-ivory-athenaeum\//);
  assert.match(quest, /<h1>Атене[йи] из слоновой кости<\/h1>/);
  for (const html of [guide, patch]) {
    assert.ok(html.includes('href="' + base + '/wiki/quests/MQ12/"'));
    assert.match(html, /game-update-v0-11-8-alpha/);
  }
  assert.match(patch, /для The Ivory Athenaeum нужно надеть квестовое снаряжение/);
});

test("the expanded catalog and calculators are linked and included in the sitemap", async () => {
  const home = await file("index.html");
  const sitemap = await file("sitemap.xml");
  const directory = "/wiki/article/~23~2Ffamiglie/";
  const tools = ["/wiki/article/~23~2Fidle/","/wiki/article/~23~2Fmoney/"];
  for (const route of [directory,...tools]) {
    const html = await file(route.slice(1) + "index.html");
    assert.ok(home.includes('href="' + base + route + '"'),route);
    assert.ok(sitemap.includes("<loc>" + canonical(route) + "</loc>"),route);
    assert.ok(html.includes('rel="canonical" href="' + canonical(route) + '"'),route);
  }
  const categories = await file(directory.slice(1) + "index.html");
  assert.ok(categories.includes('href="' + base + '/wiki/catalog/?type=FarmingPlot"'));
  const plot = "/wiki/article/FarmingPlot~2FMelvorBase~3AAllotment1/";
  assert.ok(sitemap.includes("<loc>" + canonical(plot) + "</loc>"));
  assert.match(await file(plot.slice(1) + "index.html"),/<h1>Грядка 1<\/h1>/);
  assert.ok((await stat(path.join(siteRoot,"wiki-tools-data.json.gz"))).size > 0);
});

test("Russian translation fixes agree in article HTML and the browser search index", async () => {
  const cases = [
    ["Item/MelvorBase:MysticFireStaff", "wiki/items/MysticFireStaff", "Mystic Fire Staff", "Мистический огненный посох"],
    ["RecipeSubcategory/MelvorBase:RunecraftingPotion", "wiki/article/RecipeSubcategory~2FMelvorBase~3ARunecraftingPotion", "Runecrafting Potion", "Зелье изготовления рун"],
    ["ShopPurchase/MelvorBase:SteelFirePit", "wiki/article/ShopPurchase~2FMelvorBase~3ASteelFirePit", "Steel Fire Pit", "Стальное кострище"],
    ["ToolbeltSlot/MelvorBase:FiremakingGloves", "wiki/article/ToolbeltSlot~2FMelvorBase~3AFiremakingGloves", "Firemaking Gloves", "Перчатки для разведения огня"]
  ];
  const archive = async name => JSON.parse(gunzipSync(await readFile(path.join(siteRoot,name))));
  const index = await archive("article-index.json.gz");
  const glossary = /Позиция для бега|пожарная яма|пожаротушен|Пожарный Штаб|пожарная руна/i;
  assert.ok(!Object.values(index).some(([title]) => glossary.test(title)));
  for (const [id, route, original, translated] of cases) {
    const [ru, en, , pack] = index[id];
    assert.equal(ru, translated);
    assert.equal(en, original);
    assert.ok((await file(route + "/index.html")).includes("<h1>" + translated + "</h1>"));
    const articles = await archive("article-" + String(pack).padStart(3,"0") + ".json.gz");
    assert.ok(articles[id][0].includes(translated));
    assert.ok(!glossary.test(articles[id][0]));
  }
});

test("Rainbow Staff uses one slime in the recipe and ingredient card", async () => {
  const recipe = await file("wiki/article/ItemUpgrade~2FMelvorBase~3ARainbowStaff/index.html");
  const ingredient = await file("wiki/items/RainbowSlime/index.html");
  const staff = await file("wiki/items/RainbowStaff/index.html");
  const useRow = (ingredient.match(/<tr\b[^>]*>.*?<\/tr>/gs) || []).find(row => row.includes("ARainbowStaff"));
  assert.ok(useRow, "reverse recipe row");
  assert.doesNotMatch(recipe, /×2/);
  assert.equal((recipe.match(/×1<\/span>/g) || []).length, 2);
  assert.match(useRow, /×1<\/span>/);
  assert.doesNotMatch(useRow, /×2/);
  assert.match(ingredient, /×8<\/span>/, "unrelated slime forest cost is unchanged");
  assert.match(staff, /потратив одну единицу радужного слизня/);
  assert.ok(staff.includes('href="' + base + '/wiki/guides/patch-0-11-8/"'));
});

test("the updated Royal Bee Ring cost agrees across all supplier cards", async () => {
  const matchCost = /Королевский мед<\/a><span class="quantity"> ?(?:<\/span><\/span> <span class="quantity">)?×([0-9]+)<\/span>/g;
  const cases = [
    ["wiki/article/ItemUpgrade~2FMelvorBase~3ARoyalBeeRing/", ["2", "2"]],
    ["wiki/items/RoyalHoney/", ["25", "2"]],
    ["wiki/items/SilverRubyRing/", ["2"]],
    ["wiki/article/ArtisanRecipe~2FMelvorBase~3ASilverRubyRing/", ["2"]],
  ];
  for (const [route, amounts] of cases) {
    const html = await file(route + "index.html");
    assert.deepEqual([...html.matchAll(matchCost)].map(m => m[1]), amounts, route);
  }
  const item = await file("wiki/items/RoyalBeeRing/index.html");
  assert.match(item, /две единицы королевского мёда/);
  assert.ok(item.includes('href="' + base + '/wiki/guides/patch-0-11-8/"'));
});

test("the restored Attack guild task is documented on the skill, item and patch pages", async () => {
  const skill = await file("wiki/skills/Attack/index.html");
  const item = await file("wiki/items/DracolithRavagerAmulet/index.html");
  const patch = await file("wiki/guides/patch-0-11-8/index.html");
  for (const html of [skill, item, patch]) {
    assert.match(html, /в гильдии Атаки снова доступно задание/i);
    assert.match(html, /надеть амулет Dracolith Ravager/i);
  }
  assert.ok(patch.includes('href="' + base + '/wiki/skills/Attack/"'));
  assert.ok(patch.includes('href="' + base + '/wiki/items/DracolithRavagerAmulet/"'));
  assert.ok(patch.includes('https://news.melvoridle.com/game-update-v0-11-8-alpha/'));
});

test("the restored Thieving guild task requires obtaining Miners Boots, not equipping them", async () => {
  const skill = await file("wiki/skills/Thieving/index.html");
  const item = await file("wiki/items/MinersBoots/index.html");
  const patch = await file("wiki/guides/patch-0-11-8/index.html");
  for (const html of [skill, item, patch]) {
    assert.match(html, /в гильдию Воровства вернули задание ранга Adept/i);
    assert.match(html, /добыть сапоги шахтёра \(Miners Boots\) у шахтёра \(Miner\) в Келтесте/i);
    assert.match(html, /надевать сапоги для задания не нужно/i);
  }
  for (const route of ["skills/Thieving", "items/MinersBoots"]) {
    assert.ok(patch.includes('href="' + base + '/wiki/' + route + '/"'));
  }
  assert.match(patch, /game-update-v0-11-8-alpha/);
  assert.match(patch, /game-27079290\.zip/);
});


test("Cooking's recipe stop condition counts completions in 0.11.8-alpha", async () => {
  const skill = await file("wiki/skills/Cooking/index.html");
  const patch = await file("wiki/guides/patch-0-11-8/index.html");
  for (const html of [skill, patch]) {
    assert.match(html, /Create X Recipes/);
    assert.match(html, /считает завершения рецепта, а не количество еды/);
  }
  assert.match(patch, /https:\/\/news\.melvoridle\.com\/game-update-v0-11-8-alpha\//);
});

test("Bank Box guide and card explain the chest requirements and one-time exchange", async () => {
  const guide = await file("wiki/guides/patch-0-11-9/index.html");
  const box = await file("wiki/items/BankBox/index.html");
  const chest = "/wiki/article/ThievingRecipe~2FMelvorBase~3ALockedBankChest/";
  await stat(path.join(siteRoot, chest, "index.html"));
  assert.match(guide, /63-го уровня Воровства.*Столичный рынок.*Locked Bank Chest/);
  assert.match(guide, /комплект навыка «Воровство».*Lockpick.*Bank Chest Key/);
  assert.ok(guide.includes('href="' + base + '/wiki/items/BankBox/"'));
  assert.ok(guide.includes('href="' + base + chest + '"'));
  assert.match(box, /одноразовое расширение банка на 50 ячеек/);
  assert.match(box, /Цена в карточке взята из снимка каталога/);
  assert.ok(box.includes('href="' + base + '/wiki/guides/patch-0-11-9/"'));
});

test("fishing explains saved priority reset and localization stays separate from the patch number", async () => {
  const skill = await file("wiki/skills/Fishing/index.html");
  const latest = await file("wiki/guides/patch-0-11-9/index.html");
  const updates = await file("wiki/guides/updates/index.html");
  for (const html of [skill, latest]) {
    assert.match(html, /сбрасывает приоритетное место рыбалки, если вы больше не выполняете его требования/);
  }
  assert.match(updates, /18 декабря разработчики .*добавили китайскую локализацию/);
  assert.match(updates, /упрощённый и традиционный китайский/);
  assert.match(latest, /<time datetime="2026-12-16">/);
});

await test("combat guide distinguishes dungeon rewards from normal enemy loot", async () => {
  const combat = await file("wiki/guides/combat/index.html");
  const latest = await file("wiki/guides/patch-0-11-9/index.html");
  const note = "Обычная добыча монстра не выпадает из него в подземелье";
  assert.ok(combat.includes(note), "the combat guide must explain that normal monster loot is absent inside dungeons");
  assert.ok(latest.includes(note), "the patch guide must distinguish normal loot and dungeon rewards");
  assert.ok(combat.includes('href="https://news.melvoridle.com/game-update-v0-11-9-alpha/"'));
});

test("Misty Thicket monsters have corrected Russian names and retained English search names", async () => {
  const packed = async fileName => JSON.parse(gunzipSync(await readFile(path.join(siteRoot, fileName))));
  const index = await packed("article-index.json.gz");
  const cases = [
    ["SpiritStag", "Spirit Stag", "Призрачный олень", "Информация о призрачном олене", "Ствол Духа", "Информация о Spirit Stag"],
    ["WillOWisp", "Will O Wisp", "Блуждающий огонёк", "Информация о блуждающем огоньке", "О, Уилл, Wisp", "Будет ли Wisp информация"],
  ];
  for (const [slug, english, russian, label, oldName, oldLabel] of cases) {
    const id = "Enemy/MelvorBase:" + slug;
    const [ru, en, , pack] = index[id];
    assert.equal(ru, russian, slug + " search title");
    assert.equal(en, english, slug + " English search alias");
    const archive = await packed("article-" + String(pack).padStart(3, "0") + ".json.gz");
    const page = await file("wiki/monsters/" + slug + "/index.html");
    assert.ok(page.includes("<h1>" + russian + "</h1>"));
    for (const html of [page, archive[id][0]]) {
      assert.ok(html.includes('alt="' + russian + '"'), slug + " image label");
      assert.ok(html.includes('aria-label="' + label + '"'), slug + " accessibility label");
      assert.ok(!html.includes(oldName) && !html.includes(oldLabel), slug + " stale translation");
    }
  }
});

test("0.11.9-alpha equipment and Hunting notes appear on the corresponding cards", async () => {
  const cases = [
    ["items/WakingHelmet", "Защита после 0.11.9-alpha", "187 единиц защиты от обычного урона"],
    ["items/TreantNecklace", "Бонус атаки после 0.11.9-alpha", "+2 к атаке сосредоточенными заклинаниями (Focused Attack)"],
    ["quests/MQ6", "Требование к Охоте после 0.11.9-alpha", "Разработчики не указали уровень в патчноуте"],
  ];
  const guide = await file("wiki/guides/patch-0-11-9/index.html");
  assert.ok(guide.includes('id="part-4">Какие данные изменились'));
  assert.ok(guide.includes('id="part-5">Что починили в заданиях и рыбалке'));
  assert.ok(guide.includes('href="https://news.melvoridle.com/game-update-v0-11-9-alpha/"'));
  for (const [route, heading, detail] of cases) {
    const page = await file("wiki/" + route + "/index.html");
    const note = page.match(/<section class="wiki-article-note">.*?<\/section>/s)?.[0];
    assert.ok(note?.includes("<h2>" + heading + "</h2>"), route + " versioned note");
    assert.ok(note.includes(detail), route + " confirmed patch detail");
    assert.ok(note.includes('href="' + base + '/wiki/guides/patch-0-11-9/"'));
    assert.ok(guide.includes('href="' + base + "/wiki/" + route + '/"'));
  }
});

test("0.11.9-alpha non-combat item changes are visible beside older data", async () => {
  const cases = [
    ["CeedyrKnife", "+10% к количеству расходников для работы со зверями (Beast Consumable Quantity)"],
    ["LobsterSandwich", "225 золота вместо 160"],
  ];
  const guide = await file("wiki/guides/patch-0-11-9/index.html");
  assert.ok(guide.includes('id="part-4">Какие данные изменились'));
  for (const [slug, detail] of cases) {
    const page = await file("wiki/items/" + slug + "/index.html");
    const note = page.match(/<section class="wiki-article-note">.*?<\/section>/s)?.[0];
    assert.ok(note?.includes(detail), slug + " current patch detail");
    assert.ok(note.includes('href="' + base + '/wiki/guides/patch-0-11-9/"'));
    assert.ok(guide.includes('href="' + base + "/wiki/items/" + slug + '/"'));
  }
});


test("bank controls are documented in the beginner and current patch guides", async () => {
  const start = await file("wiki/guides/start/index.html");
  const patch = await file("wiki/guides/patch-0-11-9/index.html");
  for (const html of [start, patch]) {
    assert.match(html, /Sell All But 1/);
    assert.match(html, /по одному экземпляру выбранных предметов/);
    assert.match(html, /не захватывает предметы, скрытые поиском/);
    assert.match(html, /не более 50 вкладок; это не число ячеек/);
    assert.match(html, /Имена вкладок должны быть уникальны/);
    assert.ok(html.includes('href="https://news.melvoridle.com/game-update-v0-11-9-alpha/"'));
  }
  assert.ok(start.includes('href="' + base + '/wiki/guides/patch-0-11-9/"'));
  assert.ok(patch.includes('id="part-6">Почему в подземелье не падает обычная добыча'));
});

test("butterfly jars have accurate Russian titles and English search names", async () => {
  const packed = async fileName => JSON.parse(gunzipSync(await readFile(path.join(siteRoot, fileName))));
  const index = await packed("article-index.json.gz");
  const cases = [
    ["GreenButterflyinaJar", "Green Butterfly in a Jar", "Зелёная бабочка в банке", "Информация о зелёной бабочке в банке"],
    ["SkullButterflyinaJar", "Skull Butterfly in a Jar", "Бабочка-череп в банке", "Бабочка-череп в банке (недоступная ссылка)"],
    ["GhostlyButterflyinaJar", "Ghostly Butterfly in a Jar", "Призрачная бабочка в банке", "Информация о призрачной бабочке в банке"],
    ["CrescentButterflyinaJar", "Crescent Butterfly in a Jar", "Бабочка-полумесяц в банке", "Информация о бабочке-полумесяце в банке"],
    ["ToxicButterflyinaJar", "Toxic Butterfly in a Jar", "Ядовитая бабочка в банке", "Информация о ядовитой бабочке в банке"],
    ["GlowingCrescentButterflyinaJarCollectable", "Glowing Crescent Butterfly in a Jar (c)", "Светящаяся бабочка-полумесяц в банке (c)", "Информация о светящейся бабочке-полумесяце в банке (c)"],
  ];
  for (const [slug, english, russian, label] of cases) {
    const id = "Item/MelvorBase:" + slug;
    const [ru, en, , pack] = index[id];
    assert.equal(ru, russian, slug + " search title");
    assert.equal(en, english, slug + " English search alias");
    const archive = await packed("article-" + String(pack).padStart(3, "0") + ".json.gz");
    const page = await file("wiki/items/" + slug + "/index.html");
    assert.ok(page.includes("<h1>" + russian + "</h1>"));
    for (const html of [page, archive[id][0]]) {
      assert.ok(html.includes('alt="' + russian + '"'), slug + " image label");
      assert.ok(html.includes('aria-label="' + label + '"'), slug + " accessibility label");
    }
  }
});

test("0.11.9-alpha consumption note is limited to the four butterfly toolbelt items", async () => {
  const guide = await file("wiki/guides/patch-0-11-9/index.html");
  assert.ok(guide.includes('href="https://news.melvoridle.com/game-update-v0-11-9-alpha/"'));
  for (const slug of ["GreenButterflyinaJar", "SkullButterflyinaJar", "GhostlyButterflyinaJar", "CrescentButterflyinaJar"]) {
    const page = await file("wiki/items/" + slug + "/index.html");
    const note = page.match(/<section class="wiki-article-note">.*?<\/section>/s)?.[0];
    assert.ok(note?.includes("25% вместо 100%"), slug + " consumption probability");
    assert.ok(note.includes("не шанс добычи"));
    assert.ok(note.includes('href="' + base + '/wiki/guides/patch-0-11-9/"'));
    assert.ok(guide.includes('href="' + base + "/wiki/items/" + slug + '/"'));
  }
  for (const slug of ["ToxicButterflyinaJar", "GlowingCrescentButterflyinaJarCollectable"]) {
    const page = await file("wiki/items/" + slug + "/index.html");
    assert.doesNotMatch(page, /25% вместо 100%/);
  }
});

test("Evasion Charms have matching Russian item and shop names and versioned consumption guidance", async () => {
  const packed = async fileName => JSON.parse(gunzipSync(await readFile(path.join(siteRoot, fileName))));
  const index = await packed("article-index.json.gz");
  const cases = [
    ["MeleeEvasionCharm", "Melee Evasion Charm", "Талисман уклонения (ближний бой)", "Информация о талисмане уклонения (ближний бой)"],
    ["RangedEvasionCharm", "Ranged Evasion Charm", "Талисман уклонения (дальний бой)", "Информация о талисмане уклонения (дальний бой)"],
    ["MagicEvasionCharm", "Magic Evasion Charm", "Талисман уклонения (магия)", "Информация о талисмане уклонения (магия)"],
  ];
  const guide = await file("wiki/guides/agility/index.html");
  const patch = await file("wiki/guides/patch-0-11-9/index.html");
  for (const [slug, english, russian, label] of cases) {
    for (const type of ["Item", "ShopPurchase"]) {
      const id = type + "/MelvorBase:" + slug;
      const [ru, en, , pack] = index[id];
      assert.equal(ru, russian, id + " search title");
      assert.equal(en, english, id + " English alias");
      const archive = await packed("article-" + String(pack).padStart(3, "0") + ".json.gz");
      assert.ok(archive[id][0].includes('aria-label="' + label + '"'));
    }
    const card = await file("wiki/items/" + slug + "/index.html");
    assert.ok(card.includes("<h1>" + russian + "</h1>"));
    const note = card.match(/<section class="wiki-article-note">.*?<\/section>/s)?.[0];
    assert.ok(note?.includes("когда игрок использует другой стиль боя"));
    assert.ok(note.includes('href="' + base + '/wiki/guides/patch-0-11-9/"'));
    for (const html of [guide, patch]) {
      assert.ok(html.includes('href="' + base + "/wiki/items/" + slug + '/"'));
      assert.ok(html.includes('href="https://news.melvoridle.com/game-update-v0-11-9-alpha/"'));
    }
  }
  assert.ok(guide.includes("25 меток ловкости"));
  assert.ok(guide.includes("сборка 26724394"));
  const magic = await file("wiki/items/MagicEvasionCharm/index.html");
  assert.ok(magic.includes("+10% к рейтингу уклонения (Магия)"));
  assert.ok(!magic.includes("Магический костёр"), "incorrect bonfire hyperlink");
});

test("Silt Javelin names, source and effect agree with the bilingual catalog and patch guidance", async () => {
  const packed = async fileName => JSON.parse(gunzipSync(await readFile(path.join(siteRoot, fileName))));
  const index = await packed("article-index.json.gz");
  for (const [id, ru, en] of [
    ["Item/MelvorBase:SiltJavelin", "Илистый дротик", "Silt Javelin"],
    ["Enemy/MelvorBase:SiltMosquito", "Илистый комар", "Silt Mosquito"],
    ["DamageOverTimeEffect/MelvorBase:SiltBurns", "Иловые ожоги", "Silt Burns"],
    ["CombatPassive/MelvorBase:SiltBurns", "Иловые ожоги", "Silt Burns"],
  ]) {
    assert.deepEqual(index[id].slice(0, 2), [ru, en]);
  }
  const item = await file("wiki/items/SiltJavelin/index.html");
  const enemy = await file("wiki/monsters/SiltMosquito/index.html");
  assert.ok(item.includes("<h1>Илистый дротик</h1>"));
  assert.ok(enemy.includes("<h1>Илистый комар</h1>"));
  for (const page of [item, enemy]) {
    assert.ok(page.includes("Иловые ожоги"));
    assert.ok(page.includes("Илистый дротик"));
    assert.ok(page.includes("×35–70"));
    assert.ok(page.includes("12,50%"));
    assert.ok(page.includes("10 тиков, по одному каждые 0,4 с"));
    assert.doesNotMatch(page, /Ильт Джавелин|Истленый комар|Истел Москито|Илт Бёрнс/);
  }
  const note = item.match(/<section class="wiki-article-note">.*?<\/section>/s)?.[0];
  assert.ok(note?.includes("ошибочную пометку"));
  assert.ok(note.includes("точный расход"));
  assert.ok(note.includes('href="' + base + '/wiki/guides/patch-0-11-9/"'));
  const patch = await file("wiki/guides/patch-0-11-9/index.html");
  assert.ok(patch.includes('href="' + base + '/wiki/items/SiltJavelin/"'));
  assert.ok(patch.includes('href="https://news.melvoridle.com/game-update-v0-11-9-alpha/"'));
});

test("Agility guide distinguishes technique unlocks from the 0.11.9 obstacle fix", async () => {
  const guide = await file("wiki/guides/agility/index.html");
  const patch = await file("wiki/guides/patch-0-11-9/index.html");
  for (const html of [guide, patch]) {
    assert.ok(html.includes("Прыжки (Jumping) вместо балансирования (Balancing)"));
    assert.ok(html.includes("не все препятствия"));
    assert.ok(html.includes('href="https://news.melvoridle.com/game-update-v0-11-9-alpha/"'));
  }
  assert.ok(guide.includes("сборка 26724394"));
  assert.ok(guide.includes("Прыжки — 10"));
  assert.ok(guide.includes("Балансирование — 55"));
  for (const slug of ["Jumping", "Balancing"]) {
    const route = "/wiki/article/AgilityTechnique~2FMelvorBase~3A" + slug + "/";
    assert.ok(guide.includes('href="' + base + route + '"'));
    const card = await file(route.slice(1) + "index.html");
    const note = card.match(/<section class="wiki-article-note">.*?<\/section>/s)?.[0];
    assert.ok(note?.includes("Прыжки (Jumping) вместо балансирования (Balancing)"));
    assert.ok(note.includes('href="' + base + '/wiki/guides/agility/"'));
  }
});

test("Astrology distinguishes the constellation marker from blocked node status in 0.11.9", async () => {
  const guide = await file("wiki/guides/astrology/index.html");
  const patch = await file("wiki/guides/patch-0-11-9/index.html");
  const skill = await file("wiki/skills/Astrology/index.html");
  assert.ok(guide.includes("зелёная метка в списке созвездий"));
  const note = skill.match(/<section class="wiki-article-note">.*?<\/section>/s)?.[0];
  for (const html of [guide, patch, note]) {
    assert.ok(html?.includes("оранжевый значок узла"));
    assert.ok(html.includes("знаний хватает, но не выполнено другое условие"));
  }
  for (const html of [guide, patch]) {
    assert.ok(html.includes('href="https://news.melvoridle.com/game-update-v0-11-9-alpha/"'));
  }
  assert.ok(patch.includes('href="' + base + '/wiki/guides/astrology/"'));
  assert.ok(guide.includes('href="' + base + '/wiki/guides/patch-0-11-9/"'));
});

test("Astral Rune cards distinguish the mastery fix from the older recipe data", async () => {
  const skill = await file("wiki/skills/Runecrafting/index.html");
  const item = await file("wiki/items/AstralRune/index.html");
  const patch = await file("wiki/guides/patch-0-11-9/index.html");
  for (const html of [skill, item]) {
    const note = html.match(/<section class="wiki-article-note">.*?<\/section>/s)?.[0];
    assert.ok(note?.includes("учитываются в мастерстве рун (Rune Mastery)"));
    assert.ok(note.includes("снимок Steam 26724394"));
    assert.ok(note.includes("75-й уровень изготовления рун"));
    assert.ok(note.includes("чистая эссенция и звёздная пыль"));
    assert.ok(note.includes('href="' + base + '/wiki/guides/patch-0-11-9/"'));
  }
  assert.ok(patch.includes("учитываются в мастерстве рун (Rune Mastery)"));
  assert.ok(patch.includes('href="' + base + '/wiki/items/AstralRune/"'));
  assert.ok(patch.includes('href="' + base + '/wiki/skills/Runecrafting/"'));
  assert.ok(patch.includes('href="https://news.melvoridle.com/game-update-v0-11-9-alpha/"'));
});

test("Farming and Wine explain the 0.11.9 automation estimate and separate paid actions", async () => {
  const skill = await file("wiki/skills/Farming/index.html");
  const wine = await file("wiki/items/Wine/index.html");
  const patch = await file("wiki/guides/patch-0-11-9/index.html");
  for (const html of [skill, wine]) {
    const note = html.match(/<section class="wiki-article-note">.*?<\/section>/s)?.[0];
    assert.ok(note?.includes("оценку расхода вина по категориям"));
    assert.ok(note.includes("Автопосадка и автосбор оплачиваются отдельно"));
    assert.ok(note.includes("остатки семян и компоста"));
    assert.ok(note.includes('href="' + base + '/wiki/guides/patch-0-11-9/"'));
  }
  assert.ok(patch.includes("оценку расхода вина по категориям"));
  assert.ok(patch.includes("Автопосадка и автосбор оплачиваются отдельно"));
  assert.ok(patch.includes('href="' + base + '/wiki/skills/Farming/"'));
  assert.ok(patch.includes('href="' + base + '/wiki/items/Wine/"'));
  assert.ok(patch.includes('href="https://news.melvoridle.com/game-update-v0-11-9-alpha/"'));
  assert.ok(patch.includes('href="https://melvoridle2guide.com/skills/farming/#how-much-wine-farming-automation-costs"'));
});

test("Farmhand purchases have precise Russian names, requirements and bilingual search", async () => {
  const index = JSON.parse(gunzipSync(await readFile(path.join(siteRoot, "article-index.json.gz"))));
  const skill = await file("wiki/skills/Farming/index.html");
  const shop = await file("wiki/article/EntityConfig~2FMelvorBase~3AShop/index.html");
  const tiers = [["I", 5, 30, "150,000"], ["II", 30, 50, "750,000"], ["III", 50, 80, "5,000,000"], ["IV", 80, 99, "10,000,000"]];
  for (const [i, [tier, level, limit, cost]] of tiers.entries()) {
    const name = "Работник фермы " + tier;
    const slug = "ShopPurchase~2FMelvorBase~3AFarmhand" + tier;
    assert.deepEqual(index["ShopPurchase/MelvorBase:Farmhand" + tier].slice(0, 2), [name, "Farmhand " + tier]);
    const html = await file("wiki/article/" + slug + "/index.html");
    assert.ok(html.includes("<h1>" + name + "</h1>"));
    assert.ok(html.includes('aria-label="Информация о работнике фермы ' + tier + '"'));
    assert.ok(html.includes("Уровень " + level));
    assert.ok(html.includes("уровень земледелия ниже " + limit));
    assert.ok(html.includes("Для оплаты его работы используется вино."));
    assert.ok(html.includes(cost));
    if (i > 0) {
      const previous = tiers[i - 1][0];
      assert.ok(html.includes('href="' + base + '/wiki/article/ShopPurchase~2FMelvorBase~3AFarmhand' + previous + '/"'));
      assert.ok(html.includes("Работник фермы " + previous + "</a>"));
    }
    for (const linked of [skill, shop]) {
      assert.ok(linked.includes(name + "</a>"));
      assert.ok(linked.includes('href="' + base + '/wiki/article/' + slug + '/"'));
      assert.doesNotMatch(linked, /Фермерский я|Фармацевт II|Фармакологическая IV/);
    }
  }
});
