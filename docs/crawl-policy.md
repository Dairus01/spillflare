# SpillFlare crawl policy

- Canonical host: `https://spillflare.com.ng`, without a trailing slash except `/`.
- Clean hubs, state pages, archive years, archive pagination, incidents, and evidence pages with attachments are indexable and self-canonical.
- Explorer/filter/search/sort query variants are `noindex,follow` and canonicalize to their clean hub. They are intentionally absent from sitemaps. Clean archive pagination is not treated as a facet.
- `/search` remains `noindex,follow`; `/api/` and `/search` are disallowed in robots.txt. CSS, JavaScript, incident, state, and archive routes remain crawlable.
- Company pages (`/companies/{slug}`) group labels that differ only by case, spacing or punctuation. Different labels are never merged, even after an acquisition. Pages with fewer than 10 records are `noindex,follow` and absent from sitemaps.
- LGA pages (`/places/states/{state}/{lga}`) need the source to name both the LGA and its state. They are indexed with at least 10 spill records or 12 monthly flare values. An LGA with neither kind of data returns 404.
- An incident number in a record URL redirects permanently (308) to the record ID. Record IDs win when the two collide. Unknown records, places, companies, clusters and blocks return a real 404, so do not add a root `loading.tsx`: it starts the response before the status is known.
- After a deploy, run `npm run seo:site-audit -- https://spillflare.com.ng` to check live status codes, metadata, links and share images.
- Incident and evidence sitemap entries omit `lastmod`: incident dates are event dates, not reliable page-change dates. Data-backed collection pages use the validated snapshot retrieval time because their rendered membership/counts change with the deployed snapshot. Editorial pages omit `lastmod` without a trustworthy edit timestamp.
- Googlebot log reports verify candidates through reverse DNS under `googlebot.com`/`google.com` and matching forward DNS. Results are cached for seven days; a user agent alone is never trusted.
