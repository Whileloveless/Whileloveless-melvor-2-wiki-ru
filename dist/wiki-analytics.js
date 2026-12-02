(() => {
  "use strict";
  const counter = document.currentScript?.dataset.metrikaId;
  const scope = "/Whileloveless-melvor-2-wiki-ru/";
  if (!/^\d{5,12}$/.test(counter ?? "") || location.origin !== "https://whileloveless.github.io" ||
      !location.pathname.startsWith(scope)) return;

  const key = "melvor-wiki-analytics-v1:" + counter;
  const disabled = "disableYaCounter" + counter;
  let choice;
  try { choice = localStorage.getItem(key); } catch { /* No persisted choice. */ }
  let started = false;
  let panel;

  function start() {
    if (started || choice !== "on") return;
    started = true;
    window[disabled] = false;
    window.ym ||= function () { (window.ym.a ||= []).push(arguments); };
    window.ym.l = Date.now();
    const tag = document.createElement("script");
    tag.async = true;
    tag.referrerPolicy = "origin";
    tag.src = "https://mc.yandex.ru/metrika/tag.js";
    document.head.append(tag);
    window.ym(Number(counter),"init",{
      defer:true, clickmap:false, trackLinks:false, accurateTrackBounce:false, webvisor:false, ecommerce:false, disableYtm:true,
    });
    let referer = "";
    try {
      const previous = new URL(document.referrer);
      if (previous.protocol === "https:" || previous.protocol === "http:") referer = previous.origin + "/";
    } catch { /* Direct visit. */ }
    const page = new URL(location.pathname,location.origin);
    if (new URL(location.href).searchParams.get("utm_source") === "steam") {
      page.searchParams.set("utm_source","steam");
      page.searchParams.set("utm_medium","referral");
    }
    window.ym(Number(counter),"hit",page.href,{ referer, title:"Melvor Idle 2 Вики" });
  }

  function button(label, action) {
    const node = document.createElement("button");
    node.type = "button";
    node.textContent = label;
    node.addEventListener("click",action);
    return node;
  }

  function choose(value) {
    const reload = started && value === "off";
    choice = value;
    window[disabled] = value !== "on";
    try { localStorage.setItem(key,value); } catch { /* This page still respects the choice. */ }
    panel?.remove();
    panel = undefined;
    if (reload) location.reload?.();
    else {
      start();
      settings.focus();
    }
  }

  function show() {
    if (panel) return;
    panel = document.createElement("section");
    panel.className = "wiki-analytics-choice";
    panel.setAttribute("aria-label","Настройки аналитики");
    const text = document.createElement("p");
    text.textContent = "Если разрешите, Яндекс Метрика будет считать просмотры и источники переходов. Запись действий и реклама отключены. Выбор можно изменить внизу страницы.";
    const privacy = document.createElement("a");
    privacy.href = "https://yandex.ru/legal/confidential/";
    privacy.textContent = "Политика Яндекса";
    const actions = document.createElement("div");
    actions.append(button("Без аналитики",() => choose("off")),button("Разрешить аналитику",() => choose("on")),privacy);
    panel.append(text,actions);
    document.body.append(panel);
  }

  const settings = button("Настройки аналитики",show);
  settings.className = "wiki-analytics-settings";
  document.querySelector(".footer-links")?.append(settings);
  window[disabled] = choice !== "on";
  if (choice === "on") start();
  else if (choice !== "off") show();
})();
