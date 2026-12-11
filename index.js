const express = require('express');
const path = require('path');
const fs = require('fs');
const substack = require('./lib/substack');
const render = require('./lib/render');

const app = express();
const PORT = process.env.PORT || 3000;
const SITE = 'https://puneetsrivastava.com';
// One address for search engines: send www.puneetsrivastava.com to puneetsrivastava.com
app.set('trust proxy', true);
app.use((req, res, next) => {
  if (req.hostname && req.hostname.startsWith('www.')) return res.redirect(301, SITE + req.originalUrl);
  next();
});

const HOME_TEMPLATE = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');

// Kairos landing page retired (Nov 2026): send old links to the framework on the homepage
app.get(/^\/kairos(\/.*)?$/, (req, res) => res.redirect(301, '/#thinking'));

// Homepage: the Latest band and the Writing lists fill themselves from Substack.
// If Substack can't be reached, the hand-written fallback in index.html is served unchanged.
async function sendHome(req, res) {
  const posts = await substack.getPosts();
  res.type('html').send(posts.length ? render.home(HOME_TEMPLATE, posts) : HOME_TEMPLATE);
}
app.get('/', sendHome);

// All issues, each linking to its summary page
app.get('/writing', async (req, res) => {
  const posts = await substack.getPosts();
  res.type('html').send(render.writingIndex(posts, SITE));
});

// One summary page per issue: a short excerpt on this site, full text on Substack
app.get('/writing/:slug', async (req, res, next) => {
  const posts = await substack.getPosts();
  const post = posts.find(p => p.slug === req.params.slug);
  if (!post) return next();
  const full = await substack.getPost(post.slug);
  res.type('html').send(render.summaryPage(post, full, SITE));
});

app.get('/sitemap.xml', async (req, res) => {
  const posts = await substack.getPosts();
  res.type('application/xml').send(render.sitemap(posts, SITE));
});

app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
});

app.use(express.static('public', { index: false }));

app.get('/llms.txt', (req, res) => {
  res.type('text/plain');
  res.sendFile(path.join(__dirname, 'public', 'llms.txt'));
});

app.use(sendHome);

app.listen(PORT, () => {
  console.log(`Running on port ${PORT}`);
  substack.getPosts(); // warm the cache
});
