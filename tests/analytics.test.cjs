// Run with: node --test tests/analytics.test.cjs
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {execFileSync} = require("node:child_process");
const root = path.resolve(__dirname, "..");
const code = fs.readFileSync(path.join(root, "assets/analytics.js"), "utf8");
const id = "G-3HKCSYJCX7";
const key = "nw-analytics-consent-v1";

// A small DOM fixture lets us inspect exactly what is queued for Google's library.
class Element {
  constructor(tag) { this.tagName = tag; this.children = []; this.attributes = {}; this.listeners = {}; }
  append(...children) { this.children.push(...children); }
  appendChild(child) { this.append(child); return child; }
  setAttribute(key, value) { this.attributes[key] = value; }
  addEventListener(name, handler) { this.listeners[name] = handler; }
  focus() { this.focused = true; }
  querySelector(tag) { return this.children.find(child => child.tagName === tag) || this.children.map(child => child.querySelector?.(tag)).find(Boolean); }
}

function fixture({href = "https://nakayamaworks.jp/", lang = "ja", saved, blockedStorage = false, productNav = false} = {}) {
  const values = new Map(saved ? [[key, saved]] : []);
  const footer = new Element("footer");
  const window = {listeners: {}, addEventListener(name, handler) { this.listeners[name] = handler; }};
  const document = {
    head: new Element("head"), body: new Element("body"), documentElement: {lang},
    currentScript: {src: "https://nakayamaworks.jp/assets/analytics.js?v=20261230"},
    querySelector(selector) {
      if (productNav && selector === 'footer nav a[href="privacy.html"]') {
        return {after: element => footer.appendChild(element)};
      }
      return !productNav && selector === "[data-analytics-settings]" ? footer : null;
    },
    readyState: "complete", title: "Nakayama Works", cookie: "_ga=old; _ga_3HKCSYJCX7=old",
    referrer: "https://example.com/from?email=private%40example.com#secret",
    createElement: tag => new Element(tag), listeners: {},
    addEventListener(name, handler) { this.listeners[name] = handler; }
  };
  document.body.appendChild(footer);
  const localStorage = {
    getItem(key) { if (blockedStorage) throw Error("blocked"); return values.get(key) || null; },
    setItem(key, value) { if (blockedStorage) throw Error("blocked"); values.set(key, value); }
  };
  const location = new URL(href);
  const context = {window, document, localStorage, location, URL};
  vm.runInNewContext(code, context);
  const panel = document.body.children.find(element => element.id === "nw-analytics-panel");
  const actions = panel.children.find(element => element.className === "nw-analytics-actions");
  return {
    window, document, panel, footer, settings: footer.querySelector("button"), values, context,
    allow: () => actions.children[1].listeners.click(),
    decline: () => actions.children[0].listeners.click(),
    scripts: () => document.head.children.filter(element => element.tagName === "script"),
    commands: () => (window.dataLayer || []).map(entry => [...entry]),
    events: () => (window.dataLayer || []).map(entry => [...entry]).filter(entry => entry[0] === "event"),
    click: href => document.listeners.click({target: {closest: () => ({href})}})
  };
}
const granted = () => JSON.stringify({value: "granted", expires: Date.now() + 86400000});

test("the footer reopens preferences without moving focus there on the first choice", () => {
  const page = fixture();
  const {settings, panel} = page;
  assert.equal(settings.textContent, "アクセス解析設定");
  assert.equal(settings.attributes["aria-controls"], panel.id);
  page.decline();
  assert.equal(settings.attributes["aria-expanded"], "false");
  assert.ok(!settings.focused);
  settings.listeners.click();
  assert.equal(panel.hidden, false);
  assert.equal(settings.attributes["aria-expanded"], "true");
  page.allow();
  assert.equal(panel.hidden, true);
  assert.equal(settings.focused, true);
  const next = fixture({saved:page.values.get(key), lang:"en"});
  assert.equal(next.panel.hidden, true);
  assert.equal(next.settings.textContent, "Analytics settings");
  next.settings.listeners.click();
  next.decline();
  assert.equal(next.window["ga-disable-" + id], true);
  assert.equal(fixture({saved:next.values.get(key)}).panel.hidden, true);
});

test("only the consent panel may float above page content", () => {
  const css = fs.readFileSync(path.join(root, "assets/analytics.css"), "utf8");
  assert.doesNotMatch(css, /\.nw-analytics-settings[^{]*\{[^}]*position:\s*(?:fixed|sticky|absolute)/);
  assert.match(css, /\.nw-analytics-panel\s*\{[^}]*position:\s*fixed/);
});

test("no Google script or events before permission or after declining", () => {
  const page = fixture();
  assert.equal(page.panel.hidden, false);
  assert.equal(page.scripts().length, 0);
  page.window.NakayamaAnalytics.trackLead();
  page.decline();
  assert.equal(page.scripts().length, 0);
  assert.equal(page.events().length, 0);
  assert.equal(page.panel.hidden, true);
  assert.equal(JSON.parse(page.values.get(key)).value, "denied");
  page.window.NakayamaAnalytics.openPreferences();
  assert.equal(page.panel.hidden, false);
});

test("permission loads the issued tag once without duplicating its automatic page view", () => {
  const page = fixture({href: "https://nakayamaworks.jp/subscription_payment_complete.html?session_id=secret&rid=reservation&email=a%40b.com&utm_source=newsletter&utm_medium=email#private"});
  page.allow();
  page.allow();
  assert.equal(page.scripts().length, 1);
  assert.equal(page.scripts()[0].src, "https://www.googletagmanager.com/gtm.js?id=GTM-PCV9RPP7");
  assert.equal(page.events().filter(event => event[1] === "page_view").length, 0);
  assert.equal(page.commands().filter(command => command[0] === "config").length, 0);
  const defaultsForTag = page.commands().find(command => command[0] === "set")[1];
  assert.equal(defaultsForTag.allow_google_signals, false);
  assert.equal(defaultsForTag.allow_ad_personalization_signals, false);
  assert.equal(defaultsForTag.page_location, "https://nakayamaworks.jp/subscription_payment_complete.html?utm_source=newsletter&utm_medium=email");
  assert.equal(defaultsForTag.page_referrer, "https://example.com/from");
  const payload = JSON.stringify(page.commands());
  for (const secret of ["session_id", "reservation", "private", "a%40b.com"]) assert.equal(payload.includes(secret), false);
  const defaults = page.commands().find(command => command[0] === "consent" && command[1] === "default");
  assert.equal(defaults[2].ad_storage, "denied");
  assert.equal(defaults[2].ad_user_data, "denied");
  assert.equal(defaults[2].ad_personalization, "denied");
});

test("clicks and lead events contain no contact contents or destination tokens", () => {
  const page = fixture({saved: granted()});
  page.click("https://apps.apple.com/jp/app/band-session-maker/id6829585845");
  page.click("mailto:private@example.com?body=private-message");
  page.click("https://page.line.me/261lefdl");
  page.click("https://checkout.stripe.com/c/pay/private-token?rid=secret");
  page.click("https://nakayamaworks.jp/privacy.html");
  page.window.NakayamaAnalytics.trackLead();
  assert.deepEqual(Array.from(page.events(), event => event[1]), ["app_store_click", "contact_click", "contact_click", "click", "generate_lead"]);
  assert.equal(page.events()[2][2].contact_method, "line");
  assert.equal(page.events().at(-1)[2].form_id, "portfolioContactForm");
  const payload = JSON.stringify(page.events());
  for (const secret of ["private@example", "private-message", "private-token", "rid=secret"]) assert.equal(payload.includes(secret), false);
});

test("withdrawal disables events and clears GA cookies, including across tabs", () => {
  const page = fixture({saved: granted()});
  const before = page.events().length;
  page.decline();
  page.window.NakayamaAnalytics.trackLead();
  assert.equal(page.window["ga-disable-" + id], true);
  assert.equal(page.events().length, before);
  assert.ok(page.document.cookie.includes("Max-Age=0"));
  page.allow();
  page.window.listeners.storage({key, newValue: JSON.stringify({value:"denied", expires:Date.now() + 86400000})});
  page.window.NakayamaAnalytics.trackLead();
  assert.equal(page.window["ga-disable-" + id], true);
  assert.equal(page.events().length, before);
});

test("expired/invalid choices and blocked storage require fresh permission", () => {
  for (const saved of ["invalid JSON", JSON.stringify({value:"granted", expires:0})]) {
    const page = fixture({saved});
    assert.equal(page.scripts().length, 0);
    assert.equal(page.panel.hidden, false);
  }
  const blocked = fixture({blockedStorage:true});
  blocked.allow();
  assert.equal(blocked.scripts().length, 1);
});

test("local and preview origins never send production analytics", () => {
  for (const href of ["http://localhost:8000/", "http://127.0.0.1:8000/", "https://preview.example.com/", "file:///tmp/index.html"]) {
    const page = fixture({href, saved: granted()});
    page.window.NakayamaAnalytics.trackLead();
    assert.equal(page.scripts().length, 0);
    assert.equal(page.events().length, 0);
  }
});

const portfolioPage = "portfolio/index.html";

test("the unlisted recruiting portfolio stays noindex and loads only its local UI script", () => {
  const html = fs.readFileSync(path.join(root, portfolioPage), "utf8");
  assert.match(html, /<meta name="robots" content="noindex, nofollow, noarchive">/);
  assert.match(html, /<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'">/);
  assert.deepEqual(html.match(/<script\b[^>]*>/gi), ['<script src="page.js" defer>']);
  assert.doesNotMatch(html, /analytics\.js|googletagmanager|google-analytics/i);
  assert.doesNotMatch(fs.readFileSync(path.join(root, "sitemap.xml"), "utf8"), /\/portfolio(?:\/|<)/);
});

test("every public site page outside the unlisted portfolio loads analytics exactly once with a valid localized notice", () => {
  const pages = execFileSync("git", ["ls-files", "-z", "*.html"], {cwd:root, encoding:"utf8"}).split("\0").filter(Boolean);
  assert.ok(pages.length >= 81);
  for (const name of pages) {
    if (name === portfolioPage) continue; // Separate privacy contract above.
    const html = fs.readFileSync(path.join(root, name), "utf8");
    const productNav = html.includes('class="product-page"');
    assert.equal((html.match(/src="\/assets\/analytics\.js\?v=[\d-]+"/g) || []).length, 1, name);
    if (productNav) {
      assert.match(html, /<footer\b[^>]*>[\s\S]*?<nav\b[^>]*>[\s\S]*?<a href="privacy\.html">/, name);
    } else {
      assert.equal((html.match(/\bdata-analytics-settings\b/g) || []).length, 1, name);
      assert.ok(html.indexOf("data-analytics-settings") > html.indexOf("<body"), name);
    }
    assert.ok(html.indexOf("/assets/analytics.js") < html.indexOf("</head>"), name);
    const lang = html.match(/<html lang="([^"]+)"/)[1];
    const page = fixture({href:"https://nakayamaworks.jp/" + name, lang, productNav});
    assert.ok(page.settings, name);
    const policyHref = page.panel.children[1].children[0].href;
    const policy = fs.readFileSync(path.join(root, policyHref.split("#")[0]), "utf8");
    assert.ok(policy.includes('id="website-analytics"'), policyHref);
    assert.ok(policy.includes(page.settings.textContent), policyHref);
    assert.doesNotMatch(policy, /画面左下|bottom left|links unten|左下角/, policyHref);
  }
});

test("loading the common module twice does not duplicate the banner or tag", () => {
  const page = fixture({saved:granted()});
  vm.runInNewContext(code, page.context);
  assert.equal(page.scripts().length, 1);
  assert.equal(page.document.body.children.length, 2);
  assert.equal(page.footer.children.length, 1);
});
