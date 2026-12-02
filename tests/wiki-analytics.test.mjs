import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { test } from "node:test";

const url = "https://whileloveless.github.io/Whileloveless-melvor-2-wiki-ru/wiki/search/?q=private";
function browser({ path = url, previous = null } = {}) {
  const elements = [];
  const script = readFileSync(new URL("../dist/wiki-analytics.js", import.meta.url), "utf8");
  const handlers = {};
  const interactions = {};
  const createElement = tag => {
    const element = { tag, append(...kids) { this.children = kids; }, addEventListener(type, cb) { this[type] = cb; },
      remove() { this.removed = true; }, focus() {}, setAttribute() {} };
    elements.push(element);
    return element;
  };
  const ctx = { URL, location:new URL(path), document:{
    currentScript:{ dataset:{ metrikaId:"12345678" } }, head:{ append: el => { el.loaded = true; } },
    body:{ append: () => {} }, querySelector: () => ({append: () => {}}), referrer:"https://steamcommunity.com/path?private",
    createElement,
  }, localStorage:{ getItem: () => previous, setItem: (key,v) => { interactions[key] = v; } },
  addEventListener: (k,cb) => { handlers[k] = cb; }, history:{}, setTimeout, clearTimeout };
  ctx.window=ctx;
  runInNewContext(script,ctx);
  return { elements, ctx, interactions, button:s => elements.find(el => el.tag === "button" && el.textContent === s) };
}
test("does not contact analytics until the visitor chooses to allow it", () => {
  const b = browser();
  assert.equal(b.elements.filter(el => el.loaded).length,0);
  assert.equal(b.ctx.ym,undefined);
  b.button("Отказаться").click();
  assert.equal(b.elements.filter(el => el.loaded).length,0);
  assert.deepEqual(Object.values(b.interactions),["off"]);
});
test("consent sends only a sanitized page and origin; the visitor can revoke it", () => {
  const b = browser();
  b.button("Разрешить").click();
  assert.equal(b.elements.filter(el => el.loaded).length,1);
  const queue = b.ctx.ym.a;
  const init = queue[0][2];
  assert.equal(init.defer,true);
  assert.equal(init.webvisor,false);
  assert.equal(init.clickmap,false);
  assert.equal(queue[1][1],"hit");
  assert.equal(queue[1][2],url.split("?")[0]);
  assert.equal(queue[1][3].referer,"https://steamcommunity.com/");
  b.button("Настройки аналитики").click();
  b.elements.findLast(el => el.tag === "button" && el.textContent === "Отказаться").click();
  assert.equal(b.ctx.disableYaCounter12345678,true);
});
test("a previous yes counts the next page, but the root blog never loads a tag", () => {
  assert.equal(browser({previous:"on"}).elements.filter(el => el.loaded).length,1);
  assert.equal(browser({previous:"on",path:"https://whileloveless.github.io/"}).elements.length,0);
});

test("the compact prompt names Yandex, keeps two clear choices and links to privacy", () => {
  const b = browser();
  const panel = b.elements.find(el => el.className === "wiki-analytics-choice");
  const [copy, actions] = panel.children;
  assert.ok(copy.textContent.length <= 95);
  assert.match(copy.textContent, /Яндекс Метрике.*просмотры и источники переходов/);
  assert.equal(copy.children[0].href, "https://yandex.ru/legal/confidential/");
  assert.deepEqual(actions.children.map(el => el.textContent), ["Отказаться", "Разрешить"]);
});
