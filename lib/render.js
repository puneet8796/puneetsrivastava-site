// Turns the Substack post list into the site's HTML, in the site's own styles.

const NEW_DAYS = 14;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SERIES = { paradox: 'The Judgment Paradox', ledger: 'The Tuition Ledger' };

function esc(s) {
  return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function monthYear(d) {
  const c = new Date(d.toLocaleString('en-US', { timeZone: 'America/Chicago' }));
  return `${MONTHS[c.getMonth()]} ${c.getFullYear()}`;
}
function longDate(d) {
  return d.toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'long', day: 'numeric', year: 'numeric' });
}
function isNew(p, posts) {
  return p === posts[0] && Date.now() - p.date.getTime() < NEW_DAYS * 864e5;
}
function kicker(p) {
  if (p.series) return `${SERIES[p.series.key]}${p.series.part ? ` · Part ${p.series.part}` : ''} · ${monthYear(p.date)}`;
  return `What It&rsquo;s Worth · ${monthYear(p.date)}`;
}
function cleanSubtitle(p) {
  // Drop the "The Tuition Ledger, Part 3." prefix: the kicker already says it.
  return esc(p.subtitle.replace(/^the (tuition ledger|judgment paradox),?\s*part\s+\d+[.:]?\s*/i, '').replace(/^\w/, c => c.toUpperCase()));
}
function replaceBlock(html, key, inner) {
  const re = new RegExp(`(<!--AUTO:${key}-->)[\\s\\S]*?(<!--/AUTO:${key}-->)`);
  return html.replace(re, `$1\n${inner}\n$2`);
}

const NEW_TAG = '<span style="background:#8A3B24;color:#F7F4EC;padding:3px 8px;border-radius:3px">New</span>';
const NEW_TAG_SMALL = '<span style="align-self:flex-start;font-size:11px;font-weight:600;letter-spacing:0.1em;text-transform:uppercase;background:#8A3B24;color:#F7F4EC;padding:2px 7px;border-radius:3px;margin-bottom:4px">New</span>';

function latestCard(p, lead, posts) {
  const link = `href="${esc(p.url)}" target="_blank" rel="noopener noreferrer"`;
  if (lead) {
    return `        <a ${link} style="text-decoration:none;color:#17150F;display:flex;flex-direction:column;gap:12px">
          <span style="display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;font-size:12px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#5A5546">${isNew(p, posts) ? NEW_TAG : ''}${kicker(p)}</span>
          <span style="font-family:Newsreader,Georgia,serif;font-weight:600;font-size:clamp(30px,4vw,44px);line-height:1.06;letter-spacing:-0.01em;text-wrap:balance">${esc(p.title)}</span>
          <span style="font-size:18px;line-height:1.5;color:#3A372E;text-wrap:pretty">${cleanSubtitle(p)}</span>
          <span style="color:#8A3B24;font-weight:500;padding-top:2px">Read the issue →</span>
        </a>`;
  }
  return `        <a ${link} style="text-decoration:none;color:#17150F;display:flex;flex-direction:column;gap:10px;border-left:1px solid #C9C2AF;padding-left:clamp(0px,3vw,32px)">
          <span style="font-size:12px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#5A5546">${kicker(p)}</span>
          <span style="font-family:Newsreader,Georgia,serif;font-weight:600;font-size:clamp(24px,2.8vw,30px);line-height:1.12;text-wrap:balance">${esc(p.title)}</span>
          <span style="font-size:16px;line-height:1.5;color:#3A372E;text-wrap:pretty">${cleanSubtitle(p)}</span>
          <span style="color:#8A3B24;font-weight:500;padding-top:2px">Read the issue →</span>
        </a>`;
}

function listItem(p, meta, posts) {
  return `<a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;padding:12px 0;border-bottom:1px solid #D8D2C2;display:flex;flex-direction:column;gap:2px">${isNew(p, posts) ? NEW_TAG_SMALL : ''}<span style="font-family:Newsreader,Georgia,serif;font-size:19px;font-weight:600;line-height:1.25">${esc(p.title)}</span><span style="font-size:13px;color:#5A5546">${meta}</span></a>`;
}

function home(template, posts) {
  let html = template;
  html = replaceBlock(html, 'LATEST', posts.slice(0, 2).map((p, i) => latestCard(p, i === 0, posts)).join('\n'));
  for (const key of Object.keys(SERIES)) {
    const items = posts.filter(p => p.series && p.series.key === key)
      .sort((a, b) => (a.series.part || 0) - (b.series.part || 0) || a.date - b.date);
    if (items.length) {
      html = replaceBlock(html, `SERIES:${key}`, items.map(p =>
        listItem(p, `${p.series.part ? `Part ${p.series.part} · ` : ''}What It&rsquo;s Worth · ${monthYear(p.date)}`, posts)).join(''));
    }
  }
  const other = posts.filter(p => !p.series).slice(0, 6);
  if (other.length) {
    html = replaceBlock(html, 'OTHER', `<div style="display:flex;flex-direction:column">
            <div style="display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline;padding-bottom:6px;border-bottom:1px solid #17150F"><span style="font-size:12px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#8A3B24">Latest issues</span><span style="font-family:Newsreader,Georgia,serif;font-size:22px;font-weight:600">Teardowns and essays</span></div>
            ${other.map(p => listItem(p, `What It&rsquo;s Worth · ${monthYear(p.date)}`, posts)).join('')}
          </div>`);
  }
  return html;
}

// ---------- standalone pages ----------

function shell({ title, description, canonical, image, jsonLd, body }) {
  const img = image || 'https://puneetsrivastava.com/og-image.jpg';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:type" content="article">
<meta property="og:image" content="${esc(img)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#F7F4EC">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;0,6..72,700;1,6..72,400&display=swap" rel="stylesheet">
<style>body{margin:0}a{color:inherit}a:hover{opacity:0.78}a:focus-visible{outline:2px solid #8A3B24;outline-offset:2px}</style>
${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body>
<div style="background:#F7F4EC;color:#17150F;font-family:Inter,system-ui,sans-serif;line-height:1.55;min-height:100vh">
  <div style="max-width:760px;margin:0 auto;padding:0 28px;box-sizing:border-box">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 0;border-bottom:1px solid #17150F">
      <a href="/" style="display:flex;align-items:center;gap:10px;text-decoration:none">
        <svg width="30" height="30" viewBox="0 0 36 36" aria-hidden="true"><path d="M6.7 29.3 A16 16 0 0 1 29.3 6.7 Z" fill="#8A3B24"></path><circle cx="18" cy="18" r="16" fill="none" stroke="#17150F" stroke-width="1.6"></circle><line x1="6.7" y1="29.3" x2="29.3" y2="6.7" stroke="#17150F" stroke-width="1.6"></line><circle cx="18" cy="12.2" r="2" fill="#17150F"></circle><line x1="18" y1="14.6" x2="18" y2="20.5" stroke="#17150F" stroke-width="2" stroke-linecap="round"></line></svg>
        <span style="font-family:Newsreader,Georgia,serif;font-weight:600;font-size:22px">Puneet Srivastava</span>
      </a>
      <a href="/writing" style="text-decoration:none;color:#3A372E;font-size:15px;padding:10px 0">All issues</a>
    </div>
${body}
    <div style="border-top:1px solid #17150F;margin-top:56px;padding:28px 0 48px;display:flex;flex-wrap:wrap;gap:12px 28px;align-items:center">
      <a href="https://whatitsworthletter.substack.com/subscribe" target="_blank" rel="noopener noreferrer" style="text-decoration:none;background:#17150F;color:#F7F4EC;padding:12px 22px;border-radius:4px;font-weight:500">Subscribe to What It&rsquo;s Worth</a>
      <a href="/#contact" style="color:#8A3B24;font-weight:500">Start a conversation →</a>
    </div>
  </div>
</div>
</body>
</html>`;
}

function textFromHtml(html) {
  return String(html || '')
    .replace(/<(script|style|figure|figcaption|button)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|h\d|li|blockquote)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/&hellip;/g, '…')
    .replace(/&#(\d+);/g, (m, n) => String.fromCharCode(n))
    .replace(/[ \t]+/g, ' ').replace(/\n\s*/g, '\n').trim();
}

// First ~150 words, ending on a whole paragraph where possible
function excerpt(full, words = 150) {
  const paras = textFromHtml(full && full.body_html).split('\n').filter(x => x.split(' ').length > 6);
  const out = [];
  let n = 0;
  for (const para of paras) {
    if (n >= words) break;
    out.push(para);
    n += para.split(' ').length;
  }
  return out;
}

function summaryPage(p, full, site) {
  const canonical = `${site}/writing/${p.slug}`;
  const paras = excerpt(full);
  const description = p.subtitle || (paras[0] || '').slice(0, 155);
  const body = `
    <article style="padding:56px 0 0;display:flex;flex-direction:column;gap:18px">
      <div style="font-size:12px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#8A3B24">${kicker(p)}</div>
      <h1 style="margin:0;font-family:Newsreader,Georgia,serif;font-weight:600;font-size:clamp(34px,5vw,52px);line-height:1.06;letter-spacing:-0.01em;text-wrap:balance">${esc(p.title)}</h1>
      ${p.subtitle ? `<p style="margin:0;font-size:20px;line-height:1.5;color:#3A372E;text-wrap:pretty">${cleanSubtitle(p)}</p>` : ''}
      <div style="font-size:14px;color:#5A5546;border-bottom:1px solid #D8D2C2;padding-bottom:18px">Puneet Srivastava · ${longDate(p.date)}</div>
      ${paras.map(x => `<p style="margin:0;font-family:Newsreader,Georgia,serif;font-size:20px;line-height:1.6;text-wrap:pretty">${esc(x)}</p>`).join('\n      ')}
      <a href="${esc(p.url)}" style="align-self:flex-start;margin-top:12px;text-decoration:none;border:1px solid #17150F;padding:12px 22px;border-radius:4px;font-weight:500">Read the full essay on Substack →</a>
    </article>`;
  return shell({
    title: `${p.title} · Puneet Srivastava`,
    description,
    canonical,
    image: p.image,
    body,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: p.title,
      description,
      datePublished: p.date.toISOString(),
      author: { '@type': 'Person', name: 'Puneet Srivastava', url: site },
      publisher: { '@type': 'Person', name: 'Puneet Srivastava', url: site },
      mainEntityOfPage: canonical,
      isPartOf: { '@type': 'Periodical', name: "What It's Worth", url: 'https://whatitsworthletter.substack.com' },
      sameAs: p.url,
      ...(p.image ? { image: p.image } : {}),
    },
  });
}

function writingIndex(posts, site) {
  const rows = posts.map(p => `
      <a href="/writing/${esc(p.slug)}" style="text-decoration:none;padding:16px 0;border-bottom:1px solid #D8D2C2;display:flex;flex-direction:column;gap:4px">
        <span style="font-size:12px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#5A5546">${kicker(p)}</span>
        <span style="font-family:Newsreader,Georgia,serif;font-size:24px;font-weight:600;line-height:1.2">${esc(p.title)}</span>
        ${p.subtitle ? `<span style="color:#3A372E">${cleanSubtitle(p)}</span>` : ''}
      </a>`).join('');
  const body = `
    <div style="padding:56px 0 8px;display:flex;flex-direction:column;gap:14px">
      <div style="font-size:12px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:#8A3B24">What It&rsquo;s Worth</div>
      <h1 style="margin:0;font-family:Newsreader,Georgia,serif;font-weight:600;font-size:clamp(34px,5vw,48px);line-height:1.08">Every issue</h1>
      <p style="margin:0;font-size:18px;color:#3A372E">A weekly newsletter on pricing, judgment and what things are worth, alternating a pricing teardown and an essay.</p>
    </div>
    <div style="display:flex;flex-direction:column;border-top:1px solid #17150F;margin-top:16px">${rows || '<p>Issues are loading. Please try again in a minute.</p>'}
    </div>`;
  return shell({
    title: "What It's Worth: every issue · Puneet Srivastava",
    description: "Every issue of What It's Worth, Puneet Srivastava's weekly newsletter on pricing, judgment and AI monetization.",
    canonical: `${site}/writing`,
    body,
  });
}

function sitemap(posts, site) {
  // If Substack can't be reached, omit lastmod rather than claim the pages changed just now.
  const latest = posts[0] ? posts[0].date.toISOString() : null;
  const urls = [
    { loc: `${site}/`, lastmod: latest },
    { loc: `${site}/writing`, lastmod: latest },
    ...posts.map(p => ({ loc: `${site}/writing/${p.slug}`, lastmod: p.date.toISOString() })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`;
}

module.exports = { home, summaryPage, writingIndex, sitemap };
