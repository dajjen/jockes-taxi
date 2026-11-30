// Tester för de engelska undersidorna (/en/faq/, /en/taxi-faro/, /en/taxi-visby/)
// och kopplingen till deras svenska motsvarigheter.
// Körs med `node --test`. Inga externa anrop — allt läses från filerna.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parse } from "node-html-parser";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const load = (...p) => parse(readFileSync(join(root, ...p), "utf8"), { comment: false });
const enStart = load("en", "index.html");
const sitemap = readFileSync(join(root, "sitemap.xml"), "utf8");
const BAS = "https://www.jockestaxi.se";

const hreflang = (doc) =>
  Object.fromEntries(
    doc.querySelectorAll('link[rel="alternate"][hreflang]').map((l) => [l.getAttribute("hreflang"), l.getAttribute("href")])
  );
const jsonLd = (doc) =>
  doc.querySelectorAll('script[type="application/ld+json"]').flatMap((s) => [].concat(JSON.parse(s.text)));
const normalize = (s) => s.replace(/&nbsp;| /g, " ").replace(/\s+/g, " ").trim();
const filer = (d) => [
  ...d.querySelectorAll('link[rel="stylesheet"]').map((l) => l.getAttribute("href")),
  ...d.querySelectorAll("script[src]").map((s) => s.getAttribute("src")),
];

for (const slug of ["faq", "taxi-faro", "taxi-visby"]) {
  const en = load("en", slug, "index.html");
  const sv = load(slug, "index.html");
  const svUrl = `${BAS}/${slug}/`;
  const enUrl = `${BAS}/en/${slug}/`;

  test(`en/${slug}: lang=en, title, description och canonical`, () => {
    assert.equal(en.querySelector("html")?.getAttribute("lang"), "en");
    const title = en.querySelector("title")?.text.trim() ?? "";
    assert.ok(title.length >= 20 && title.length <= 70, `title bör vara 20–70 tecken, är ${title.length}`);
    assert.match(title, /taxi/i);
    const desc = en.querySelector('meta[name="description"]')?.getAttribute("content") ?? "";
    assert.ok(desc.length >= 50 && desc.length <= 160, `description bör vara 50–160 tecken, är ${desc.length}`);
    assert.equal(en.querySelector('link[rel="canonical"]')?.getAttribute("href"), enUrl);
    assert.equal(en.querySelector('meta[property="og:url"]')?.getAttribute("content"), enUrl);
  });

  test(`en/${slug}: hreflang är identisk på svenska och engelska sidan`, () => {
    const vantat = { sv: svUrl, en: enUrl, "x-default": svUrl };
    assert.deepEqual(hreflang(en), vantat);
    assert.deepEqual(hreflang(sv), vantat);
  });

  test(`en/${slug}: språkväxlare åt båda håll i meny och sidfot`, () => {
    for (const nav of ["nav#huvudmeny", "nav.footer-nav"]) {
      assert.ok(en.querySelector(`${nav} a[href="/${slug}/"][hreflang="sv"]`), `engelska: ${nav} saknar länk till /${slug}/`);
      assert.ok(sv.querySelector(`${nav} a[href="/en/${slug}/"][hreflang="en"]`), `svenska: ${nav} saknar länk till /en/${slug}/`);
    }
  });

  test(`en/${slug}: en h1, ring-/sms-CTA och internationellt telefonnummer`, () => {
    assert.equal(en.querySelectorAll("h1").length, 1);
    assert.ok(en.querySelector('main a[href="tel:+46722108050"]'), "saknar ring-CTA i main");
    assert.ok(en.querySelector('main a[href="sms:+46722108050"]'), "saknar sms-länk i main");
    assert.match(normalize(en.querySelector("body").text), /\+46 722 10 80 50/);
  });

  test(`en/${slug}: lika många frågor som svenska sidan, och JSON-LD matchar de synliga`, () => {
    const items = en.querySelectorAll("details.faq-item");
    assert.equal(items.length, sv.querySelectorAll("details.faq-item").length);
    const data = jsonLd(en).find((d) => [].concat(d["@type"]).includes("FAQPage"));
    assert.ok(data, "saknar FAQPage-JSON-LD");
    assert.equal(data.mainEntity.length, items.length);
    items.forEach((item, i) => {
      assert.equal(normalize(data.mainEntity[i].name), normalize(item.querySelector("summary").text));
      assert.equal(
        normalize(data.mainEntity[i].acceptedAnswer.text),
        normalize(item.querySelector(".faq-answer").text)
      );
    });
  });

  test(`en/${slug}: ingen svensk gränssnittstext, inga brutna ankare`, () => {
    const text = en.querySelector("body").text;
    for (const ord of ["Ring ", "Boka", "dygnet", "Kontakt", "Vanliga", "Vart vi kör", "Hoppa till", "meny", " och "]) {
      assert.ok(!text.includes(ord), `svensk text kvar: "${ord}"`);
    }
    const startIds = new Set(enStart.querySelectorAll("[id]").map((el) => el.getAttribute("id")));
    const egna = en.querySelectorAll("[id]").map((el) => el.getAttribute("id"));
    assert.equal(new Set(egna).size, egna.length, "dubbla id:n");
    const brutna = [];
    for (const a of en.querySelectorAll("a[href]")) {
      const href = a.getAttribute("href");
      if (href.startsWith("/en/#") && !startIds.has(href.slice(5))) brutna.push(href);
      if (href.startsWith("#") && href.length > 1 && !egna.includes(href.slice(1))) brutna.push(href);
    }
    assert.deepEqual(brutna, [], `brutna ankarlänkar: ${brutna.join(", ")}`);
  });

  test(`en/${slug}: samma stilmallar och skript som engelska startsidan, finns i sitemap`, () => {
    assert.deepEqual(filer(en), filer(enStart));
    assert.ok(sitemap.includes(`<loc>${enUrl}</loc>`), "saknas i sitemap.xml");
    assert.ok(enStart.querySelector(`a[href="/en/${slug}/"]`), "engelska startsidan länkar inte hit");
  });
}

test("ring-knappen i headern finns på alla sidor och visas även på mobil", () => {
  const sidor = [["index.html"], ["faq", "index.html"], ["taxi-faro", "index.html"], ["taxi-visby", "index.html"],
    ["en", "index.html"], ["en", "faq", "index.html"], ["en", "taxi-faro", "index.html"], ["en", "taxi-visby", "index.html"]];
  for (const p of sidor) {
    const a = load(...p).querySelector('header a.header-call[href="tel:+46722108050"]');
    assert.ok(a, `${p.join("/")}: saknar ring-knapp i headern`);
    assert.ok(a.querySelector(".header-call-num"), `${p.join("/")}: numret ska ligga i .header-call-num`);
  }
  const css = readFileSync(join(root, "styles.css"), "utf8");
  assert.doesNotMatch(css, /\.header-call\s*\{[^}]*display:\s*none/, "ring-knappen får inte döljas på mobil");
});
