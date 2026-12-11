// Reads What It's Worth from Substack's public archive and keeps a cached copy.
// New issues appear on the site within REFRESH_MS of publishing; no manual edits needed.

const BASE = 'https://whatitsworthletter.substack.com';
const REFRESH_MS = 30 * 60 * 1000;      // re-check the archive every 30 minutes
const POST_REFRESH_MS = 6 * 60 * 60 * 1000;
const TIMEOUT_MS = 8000;
const HEADERS = { 'User-Agent': 'puneetsrivastava.com site sync', Accept: 'application/json' };

let cache = { posts: [], fetchedAt: 0, inflight: null };
const postCache = new Map();

async function getJson(url) {
  if (process.env.SUBSTACK_FIXTURE_DIR) return fixture(url); // offline testing only
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers: HEADERS, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

function fixture(url) {
  const fs = require('fs');
  const path = require('path');
  const dir = process.env.SUBSTACK_FIXTURE_DIR;
  const m = url.match(/\/api\/v1\/posts\/([^?]+)/);
  const file = m ? path.join(dir, `post-${m[1]}.json`) : path.join(dir, 'archive.json');
  if (!fs.existsSync(file)) throw new Error('no fixture ' + file);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function clean(p) {
  return {
    title: p.title || '',
    subtitle: p.subtitle || p.description || '',
    slug: p.slug,
    url: p.canonical_url || `${BASE}/p/${p.slug}`,
    date: new Date(p.post_date),
    image: p.cover_image || null,
    series: seriesOf(p),
  };
}

// "The Tuition Ledger, Part 3: ..." or "Part 1 of the Judgment Paradox"
function seriesOf(p) {
  const text = `${p.subtitle || ''} ${p.description || ''}`;
  const name = /tuition ledger/i.test(text) ? 'ledger' : /judgment paradox/i.test(text) ? 'paradox' : null;
  const part = text.match(/part\s+(\d+)/i);
  return name ? { key: name, part: part ? Number(part[1]) : null } : null;
}

async function refresh() {
  // Substack's archive API (changed late 2026): no offset, limit <= 25, returns { posts, nextCursor }.
  // Older responses were a bare array; both shapes are accepted.
  const all = [];
  let cursor = null;
  for (let page = 0; page < 40; page++) {
    const url = `${BASE}/api/v1/archive?sort=new&limit=25` + (cursor ? `&cursor=${encodeURIComponent(cursor)}` : '');
    const body = await getJson(url);
    const batch = Array.isArray(body) ? body : (body && Array.isArray(body.posts) ? body.posts : []);
    if (batch.length === 0) break;
    all.push(...batch);
    cursor = body && !Array.isArray(body) ? body.nextCursor : null;
    if (!cursor) break;
  }
  const posts = all
    .filter(p => p.slug && p.post_date && (!p.type || p.type === 'newsletter'))
    .map(clean)
    .sort((a, b) => b.date - a.date);
  if (posts.length) cache = { posts, fetchedAt: Date.now(), inflight: null };
  return posts;
}

async function getPosts() {
  const stale = Date.now() - cache.fetchedAt > REFRESH_MS;
  if (stale && !cache.inflight) {
    cache.inflight = refresh()
      .catch(err => {
        console.error('[substack] archive fetch failed:', err.message);
        cache.fetchedAt = Date.now() - REFRESH_MS + 5 * 60 * 1000; // wait 5 minutes before retrying
      })
      .finally(() => { cache.inflight = null; });
  }
  // First request after boot waits; later requests get the cached list instantly.
  if (!cache.posts.length && cache.inflight) await cache.inflight;
  return cache.posts;
}

async function getPost(slug) {
  const hit = postCache.get(slug);
  if (hit && Date.now() - hit.at < POST_REFRESH_MS) return hit.data;
  try {
    const data = await getJson(`${BASE}/api/v1/posts/${encodeURIComponent(slug)}`);
    postCache.set(slug, { at: Date.now(), data });
    return data;
  } catch (err) {
    console.error('[substack] post fetch failed:', slug, err.message);
    return hit ? hit.data : null;
  }
}

module.exports = { getPosts, getPost };
