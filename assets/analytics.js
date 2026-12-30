/* Shared GA4 setup for nakayamaworks.jp. Measurement IDs are public identifiers. */
(() => {
  "use strict";
  if (window.NakayamaAnalytics) return;

  const measurementId = "G-3HKCSYJCX7";
  const googleTagId = "GTM-PCV9RPP7";
  const storageKey = "nw-analytics-consent-v1";
  const preferenceLifetime = 180 * 24 * 60 * 60 * 1000;
  const production = location.protocol === "https:" &&
    ["nakayamaworks.jp", "www.nakayamaworks.jp"].includes(location.hostname);
  const scriptUrl = document.currentScript.src;
  const language = document.documentElement.lang || "ja";
  const copies = {
    ja: ["アクセス解析について", "サイト改善のため、許可した場合にGoogle アナリティクスとCookieを利用します。拒否してもサイトを利用できます。", "許可する", "拒否する", "アクセス解析設定", "詳しい説明"],
    en: ["Website analytics", "With your permission, we use Google Analytics and cookies to improve this website. You can use the site if you decline.", "Allow", "Decline", "Analytics settings", "Privacy details"],
    es: ["Analítica del sitio", "Con tu permiso, usamos Google Analytics y cookies para mejorar este sitio. Puedes seguir usándolo si lo rechazas.", "Permitir", "Rechazar", "Ajustes de analítica", "Privacidad"],
    "pt-BR": ["Análise do site", "Com sua permissão, usamos o Google Analytics e cookies para melhorar este site. Você pode usar o site mesmo se recusar.", "Permitir", "Recusar", "Configurar análise", "Privacidade"],
    ko: ["웹사이트 이용 분석", "허용하시면 사이트 개선을 위해 Google 애널리틱스와 쿠키를 사용합니다. 거부해도 사이트를 이용할 수 있습니다.", "허용", "거부", "이용 분석 설정", "개인정보 안내"],
    "zh-Hant": ["網站使用分析", "經您允許後，我們會使用 Google Analytics 和 Cookie 改善網站。拒絕不影響您使用本網站。", "允許", "拒絕", "分析設定", "隱私說明"],
    "zh-Hans": ["网站使用分析", "经您允许后，我们会使用 Google Analytics 和 Cookie 改善网站。拒绝不影响您使用本网站。", "允许", "拒绝", "分析设置", "隐私说明"],
    de: ["Website-Analyse", "Mit Ihrer Zustimmung verwenden wir Google Analytics und Cookies, um diese Website zu verbessern. Sie können die Website auch bei Ablehnung nutzen.", "Erlauben", "Ablehnen", "Analyse-Einstellungen", "Datenschutz"],
    fr: ["Analyse du site", "Avec votre accord, nous utilisons Google Analytics et des cookies pour améliorer ce site. Vous pouvez l’utiliser même si vous refusez.", "Autoriser", "Refuser", "Réglages d’analyse", "Confidentialité"],
    it: ["Analisi del sito", "Con il tuo consenso utilizziamo Google Analytics e cookie per migliorare questo sito. Puoi usare il sito anche se rifiuti.", "Consenti", "Rifiuta", "Impostazioni analisi", "Privacy"],
    id: ["Analisis situs", "Dengan izin Anda, kami menggunakan Google Analytics dan cookie untuk meningkatkan situs ini. Anda tetap dapat menggunakannya jika menolak.", "Izinkan", "Tolak", "Pengaturan analisis", "Privasi"],
    th: ["การวิเคราะห์เว็บไซต์", "เมื่อคุณอนุญาต เราจะใช้ Google Analytics และคุกกี้เพื่อปรับปรุงเว็บไซต์ คุณยังใช้เว็บไซต์ได้แม้ปฏิเสธ", "อนุญาต", "ปฏิเสธ", "ตั้งค่าการวิเคราะห์", "ความเป็นส่วนตัว"],
    vi: ["Phân tích trang web", "Khi bạn cho phép, chúng tôi dùng Google Analytics và cookie để cải thiện trang web. Bạn vẫn có thể sử dụng trang web nếu từ chối.", "Cho phép", "Từ chối", "Cài đặt phân tích", "Quyền riêng tư"],
    tr: ["Site analizi", "İzninizle bu siteyi geliştirmek için Google Analytics ve çerezler kullanırız. Reddetseniz de siteyi kullanabilirsiniz.", "İzin ver", "Reddet", "Analiz ayarları", "Gizlilik"],
    pl: ["Analityka witryny", "Za Twoją zgodą używamy Google Analytics i plików cookie, aby ulepszać witrynę. Możesz z niej korzystać także po odmowie.", "Zezwól", "Odmów", "Ustawienia analityki", "Prywatność"]
  };
  const copy = copies[language] || copies[language.split("-")[0]] || copies.en;
  let choice = null;
  let started = false;
  let panel;
  let settings;
  let returnToSettings = false;

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && saved.expires > Date.now() && ["granted", "denied"].includes(saved.value)) choice = saved.value;
  } catch (_) { /* Choices still work for this page when storage is unavailable. */ }

  // Keep reservation IDs, checkout sessions, email addresses and fragments out of GA.
  function cleanUrl(value, campaigns = false) {
    try {
      const url = new URL(value);
      const safe = new URL(url.origin + url.pathname);
      if (campaigns) {
        for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "utm_id"]) {
          const value = url.searchParams.get(key);
          if (value && /^[\p{L}\p{N}_. -]{1,120}$/u.test(value)) safe.searchParams.set(key, value);
        }
      }
      return /^https?:$/.test(safe.protocol) ? safe.href : "";
    } catch (_) { return ""; }
  }

  const pageLocation = cleanUrl(location.href, true);
  const pageReferrer = cleanUrl(document.referrer);
  const section = location.pathname.startsWith("/self-session-maker/") ? "band_session_maker" :
    location.pathname.startsWith("/hoho-leader/") ? "hoho_leader" :
    location.pathname.startsWith("/demos/") ? "demos" : "nakayama_works";

  function gtag() {
    try { window.dataLayer.push(arguments); } catch (_) { /* Analytics must not interrupt the site. */ }
  }

  function start() {
    if (!production || started || choice !== "granted") return;
    started = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = gtag;
    window["ga-disable-" + measurementId] = false;
    gtag("consent", "default", {
      analytics_storage: "denied", ad_storage: "denied",
      ad_user_data: "denied", ad_personalization: "denied"
    });
    gtag("consent", "update", {analytics_storage: "granted"});
    gtag("set", {page_location: pageLocation, page_referrer: pageReferrer, site_section: section,
      allow_google_signals: false, allow_ad_personalization_signals: false,
      cookie_expires: 180 * 24 * 60 * 60, cookie_flags: "SameSite=Lax;Secure"});
    gtag("js", new Date());
    // GA issued this Google tag container, which configures the destination and
    // sends its own page_view. An additional config/page_view would count twice.
    const script = document.createElement("script");
    script.async = true;
    script.referrerPolicy = "origin";
    script.src = "https://www.googletagmanager.com/gtm.js?id=" + googleTagId;
    document.head.appendChild(script);
  }

  function send(event, parameters) {
    if (!production || !started || choice !== "granted") return;
    gtag("event", event, {...parameters, send_to: measurementId,
      page_location: pageLocation, page_referrer: pageReferrer, site_section: section});
  }

  function clearCookies() {
    for (const cookie of document.cookie.split(";")) {
      const name = cookie.split("=")[0].trim();
      if (name !== "_ga" && !name.startsWith("_ga_")) continue;
      for (const domain of ["", "; Domain=" + location.hostname, "; Domain=.nakayamaworks.jp"]) {
        document.cookie = name + "=; Max-Age=0; Path=/; SameSite=Lax" + domain;
      }
    }
  }

  function saveChoice(value) {
    choice = value;
    try { localStorage.setItem(storageKey, JSON.stringify({value, expires: Date.now() + preferenceLifetime})); } catch (_) {}
    window["ga-disable-" + measurementId] = value !== "granted";
    if (started) gtag("consent", "update", {analytics_storage: value});
    if (value === "granted") start();
    else clearCookies();
    panel.hidden = true;
    settings.setAttribute("aria-expanded", "false");
    // Only return to the footer if the visitor opened the panel there.
    if (returnToSettings) settings.focus({preventScroll: true});
    returnToSettings = false;
  }

  function openPreferences() {
    returnToSettings = true;
    panel.hidden = false;
    settings.setAttribute("aria-expanded", "true");
    panel.querySelector("button").focus({preventScroll: true});
  }

  window.NakayamaAnalytics = Object.freeze({
    openPreferences,
    trackLead() { send("generate_lead", {form_id: "portfolioContactForm"}); }
  });

  function mount() {
    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = new URL("analytics.css?v=20261230", scriptUrl).href;
    document.head.appendChild(stylesheet);

    settings = document.createElement("button");
    settings.type = "button";
    settings.className = "nw-analytics-settings";
    settings.textContent = copy[4];
    settings.setAttribute("aria-controls", "nw-analytics-panel");
    settings.setAttribute("aria-expanded", String(choice === null));
    settings.addEventListener("click", openPreferences);

    panel = document.createElement("section");
    panel.id = "nw-analytics-panel";
    panel.className = "nw-analytics-panel";
    panel.setAttribute("aria-labelledby", "nw-analytics-title");
    panel.hidden = choice !== null;
    const title = document.createElement("h2");
    title.id = "nw-analytics-title";
    title.textContent = copy[0];
    const description = document.createElement("p");
    description.textContent = copy[1] + " ";
    const policy = document.createElement("a");
    const localePrefix = language === "ja" ? "" : language + "/";
    policy.href = section === "band_session_maker" ? "/self-session-maker/" + localePrefix + "privacy.html#website-analytics" : "/privacy.html#website-analytics";
    policy.textContent = copy[5];
    description.appendChild(policy);
    const actions = document.createElement("div");
    actions.className = "nw-analytics-actions";
    for (const [label, value] of [[copy[3], "denied"], [copy[2], "granted"]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", () => saveChoice(value));
      actions.appendChild(button);
    }
    panel.append(title, description, actions);
    // The localized product pages already have a dedicated privacy link in their footer nav.
    const productPrivacy = document.querySelector('footer nav a[href="privacy.html"]');
    if (productPrivacy) {
      productPrivacy.after(settings);
    } else {
      const footer = document.querySelector("[data-analytics-settings]") || document.querySelector("footer");
      (footer || document.body).appendChild(settings);
    }
    document.body.appendChild(panel);

    window.addEventListener("storage", (event) => {
      if (event.key !== storageKey && event.key !== null) return;
      let saved;
      try { saved = JSON.parse(event.newValue); } catch (_) {}
      choice = saved && saved.expires > Date.now() && ["granted", "denied"].includes(saved.value) ? saved.value : null;
      window["ga-disable-" + measurementId] = choice !== "granted";
      if (started) gtag("consent", "update", {analytics_storage: choice || "denied"});
      if (choice === "granted") start();
      else clearCookies();
      panel.hidden = choice !== null;
      returnToSettings = false;
      settings.setAttribute("aria-expanded", String(choice === null));
    });

    document.addEventListener("click", (event) => {
      const link = event.target.closest && event.target.closest("a[href]");
      if (!link) return;
      let url;
      try { url = new URL(link.href, location.href); } catch (_) { return; }
      if (url.hostname === "apps.apple.com") {
        send("app_store_click", {app_name: "band_session_maker", link_domain: url.hostname});
      } else if (["mailto:", "tel:"].includes(url.protocol)) {
        send("contact_click", {contact_method: url.protocol === "mailto:" ? "email" : "phone"});
      } else if (url.hostname === "line.me" || url.hostname.endsWith(".line.me") || url.hostname === "lin.ee") {
        send("contact_click", {contact_method: "line"});
      } else if (/^https?:$/.test(url.protocol) && url.hostname !== location.hostname) {
        send("click", {outbound: true, link_domain: url.hostname});
      }
    });
    start();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, {once: true});
  else mount();
})();
