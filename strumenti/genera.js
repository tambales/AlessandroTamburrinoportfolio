// Genera le pagine dei progetti, le schede in home, sitemap.xml e i rimandi dai vecchi indirizzi.
// Uso: node strumenti/genera.js [AAAA-MM-GG]   (data di ultima modifica per la sitemap, di norma oggi)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), SITE = 'https://alessandrotamburrino.com';
const PROJECTS = require('./progetti.js');
const day = process.argv[2] || new Date().toISOString().slice(0, 10);
const NAME = 'Alessandro Tamburrino';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const write = (f, s) => { const p = path.join(ROOT, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const url = p => `/progetto/${p.slug}/`;
const ldTag = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const PERSON = { '@type': 'Person', '@id': SITE + '/#persona', name: NAME, url: SITE + '/' };

function check(src){ if(!fs.existsSync(path.join(ROOT, src))) throw new Error('File non trovato: ' + src); return src; }

// larghezza e altezza di un webp o png, così la pagina non salta mentre le foto si caricano
function size(src){
  const b = fs.readFileSync(path.join(ROOT, check(src)));
  if(b.toString('ascii', 1, 4) === 'PNG') return [b.readUInt32BE(16), b.readUInt32BE(20)];
  const kind = b.toString('ascii', 12, 16);
  if(kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if(kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if(kind === 'VP8L'){ const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
  throw new Error('Formato non riconosciuto (usa webp o png): ' + src);
}
function img(src, alt, { cls = '', first = false } = {}){
  const [w, h] = size(src);
  return `<img ${cls ? `class="${cls}" ` : ''}src="/${src}" alt="${esc(alt)}" width="${w}" height="${h}"${first ? ' fetchpriority="high"' : ' loading="lazy"'}>`;
}

// ---------- video ----------
const isFile = src => /\.mp4$/i.test(src);
function facade(host, src){
  return `<button type="button" class="vid-facade" data-src="${src}" data-host="${host}">
      <span class="vid-facade-play" aria-hidden="true"></span>
      <span class="vid-facade-label">Guarda il video</span>
      <span class="vid-facade-note">Il video è ospitato su ${host}: al clic il player viene caricato dai suoi server. <a href="/privacy.html" target="_blank" rel="noopener">Privacy</a></span>
    </button>`;
}
function video(v){
  const meta = [v.year, v.kind].filter(Boolean).join(' · ');
  const cap = (v.title || meta) ? `<div class="vid-cap">${v.title ? `<h4>${esc(v.title)}</h4>` : ''}${meta ? `<span class="mono">${esc(meta)}</span>` : ''}</div>` : '';
  let m, body;
  if(isFile(v.src)) body = `<div class="media-frame is-image"><video class="media-img" src="/${check(v.src)}" autoplay muted loop playsinline controls preload="metadata"></video></div>`;
  else if((m = v.src.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/))) body = `<div class="media-frame">${facade('YouTube', `https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1`)}</div>`;
  else if((m = v.src.match(/vimeo\.com\/(?:video\/)?(\d+)/))) body = `<div class="media-frame">${facade('Vimeo', `https://player.vimeo.com/video/${m[1]}?autoplay=1&amp;dnt=1`)}</div>`;
  else throw new Error('Video non riconosciuto: ' + v.src);
  return `<div class="vid-item">${cap}${body}</div>`;
}

// ---------- contenuto della pagina progetto ----------
const LABEL = { static: 'Graphic design', motion: 'Motion', both: 'Graphic design e motion' };
function projectHtml(p, next){
  const vids = (p.videos && p.videos.length ? p.videos : (p.video ? [p.video] : [])).map(v => typeof v === 'string' ? { src: v } : v).map(video);
  const stack = a => a.length ? `<div class="video-stack">${a.join('')}</div>` : '';
  const masonry = a => a.length ? `<div class="gallery-masonry">${a.join('')}</div>` : '';
  const shots = (p.images || []).map((src, i) => img(src, `${p.title}, ${p.sub}: immagine ${i + 1}`, { first: !!vids.length && i === 0 }));
  if(!vids.length && !p.cover) throw new Error('Serve cover o video: ' + p.slug);
  // il primo elemento è separato dal resto: su telefono va subito sotto il titolo
  let lead, rest;
  if(vids.length && shots.length){ lead = masonry(shots.slice(0, 1)); rest = [masonry(shots.slice(1)), stack(vids)]; }
  else if(vids.length){ lead = stack(vids.slice(0, 1)); rest = [stack(vids.slice(1))]; }
  else { lead = `<div class="media-frame is-image">${img(p.cover, `${p.title}, ${p.sub}`, { cls: 'media-img', first: true })}</div>`; rest = [masonry(shots)]; }
  const media = [lead, ...rest].filter(Boolean).map((h, i) => `<div class="${i ? 'split-rest' : 'split-lead'}">${h}</div>`).join('\n');
  const row = (k, v) => v ? `<div class="ov-row"><span>${k}</span><span>${esc(v)}</span></div>` : '';
  const block = (k, v) => `<div class="project-body-block reveal"><h2 class="pb-head">${k}</h2><p>${esc(v)}</p></div>`;
  return `<div class="split"><aside class="split-text">
      <div class="project-hero">
        <a class="project-back" href="/" data-iris="home"><span class="arrow" aria-hidden="true">→</span> Torna al portfolio</a>
        <div class="project-tagrow reveal"><span class="project-tag ${p.type === 'both' ? 'static' : p.type}">${LABEL[p.type]}</span></div>
        <h1 class="project-title reveal">${esc(p.title)}</h1>
      </div>
      <div class="split-overview reveal">
        <p class="ov-text">${esc(p.intro)}</p>
        <div class="ov-rows">${row('Cliente', p.client)}${row('Data', p.year)}${row('Servizi', p.sub)}</div>
      </div>
      <div class="project-body">
        ${block('Obiettivo', p.goal)}
        ${block('Approccio', p.approach)}
        ${block('Risultato', p.result)}
      </div>
    </aside><div class="split-media">${media}</div></div>
    <a class="next-card reveal" href="${url(next)}" data-iris="project">
      <div class="next-label">Prossimo progetto</div>
      <div class="next-thumb"><div class="next-ph"></div>${next.cover ? img(next.cover, '') : ''}</div>
      <div class="project-next-title">${esc(next.title)}</div>
    </a>`;
}

// ---------- schede in home ----------
function card(p, i){
  // disegno di riserva per i progetti senza copertina
  const red = p.type === 'static', bg = red ? '#e63312' : '#111111', fg = red ? '#111111' : '#f1eee8', ac = red ? '#f1eee8' : '#e63312';
  const thumb = p.cover ? img(p.cover, `${p.title}, ${p.sub}`)
    : `<svg class="wk-art" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="300" fill="${bg}"/><polygon points="70,240 190,70 310,240" fill="${fg}"/><circle cx="305" cy="85" r="38" fill="${ac}"/></svg>`;
  return `
        <a class="wk-slide enter" style="--n:${i}" href="${url(p)}" data-iris="project" data-type="${p.type}">
          <div class="wk-thumb">${thumb}${p.type !== 'static' ? '<span class="wk-play" aria-hidden="true"></span>' : ''}</div>
          <div class="wk-cap">
            <h3>${esc(p.title)}</h3>
            <span class="wk-tag mono">${p.type === 'both' ? 'Graphic e motion' : LABEL[p.type]}${p.year ? ', ' + p.year.slice(0, 4) : ''}</span>
            <span class="wk-sub">${esc(p.sub)}</span>
          </div>
        </a>`;
}

function between(s, name, html){
  const re = new RegExp(`(<!-- ${name}: [^>]*-->)[\\s\\S]*?(<!-- /${name} -->)`);
  if(!re.test(s)) throw new Error('Segnaposto mancante in index.html: ' + name);
  return s.replace(re, (_, a, b) => a + html + b);
}

// ---------- home ----------
let home = read('index.html');
home = between(home, 'schede', PROJECTS.map(card).join('') + '\n    ');
home = between(home, 'dati', '\n' + ldTag({ '@context': 'https://schema.org', '@graph': [
  { '@type': 'WebSite', '@id': SITE + '/#sito', url: SITE + '/', name: NAME, inLanguage: 'it', publisher: { '@id': PERSON['@id'] } },
  { ...PERSON, jobTitle: 'Grafico e motion designer', image: SITE + '/img/og-image.jpg',
    address: { '@type': 'PostalAddress', addressRegion: 'Puglia', addressCountry: 'IT' },
    knowsAbout: ['Logo', 'Brand identity', 'Packaging', 'Motion graphics', 'Editing video', 'Contenuti social'],
    sameAs: ['https://www.instagram.com/alessandrotamburrinodsgn/', 'https://linkedin.com/in/alessandrotamburrino'] }
] }) + '\n');
write('index.html', home);

// ---------- pagine: testata e barra in basso sono quelle della home ----------
const pick = (a, b) => { const i = home.indexOf(a), j = home.indexOf(b, i); if(i < 0 || j < 0) throw new Error('Non trovo ' + a); return home.slice(i, j + b.length); };
const header = pick('<header class="site-nav">', '</header>').replace(/href="#/g, 'href="/#').replace(/src="img\//g, 'src="/img/').replace(/ data-i="0" onerror="[^"]*"/, '');
const scrubber = pick('<div class="timeline-scrubber">', 'id="scrubberLabel">Inizio</span>\n</div>');
const HEAD_COMMON = `<link rel="icon" type="image/png" sizes="64x64" href="/img/favicon.png">
<link rel="apple-touch-icon" href="/img/apple-touch-icon.png">
<meta name="theme-color" content="#f3f2ee" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0e0e0e" media="(prefers-color-scheme: dark)">
<link rel="preload" href="/fonts/archivo-latin-wdth-normal.woff2" as="font" type="font/woff2" crossorigin>
<link href="/fonts/fonts.css" rel="stylesheet">
<link href="/css/sito.css" rel="stylesheet">
<script>
(function(){
  var t=null;
  try{ t=localStorage.getItem('theme'); }catch(e){}
  if(t!=='dark' && t!=='light'){ t = (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light'; }
  document.documentElement.setAttribute('data-theme', t);
  try{ if(sessionStorage.getItem('iris')) document.documentElement.classList.add('iris'); }catch(e){}
})();
</script>`;
const page = (head, main) => `<!DOCTYPE html>
<html lang="it">
<!-- pagina generata da strumenti/genera.js: non modificarla a mano -->
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
${head}
${HEAD_COMMON}
</head>
<body>
${header}

<main id="page-project" class="active">
${main}
</main>

<div class="transition-overlay" id="transitionOverlay"></div>

${scrubber}

<script src="/js/sito.js"></script>
<script defer src="https://cloud.umami.is/script.js" data-website-id="2b384161-978e-49ea-b0fd-25b9bf441ae7" data-domains="alessandrotamburrino.com,www.alessandrotamburrino.com" data-exclude-hash="true"></script>
</body>
</html>
`;
const short = s => s.length <= 160 ? s : s.slice(0, 157).replace(/\s+\S*$/, '').replace(/[,:;]$/, '') + '…';

fs.rmSync(path.join(ROOT, 'progetto'), { recursive: true, force: true });
PROJECTS.forEach((p, i) => {
  const link = SITE + url(p), title = `${p.seo} | ${NAME}`, desc = short(p.intro);
  const image = SITE + '/' + (p.cover || 'img/og-image.jpg'), [w, h] = p.cover ? size(p.cover) : [1200, 630];
  const year = (p.year.match(/^\d{4}/) || [])[0];
  const head = `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${link}">
<meta property="og:type" content="article">
<meta property="og:locale" content="it_IT">
<meta property="og:site_name" content="${NAME}">
<meta property="og:title" content="${esc(p.seo)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${link}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="${w}">
<meta property="og:image:height" content="${h}">
<meta name="twitter:card" content="summary_large_image">
${ldTag({ '@context': 'https://schema.org', '@graph': [
  { '@type': 'CreativeWork', '@id': link + '#lavoro', url: link, name: p.title, headline: p.seo, description: p.intro, image, inLanguage: 'it',
    ...(year ? { dateCreated: year } : {}), genre: p.sub, creator: PERSON },
  { '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Portfolio', item: SITE + '/' },
    { '@type': 'ListItem', position: 2, name: p.title, item: link } ] }
] })}`;
  write(`progetto/${p.slug}/index.html`, page(head, projectHtml(p, PROJECTS[(i + 1) % PROJECTS.length])));
  // vecchi indirizzi: GitHub Pages non ha i redirect del server, Google accetta questo rimando immediato
  (p.old || []).forEach(o => write(`${o}.html`, `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="UTF-8">
<title>${esc(title)}</title>
<link rel="canonical" href="${link}">
<meta http-equiv="refresh" content="0; url=${url(p)}">
</head>
<body><p>Questa pagina si è spostata: <a href="${url(p)}">${esc(p.title)}</a></p></body>
</html>
`));
});

write('404.html', page(`<title>Pagina non trovata | ${NAME}</title>
<meta name="robots" content="noindex">`, `<div class="not-found">
  <h1>Questa pagina non c'è più</h1>
  <p>Forse il link è vecchio. Questi sono i miei progetti:</p>
  <ul>${PROJECTS.map(p => `<li><a href="${url(p)}">${esc(p.title)}</a></li>`).join('')}</ul>
  <p><a href="/">Vai alla home</a></p>
</div>`));

write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['/', ...PROJECTS.map(url)].map(u => `  <url><loc>${SITE}${u}</loc><lastmod>${day}</lastmod></url>`).join('\n')}
</urlset>
`);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`Fatto: ${PROJECTS.length} pagine progetto, sitemap, 404 e rimandi.`);
