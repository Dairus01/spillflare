/**
 * Checks a RUNNING copy of the site the way a crawler sees it.
 * Usage: npm run seo:site-audit -- http://localhost:3000 [pages-per-sitemap]
 */
const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const perSitemap = Number(process.argv[3] ?? 12);
const site = "https://spillflare.com.ng";
const problems = [];
const local = (url) => url.replace(site, base);
const get = (url) => fetch(url, { redirect: "manual", headers: { "User-Agent": "SpillFlare-site-audit" }, signal: AbortSignal.timeout(30_000) }).catch((error) => { problems.push(`${url}: request failed (${error.cause?.code ?? error.message})`); return new Response("", { status: 599 }); });
const locs = (xml) => [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1].replaceAll("&amp;", "&"));
const decode = (text) => text.replaceAll("&amp;", "&").replaceAll("&quot;", '"').replaceAll("&#x27;", "'");

async function pool(items, work, size = 6) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => { while (queue.length) await work(queue.shift()); }));
}

const sitemaps = locs(await (await get(`${base}/sitemap.xml`)).text());
const sample = new Map();
let total = 0;
await pool(sitemaps, async (sitemap) => {
  const urls = locs(await (await get(local(sitemap))).text());
  total += urls.length;
  const name = sitemap.split("/").at(-1).replace(".xml", "");
  const limit = name === "core" ? urls.length : name.startsWith("incidents-") ? Math.ceil(perSitemap / 6) : perSitemap;
  const step = Math.max(1, Math.floor(urls.length / limit));
  for (let index = 0; index < urls.length && index / step < limit; index += step) sample.set(urls[index], name);
});

const titles = new Map();
const descriptions = new Map();
const links = new Set();
const images = new Set();
const slow = [];
await pool(sample.keys(), async (url) => {
  const page = url.replace(site, "") || "/";
  const fail = (message) => problems.push(`${page}: ${message}`);
  const started = Date.now();
  const response = await get(local(url));
  const html = await response.text();
  slow.push([Date.now() - started, page]);
  if (response.status !== 200) return fail(`status ${response.status}`);
  const title = decode(html.match(/<title>(.*?)<\/title>/)?.[1] ?? "");
  const description = decode(html.match(/<meta name="description" content="(.*?)"/)?.[1] ?? "");
  const canonical = decode(html.match(/<link rel="canonical" href="(.*?)"/)?.[1] ?? "");
  const image = decode(html.match(/<meta property="og:image" content="(.*?)"/)?.[1] ?? "");
  if (!title) fail("no title");
  if (!description) fail("no description");
  if (canonical !== url) fail(`canonical is ${canonical || "missing"}`);
  if (!image) fail("no share image"); else images.add(image);
  if (/<meta name="robots" content="[^"]*noindex/.test(html)) fail("noindex page in sitemap");
  const headings = html.match(/<h1[\s>]/g)?.length ?? 0;
  if (headings !== 1) fail(`${headings} h1 headings`);
  if ((html.match(/<main[\s>]/g)?.length ?? 0) !== 1) fail("expected one main landmark");
  for (const [, json] of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) { try { JSON.parse(json); } catch { fail("invalid JSON-LD"); } }
  (titles.get(title) ?? titles.set(title, []).get(title)).push(page);
  (descriptions.get(description) ?? descriptions.set(description, []).get(description)).push(page);
  for (const [, href] of html.matchAll(/<a [^>]*href="(\/[^"#]*)/g)) if (!href.includes("?")) links.add(decode(href));
});
for (const [label, map] of [["title", titles], ["description", descriptions]]) for (const [text, pages] of map) if (pages.length > 1) problems.push(`duplicate ${label} "${text.slice(0, 70)}" on ${pages.slice(0, 3).join(", ")}`);

// Every kind of internal link, with a cap so the check stays quick.
const byKind = new Map();
for (const link of links) { const parts = link.split("/"); const kind = `${parts[1]}:${parts.length}`; byKind.set(kind, [...(byKind.get(kind) ?? []), link]); }
const checked = [...byKind.values()].flatMap((items) => items.slice(0, 15));
await pool(checked, async (link) => { const { status } = await get(`${base}${link}`); if (status !== 200) problems.push(`link ${link} returned ${status}`); });
await pool([...images].slice(0, 20), async (image) => { const response = await get(local(image)); if (response.status !== 200 || !response.headers.get("content-type")?.startsWith("image/")) problems.push(`share image ${image} returned ${response.status}`); }, 2);
for (const [path, expected] of [["/oil-spills/does-not-exist", 404], ["/oil-spills/no/such/number", 404], ["/places/states/nope", 404], ["/places/states/rivers/nope", 404], ["/companies/nope", 404], ["/gas-flares/clusters/nope", 404], ["/oil-blocks/nope", 404], ["/oil-spills/archive/year/1800", 404], ["/nope", 404], ["/og/page/nope", 404], ["/gas-flaring", 308]]) {
  const { status } = await get(`${base}${path}`);
  if (status !== expected) problems.push(`${path} returned ${status}, expected ${expected}`);
}
slow.sort((a, b) => b[0] - a[0]);
console.log(JSON.stringify({ base, sitemaps: sitemaps.length, sitemapUrls: total, pagesChecked: sample.size, linksChecked: checked.length, shareImages: images.size, slowestMs: slow.slice(0, 3) }, null, 2));
if (problems.length) { console.error(`${problems.length} problems:\n- ${problems.slice(0, 60).join("\n- ")}`); process.exitCode = 1; } else console.log("Site audit passed.");
