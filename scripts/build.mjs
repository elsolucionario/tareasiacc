import { mkdir, readFile, writeFile, cp, rm, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { settings as s, institutions, areas, courses, countries, services, faqs, guarantees, thesis, classes, slugify } from '../content/catalog.mjs';

const root = path.resolve(import.meta.dirname, '..');
const output = path.join(root, 'dist');
const allDocs = JSON.parse(await readFile(path.join(root, 'content/documents.json'), 'utf8'));
const docs = allDocs.filter(d => !d.borrador).sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
const today = new Date().toISOString().slice(0, 10);
// "categoria" en documents.json manda; si no está, se deduce del tipo (evaluaciones, pruebas y sumativas = examen).
const isExam = d => (d.categoria ? d.categoria === 'examen' : /evaluaci|examen|prueba|sumativa|control|solemne|test\b/i.test(d.type));

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
// Los PDF se publican en /pdf/<slug>.pdf (URL descriptiva e indexable) y los originales de las imágenes no se publican.
await cp(path.join(root, 'public'), output, { recursive: true, filter: src => !/^(documento\.pdf|original\.[a-z]+)$/i.test(path.basename(src)) });
await mkdir(path.join(output, 'pdf'), { recursive: true });
for (const d of docs) {
  d.format = d.format || (d.pdf ? 'pdf' : 'imagen');
  d.category = isExam(d) ? 'examen' : 'tarea';
  d.text = await readFile(path.join(root, 'content/textos', `${d.slug}.txt`), 'utf8').catch(() => '');
  if (d.format === 'pdf') {
    const source = path.join(root, 'public', d.pdf);
    await cp(source, path.join(output, 'pdf', `${d.slug}.pdf`));
    d.pdfUrl = `/pdf/${d.slug}.pdf`;
    d.pdfSize = (await stat(source)).size;
    d.thumbs = d.images.map(i => i.replace(/pagina-(\d+)\.jpg$/, 'mini-$1.jpg'));
  } else {
    d.image = d.images[0];
    d.imageSize = (await stat(path.join(root, 'public', d.image))).size;
  }
}
// Figuras de los PDF (planos, diagramas...) extraídas por scripts/figuras.py, para Google Imágenes.
const references = JSON.parse(await readFile(path.join(root, 'content/referencias.json'), 'utf8').catch(() => '[]')).filter(r => r.image && !r.borrador);
const figures = JSON.parse(await readFile(path.join(root, 'content/figuras.json'), 'utf8').catch(() => '{}'));
const exams = docs.filter(d => d.category === 'examen');
const tasks = docs.filter(d => d.category === 'tarea');
const hasImages = docs.some(d => d.format === 'imagen');
const formatsText = hasImages ? 'en PDF e imágenes' : 'en PDF';
const version = async file => createHash('md5').update(await readFile(path.join(root, 'public', file))).digest('hex').slice(0, 8);
const assetVersion = { css: await version('styles.css'), js: await version('app.js'), icon: await version('favicon-192.png') };

// ---------- utilidades ----------
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const plain = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const searchable = text => esc(plain(text));
const wa = (message = 'Hola, vengo de Tareas IACC y quisiera consultar por apoyo académico.') => `https://wa.me/${s.whatsapp}?text=${encodeURIComponent(message)}`;
const ext = 'target="_blank" rel="noopener noreferrer"';
const instName = id => institutions.find(i => i.id === id)?.name || id.toUpperCase();
const instFull = id => institutions.find(i => i.id === id)?.full || id.toUpperCase();
const courseOf = d => courses.find(c => c.id === slugify(d.course));
const fmtDate = iso => new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));
const fmtSize = bytes => bytes > 1048576 ? `${(bytes / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.round(bytes / 1024)} KB`;
const shortTitle = d => {
  if (!/^(Tarea|Evaluación final|Trabajo grupal)/.test(d.title) || !d.title.includes(': ')) return d.title;
  const rest = d.title.slice(d.title.indexOf(': ') + 2);
  return rest.charAt(0).toUpperCase() + rest.slice(1);
};
const docLabel = d => [d.type, d.week ? `Semana ${d.week}` : ''].filter(Boolean).join(' · ');
const formatLabel = d => (d.format === 'pdf' ? `PDF · ${d.pages} págs.` : 'Imagen');
const category = {
  examen: { name: 'Exámenes', one: 'examen', the: 'este examen', href: '/examenes/' },
  tarea: { name: 'Tareas', one: 'tarea', the: 'esta tarea', href: '/tareas/' },
};
const countLabel = n => `${n} ${n === 1 ? 'documento' : 'documentos'}`;
const pad2 = n => String(n).padStart(2, '0');
const json = data => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
const abs = route => `${s.domain}${route}`;

const icons = {
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  book:'<path d="M12 6C8 3 4 4 2 5v15c3-2 7-2 10 0 3-2 7-2 10 0V5c-3-1-7-2-10 1Z"/><path d="M12 6v14"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  chat: '<path d="M21 11.5a9 9 0 0 1-9 9 10 10 0 0 1-4-.9L3 21l1.4-4.7A9 9 0 1 1 21 11.5Z"/><path d="M8.5 8.2c0 3.6 3.7 7.3 7.3 7.3l.9-1.8-2.6-1-.9.9c-1.1-.5-2.3-1.7-2.8-2.8l.9-.9-1-2.6Z"/>',
  mountain: '<path d="m2 20 7-15 5 8 3-5 5 12H2Z"/><path d="m6 12 3 2 3-4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M4.2 4.2l2.1 2.1m11.4 11.4 2.1 2.1M2 12h3m14 0h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  chart: '<path d="M3 3v18h18M7 16v-4m5 4V7m5 9V4"/>',
  briefcase: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M3 12c6 4 12 4 18 0M12 12v5"/>',
  function: '<path d="M17 4c-5-3-7 1-7 6l-2 9c-1 2-3 2-4 0M6 10h10m-1 5 6 6m0-6-6 6"/>',
  ruler: '<path d="m3 17 14-14 5 5L8 22ZM12 8l3 3m-6 0 3 3m-6 0 3 3"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6Z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4Z"/><path d="M10 21h4"/>',
  pen: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="m18.5 2.5 3 3L13 14l-4 1 1-4Z"/>',
  clipboard: '<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 2h6v4H9zM9 11l1.5 1.5L13 10m-4 6 1.5 1.5L13 15"/>',
  screen: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/><circle cx="12" cy="9" r="2"/><path d="M8.5 14c.8-1.5 2-2 3.5-2s2.7.5 3.5 2"/>',
  headset: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2" y="13" width="5" height="7" rx="2"/><rect x="17" y="13" width="5" height="7" rx="2"/><path d="M20 20c0 1.5-2 2-5 2"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  external: '<path d="M14 4h6v6M20 4 11 13"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  facebook: '<path d="M15 3h-2.5A4.5 4.5 0 0 0 8 7.5V10H5v4h3v7h4v-7h3l1-4h-4V7.8c0-.5.3-.8.8-.8H15Z"/>',
  telegram: '<path d="m21.5 3.6-19 7.3c-.9.4-.9 1.6.1 1.9l4.8 1.5 1.8 5.6c.3.8 1.3 1 1.9.4l2.6-2.5 5 3.7c.7.5 1.6.1 1.8-.7l3.2-15.7c.2-1-.8-1.8-1.7-1.4Z"/><path d="m7.4 14.3 10.4-7"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  play: '<path d="m7 4 13 8-13 8Z"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  cap: '<path d="M22 9 12 4 2 9l10 5 10-5Z"/><path d="M6 11.2V16c0 1.6 2.7 3 6 3s6-1.4 6-3v-4.8"/><path d="M22 9v6"/>',
  noai: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/><path d="m3 3 18 18"/>',
  original: '<path d="M12 2.5 14.4 4l2.9-.1.9 2.8 2.4 1.6-.9 2.7.9 2.8-2.4 1.6-.9 2.8-2.9-.1L12 21.5 9.6 20l-2.9.1-.9-2.8-2.4-1.6.9-2.8-.9-2.7 2.4-1.6.9-2.8 2.9.1Z"/><path d="m8.6 12 2.3 2.3 4.5-4.6"/>',
  doccheck: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="m8.5 15 2.3 2.3 4.7-4.6"/>',
  pin: '<path d="M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12Z"/><circle cx="12" cy="10" r="2.5"/>',
};
const icon = (name, size = 20) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.book}</svg>`;
const waIcon = (size = 28) => `<svg viewBox="0 0 32 32" width="${size}" height="${size}" fill="currentColor" aria-hidden="true"><path d="M16 3.2A12.8 12.8 0 0 0 5 22.6L3.2 28.8l6.4-1.7A12.8 12.8 0 1 0 16 3.2Zm0 23.3c-2 0-3.9-.5-5.5-1.5l-.4-.2-3.8 1 1-3.7-.2-.4A10.5 10.5 0 1 1 16 26.5Z"/><path d="M21.9 18.9c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2l-1 1.2c-.2.2-.4.3-.7.1-1.9-.9-3.2-2.2-4.2-3.9-.3-.5.3-.5.9-1.6.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.7-.5h-.7c-.2 0-.6.1-.9.4-.3.4-1.2 1.2-1.2 2.9s1.2 3.4 1.4 3.6c.2.2 2.4 3.7 5.9 5.2 2.2.9 3 1 4.1.8.7-.1 2-.8 2.3-1.6.3-.8.3-1.5.2-1.6-.1-.1-.3-.2-.6-.3Z"/></svg>`;
// Botón: los enlaces a WhatsApp salen verdes con su logo; el resto, azules.
const button = (text, href = wa(), style = '', iconName = '') => {
  const isWa = href.startsWith('https://wa.me');
  const cls = style || (isWa ? 'wa' : 'primary');
  const glyph = iconName ? icon(iconName, 18) : isWa ? waIcon(19) : '';
  return `<a class="btn btn-${cls}" href="${esc(href)}"${href.startsWith('http') ? ` ${ext}` : ''}>${glyph}<span>${esc(text)}</span></a>`;
};

// ---------- banderas (SVG propios, sin dependencias) ----------
const star = (cx, cy, R, points = 5, ratio = 0.382, rotation = -90) => {
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? R * ratio : R;
    const a = (rotation + (i * 180) / points) * Math.PI / 180;
    d += `${i ? 'L' : 'M'}${(cx + r * Math.cos(a)).toFixed(3)} ${(cy + r * Math.sin(a)).toFixed(3)}`;
  }
  return `${d}Z`;
};
const uyStripes = [1, 3, 5, 7].map(i => `<rect y="${(i * 20 / 9).toFixed(3)}" width="30" height="${(20 / 9).toFixed(3)}" fill="#0038A8"/>`).join('');
const flagArt = {
  cl: `<rect width="30" height="20" fill="#fff"/><rect y="10" width="30" height="10" fill="#D52B1E"/><rect width="10" height="10" fill="#0039A6"/><path fill="#fff" d="${star(5, 5, 2.5)}"/>`,
  pe: '<rect width="30" height="20" fill="#D91023"/><rect x="10" width="10" height="20" fill="#fff"/>',
  mx: '<rect width="30" height="20" fill="#fff"/><rect width="10" height="20" fill="#006847"/><rect x="20" width="10" height="20" fill="#CE1126"/><circle cx="15" cy="9.4" r="2.2" fill="#8C5A2B"/><path d="M12.3 10.4q2.7 3.2 5.4 0" fill="none" stroke="#006847" stroke-width=".9"/>',
  es: '<rect width="30" height="20" fill="#AA151B"/><rect y="5" width="30" height="10" fill="#F1BF00"/>',
  ec: '<rect width="30" height="20" fill="#FFD100"/><rect y="10" width="30" height="5" fill="#0072CE"/><rect y="15" width="30" height="5" fill="#EF3340"/><ellipse cx="15" cy="10" rx="2.1" ry="2.7" fill="#6CACE4" stroke="#8C5A2B" stroke-width=".6"/>',
  uy: `<rect width="30" height="20" fill="#fff"/>${uyStripes}<rect width="11.11" height="11.11" fill="#fff"/><path fill="#FCD116" d="${star(5.55, 5.55, 3.7, 16, 0.6)}"/><circle cx="5.55" cy="5.55" r="1.9" fill="#FCD116" stroke="#7B3F00" stroke-width=".25"/>`,
  ar: `<rect width="30" height="20" fill="#74ACDF"/><rect y="6.667" width="30" height="6.667" fill="#fff"/><path fill="#F6B40E" d="${star(15, 10, 2.8, 16, 0.6)}"/><circle cx="15" cy="10" r="1.45" fill="#F6B40E" stroke="#85340A" stroke-width=".25"/>`,
};
await mkdir(path.join(output, 'assets/flags'), { recursive: true });
for (const [id, art] of Object.entries(flagArt)) {
  await writeFile(path.join(output, 'assets/flags', `${id}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20">${art}</svg>`);
}
const flag = (id, w = 24) => `<img class="flag" src="/assets/flags/${id}.svg" width="${w}" height="${Math.round(w * 2 / 3)}" alt="" loading="lazy">`;
const countryLink = (c, copy = false) => `<a class="country${c.featured ? ' is-featured' : ''}" href="${esc(wa(`Hola, soy de ${c.name} y quiero pedir mi solucionario.`))}" ${ext}${copy ? ' tabindex="-1"' : ` aria-label="Escribir por WhatsApp desde ${c.name}"`}>${flag(c.id, 26)}<span>${c.name}</span></a>`;
// Carrusel horizontal continuo: la lista va dos veces (la copia es solo visual) y se desplaza en el eje X.
const instCount = id => docs.filter(d => d.institution === id).length;
const instOrder = [...institutions].sort((a, b) => (Number(!!b.featured) - Number(!!a.featured)) || (instCount(b.id) - instCount(a.id)));
const uniChip = (i, copy = false) => `<a class="uni-chip${i.featured ? ' is-featured' : ''}" href="/instituciones/${i.id}/" title="${esc(i.full)}"${copy ? ' tabindex="-1"' : ''}><strong>${i.name}</strong><span>${instCount(i.id) ? countLabel(instCount(i.id)) : 'Asesoría'}</span></a>`;
// Carrusel horizontal (igual que las banderas, en sentido contrario): ocupa una sola fila.
const uniRow = () => `<div class="unis"><p class="countries-label">Busca por universidad o instituto</p><div class="country-marquee"><ul class="country-list uni-list">${instOrder.map(i => `<li>${uniChip(i)}</li>`).join('')}${instOrder.map(i => `<li class="is-copy" aria-hidden="true">${uniChip(i, true)}</li>`).join('')}</ul></div></div>`;
const countryRow = (label = 'Atendemos estudiantes de') => `<div class="countries"><p class="countries-label">${esc(label)}</p><div class="country-marquee"><ul class="country-list">${countries.map(c => `<li>${countryLink(c)}</li>`).join('')}${countries.map(c => `<li class="is-copy" aria-hidden="true">${countryLink(c, true)}</li>`).join('')}</ul></div></div>`;

// ---------- piezas ----------
// Vistas: clave de cada documento en el contador (máximo 64 caracteres; si el slug es más largo, se acorta con un hash).
const viewKey = d => d.slug.length <= 64 ? d.slug : `${d.slug.slice(0, 55).replace(/-+$/, '')}-${createHash('md5').update(d.slug).digest('hex').slice(0, 8)}`;
const viewsLabel = `<span class="views-n"></span> <span class="views-txt">vistas</span>`;
const cardViews = d => s.viewsApi ? `<span class="doc-views" data-views="${viewKey(d)}" hidden>${icon('eye', 16)} ${viewsLabel}</span>` : '';
const docViews = d => s.viewsApi ? `<li class="views-chip" data-views="${viewKey(d)}" data-count hidden><span class="chip">${icon('eye', 16)} ${viewsLabel}</span></li>` : '';
function card(d) {
  return `<article class="doc-card" data-document data-institution="${d.institution}" data-week="${d.week || ''}" data-course="${courseOf(d)?.id || ''}" data-category="${d.category}" data-format="${d.format}" data-search="${searchable(`${d.title} ${d.course} ${instName(d.institution)} ${d.type} ${category[d.category].one} ${d.format} semana ${d.week || ''} ${(d.tags || []).join(' ')}`)}">
<a class="doc-thumb" href="/biblioteca/${d.slug}/" tabindex="-1"><img src="${d.cover}" alt="${d.format === 'pdf' ? 'PDF' : 'Imagen'}: ${esc(d.title)}" width="540" height="699" loading="lazy"><span class="doc-format is-${d.format}">${icon(d.format === 'pdf' ? 'file' : 'image', 14)} ${formatLabel(d)}</span></a>
<div class="doc-body"><div class="doc-meta"><span class="pill pill-${d.institution}">${instName(d.institution)}</span><span>${esc(docLabel(d))}</span></div><h3><a href="/biblioteca/${d.slug}/">${esc(shortTitle(d))}</a></h3><p class="doc-course">${esc(d.course)}</p>${cardViews(d)}</div></article>`;
}
const rail = (title, list, href = '', count = list.length, eyebrow = '', auto = false) => `<section class="rail-block" aria-label="${esc(title)}"><div class="rail-head"><div>${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ''}<h2>${href ? `<a href="${href}">${esc(title)}</a>` : esc(title)} <span class="count">${count}</span></h2></div><div class="rail-actions">${href ? `<a class="link-arrow" href="${href}">Ver todos ${icon('right', 16)}</a>` : ''}${auto ? '' : `<button class="round-btn" data-rail-prev aria-label="Desplazar a la izquierda">${icon('left', 18)}</button><button class="round-btn" data-rail-next aria-label="Desplazar a la derecha">${icon('right', 18)}</button>`}</div></div><div class="rail" data-rail${auto ? ' data-autoplay' : ''} tabindex="0">${list.map(card).join('')}</div></section>`;
const empty = text => `<div class="empty-state"><span class="icon-badge">${icon('book', 26)}</span><h3>Aún no hay documentos publicados aquí</h3><p>${esc(text)}</p>${button('Consultar por WhatsApp')}</div>`;
const heading = (eyebrow, title, text = '', tag = 'h2') => `<div class="section-heading"><p class="eyebrow">${esc(eyebrow)}</p><${tag}>${title}</${tag}>${text ? `<p>${esc(text)}</p>` : ''}</div>`;
const searchForm = (id, value = '') => `<form class="search-form" action="/biblioteca/" role="search"><label class="sr-only" for="${id}">Buscar por ramo, semana o tema</label>${icon('search', 20)}<input id="${id}" name="q" type="search" value="${esc(value)}" placeholder="Busca tu ramo, tema o pega parte del enunciado…" autocomplete="off"><button type="submit">Buscar</button></form>`;
function breadcrumbs(items) {
  const all = [['Inicio', '/'], ...items];
  const html = `<nav class="breadcrumbs" aria-label="Ruta de navegación"><ol>${all.map(([name, href], i) => `<li>${i < all.length - 1 && href ? `<a href="${href}">${esc(name)}</a>` : `<span${i === all.length - 1 ? ' aria-current="page"' : ''}>${esc(name)}</span>`}</li>`).join('')}</ol></nav>`;
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: all.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, ...(href ? { item: abs(href) } : {}) })) };
  return { html, ld };
}
const pageHero = (crumbs, eyebrow, title, text, extra = '') => `<section class="page-hero"><div class="container">${crumbs.html}<p class="eyebrow">${esc(eyebrow)}</p><h1>${title}</h1>${text ? `<p class="page-hero-text">${esc(text)}</p>` : ''}${extra}</div></section>`;
// Garantías (0% IA, original, Turnitin). Variantes: is-pills (solo títulos), is-dark (sobre fondo azul), is-list (con texto).
const guaranteeRow = (cls = '') => `<ul class="guarantees${cls}">${guarantees.map(g => `<li><span class="g-icon">${icon(g.icon, 18)}</span><span><strong>${esc(g.title)}</strong><small>${esc(g.text)}</small></span></li>`).join('')}</ul>`;
const isWork = r => r.tipo === 'trabajo';
const refAlt = r => isWork(r) ? `${r.titulo || `Trabajo realizado de ${r.course}`} – trabajo personalizado 100% único de El Solucionario` : `Captura de WhatsApp de un alumno satisfecho${r.institution ? ` de ${instName(r.institution)}` : ''}${r.course ? `, ${r.course}` : ''}`;
// Parte de la captura que se ve en la miniatura: "enfoque" es 0-100 (vertical) o [x, y] en % (capturas horizontales).
const refFocus = r => Array.isArray(r.enfoque) && r.enfoque.length === 2 && r.enfoque.every(Number.isFinite) ? r.enfoque : Number.isFinite(r.enfoque) ? [50, r.enfoque] : null;
const refCard = r => `<figure class="ref-card"><button type="button" class="ref-shot" data-lightbox="${r.image}" data-alt="${esc(refAlt(r))}" aria-label="Ampliar captura"><img src="${r.image}" width="${r.width}" height="${r.height}" alt="${esc(refAlt(r))}" loading="lazy" decoding="async"${refFocus(r) ? ` style="object-position: ${refFocus(r).join('% ')}%"` : ''}></button><figcaption>${isWork(r) ? `<span class="ref-badge is-work">${icon('check', 14)} Trabajo realizado · 100% único</span>${r.titulo ? `<strong class="ref-title">${esc(r.titulo)}</strong>` : ''}${r.descripcion ? `<p class="ref-desc">${esc(r.descripcion)}</p>` : ''}${r.ficha && docs.some(d => d.slug === r.ficha) ? `<a class="ref-link" href="/biblioteca/${r.ficha}/">Ver el enunciado ${icon('right', 14)}</a>` : ''}` : `<span class="ref-badge">${icon('check', 14)} Alumno real · WhatsApp</span>${r.caption ? `<q>${esc(r.caption)}</q>` : ''}`}${r.institution || r.course ? `<span class="ref-meta">${[r.institution && instName(r.institution), r.course].filter(Boolean).map(esc).join(' · ')}</span>` : ''}</figcaption></figure>`;
const refsSection = (cls = '') => references.length ? `<section class="section refs${cls}" aria-label="Referencias de alumnos satisfechos"><div class="container"><div class="heading-row">${heading('Referencias', 'Alumnos <em>satisfechos.</em>', `Capturas reales de WhatsApp${references.some(isWork) ? ' y trabajos realizados, personalizados y 100% únicos,' : ''} de estudiantes que confiaron en nosotros. Ocultamos sus nombres y números para cuidar su privacidad.`)}<a class="link-arrow" href="/referencias/">Ver todas ${icon('right', 16)}</a></div><div class="rail ref-rail" data-rail data-autoplay tabindex="0">${references.map(refCard).join('')}</div></div></section>` : '';
const thesisMsg = 'Hola, necesito apoyo con mi tesis / seminario / proyecto de título. Mi carrera e institución es: ';
const classesMsg = 'Hola, quiero agendar una clase virtual. Mi ramo e institución es: ';
const thesisBanner = () => `<section class="thesis-banner" aria-label="Tesis, seminario y proyecto de título"><div class="thesis-art" aria-hidden="true">${icon('cap', 46)}</div><div class="thesis-copy"><p class="eyebrow">Tesis · Seminario · Proyecto de título</p><h2>¿Estás en tu tesis o proyecto de título?</h2><p>Te acompañamos de principio a fin: tema, marco teórico, metodología, análisis, referencias en normas APA y defensa.</p>${guaranteeRow(' is-pills is-dark')}</div><div class="thesis-actions">${button('Cotizar mi tesis', wa(thesisMsg))}${button('Ver cómo trabajamos', '/tesis/', 'ghost', 'right')}</div></section>`;
const cta = ({ eyebrow = 'Reservas anticipadas', title = 'Reserva tus tareas semanales con nosotros.', text = 'Cuéntanos tu institución, ramo y fecha de entrega. Te respondemos por WhatsApp de forma confiable y segura.', label = 'Reservar por WhatsApp', message } = {}) => `<section class="cta-band"><div class="cta-copy"><p class="eyebrow">${esc(eyebrow)}</p><h2>${esc(title)}</h2><p>${esc(text)}</p></div><div class="cta-actions">${button(label, wa(message))}<a class="cta-phone" href="${esc(wa(message))}" ${ext}>${s.phone}</a><span class="cta-note"><span class="live-dot" aria-hidden="true"></span> Estamos ayudando justo ahora</span></div></section>`;
const shareCard = (url, title) => `<div class="share-card"><p class="share-title">${icon('share', 18)} Compártelo con tus amigos</p><div class="share-row"><a class="share-pill is-wa" href="https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}" ${ext}>${waIcon(18)}<span>WhatsApp</span></a><a class="share-pill is-fb" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" ${ext}>${icon('facebook', 17)}<span>Facebook</span></a><a class="share-pill is-tg" href="https://t.me/share/url?url=${encodeURIComponent(url)}&amp;text=${encodeURIComponent(title)}" ${ext}>${icon('telegram', 17)}<span>Telegram</span></a><button class="share-pill is-copy" type="button" data-copy="${url}">${icon('link', 17)}<span>Copiar enlace</span></button></div></div>`;

function layout({ title, description, route, body, active = '', image = '/assets/brand/og-image.jpg', imageSize = null, type = 'website', ld = [], waFloat = null }) {
  const fullTitle = route === '/' ? title : `${title} | Tareas IACC`;
  const nav = [['Inicio', '/', 'home'], ['Exámenes', '/examenes/', 'exams'], ['Tareas PDF', '/tareas/', 'tasks'], ['Universidades', '/instituciones/', 'institutions'], ['Ramos/Cursos', '/ramos/', 'courses'], ['Tesis', '/tesis/', 'thesis'], ['Servicios', '/servicios/', 'services'], ['Contacto', '/contacto/', 'contact']];
  const docsByCourse = [...new Set(docs.map(d => courseOf(d)).filter(Boolean))].slice(0, 6);
  const ga = s.googleAnalyticsId ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${esc(s.googleAnalyticsId)}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${esc(s.googleAnalyticsId)}');</script>` : '';
  const brand = cls => `<a class="brand${cls}" href="/" aria-label="Tareas IACC · El Solucionario, inicio"><img class="brand-logo" src="/assets/brand/logo-buho.webp" width="60" height="60" alt=""><span class="brand-text">tareas<b>IACC</b><small>El Solucionario</small></span></a>`;
  return `<!doctype html>
<html lang="es-CL">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">${s.christmas ? `
<script>if (new Date().getMonth() === 11) document.documentElement.classList.add('navidad');</script>` : ''}
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${abs(route)}">
<meta property="og:site_name" content="Tareas IACC · El Solucionario">
<meta property="og:locale" content="es_CL">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${abs(route)}">
<meta property="og:image" content="${abs(image)}">${imageSize ? `<meta property="og:image:width" content="${imageSize[0]}"><meta property="og:image:height" content="${imageSize[1]}">` : ''}
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0b1f4b">
${s.googleSiteVerification ? `<meta name="google-site-verification" content="${esc(s.googleSiteVerification)}">\n` : ''}<link rel="icon" href="/favicon.ico?v=${assetVersion.icon}" sizes="16x16 32x32 48x48">
<link rel="icon" href="/favicon-48.png?v=${assetVersion.icon}" sizes="48x48" type="image/png">
<link rel="icon" href="/favicon-192.png?v=${assetVersion.icon}" sizes="192x192" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=${assetVersion.icon}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400..700&family=Plus+Jakarta+Sans:wght@500..800&display=swap">
<link rel="stylesheet" href="/styles.css?v=${assetVersion.css}">
<script src="/app.js?v=${assetVersion.js}" defer></script>
${ld.map(json).join('\n')}
${ga}</head>
<body${s.viewsApi ? ` data-views-api="${s.viewsApi}" data-views-ns="${s.viewsNamespace}"` : ''}>
<a class="skip-link" href="#contenido">Saltar al contenido</a>
<header class="site-header"><div class="container header-inner">
${brand('')}
<button class="menu-toggle" aria-label="Abrir menú" aria-expanded="false" aria-controls="main-nav"><span></span><span></span><span></span></button>
<nav id="main-nav" aria-label="Navegación principal">${nav.map(([label, href, key]) => `<a href="${href}"${key === active ? ' aria-current="page"' : ''}>${label}</a>`).join('')}<a class="btn btn-wa btn-sm nav-cta" href="${esc(wa('Hola, quiero pedir mi solucionario.'))}" ${ext}>${waIcon(18)}<span>Pide tu solucionario</span></a></nav>
</div></header>
<main id="contenido">${body}</main>
<footer class="footer"><div class="container">
<div class="footer-top"><div class="footer-brand">${brand(' brand-light')}<p>Exámenes, tareas y asesoría académica para estudiantes de IACC, UNAB, IPLACEX, INACAP, ICCE, UDLA y más. Todos los ramos, con reservas anticipadas.</p><div class="footer-flags">${countries.map(c => `<span title="${c.name}">${flag(c.id, 22)}</span>`).join('')}</div></div>
<div><h2>Material</h2><a href="/examenes/">Exámenes</a><a href="/tareas/">Tareas</a><a href="/biblioteca/">Toda la biblioteca</a><a href="/instituciones/">Instituciones</a>${institutions.filter(i => docs.some(d => d.institution === i.id)).map(i => `<a href="/instituciones/${i.id}/">Material ${i.name}</a>`).join('')}</div>
<div><h2>Ramos con material</h2>${docsByCourse.map(c => `<a href="/ramos/${c.id}/">${esc(c.name)}</a>`).join('')}<a href="/ramos/">Ver los ${courses.length} ramos</a></div>
<div><h2>El Solucionario</h2><a href="/tesis/">Tesis, seminario y proyecto de título</a><a href="/clases/">Clases virtuales y particulares</a><a href="/servicios/">Servicios y preguntas frecuentes</a>${references.length ? '<a href="/referencias/">Referencias de alumnos</a>' : ''}<a href="${esc(wa())}" ${ext}>WhatsApp ${s.phone}</a><a href="https://wa.me/${s.whatsapp}" ${ext}>wa.me/${s.whatsapp}</a><a href="${s.facebook}" ${ext}>Facebook · El Solucionario</a><a href="${s.facebookPage}" ${ext}>Facebook · Tareas y Exámenes</a><a href="/contacto/">Reservar una asesoría</a></div></div>
<div class="footer-bottom"><span>© ${new Date().getFullYear()} El Solucionario · tareasiacc.com</span><span>Servicio independiente de asesoría académica. No está afiliado a IACC ni a las demás instituciones mencionadas.</span></div>
</div></footer>
${waFloat
  ? `<a class="wa-float is-doc" href="${esc(wa(waFloat.message))}" ${ext} aria-label="${esc((waFloat.label || 'Pide tu solucionario').replace(/[¡!]/g, ''))} por WhatsApp"><span class="wa-bubble" aria-hidden="true"><img src="${waFloat.cover}" width="34" height="44" alt=""><span><small>${esc(waFloat.kicker)}</small><strong>${esc(waFloat.label || '¡Pide tu solucionario!')}</strong></span></span><span class="wa-button">${waIcon(32)}<span class="wa-badge" aria-hidden="true">1</span></span></a>`
  : `<a class="wa-float" href="${esc(wa('Hola, tengo una tarea semanal o examen y quiero apoyo.'))}" ${ext} aria-label="¿Tienes tu tarea semanal o examen? Escríbenos por WhatsApp"><span class="wa-bubble" aria-hidden="true"><small>Estamos en línea</small>¿Tienes tu tarea semanal o examen? <strong>¡Escríbenos!</strong></span><span class="wa-button">${waIcon(32)}<span class="wa-badge" aria-hidden="true">1</span></span></a>`}
<dialog class="lightbox" data-lightbox-dialog aria-label="Imagen ampliada"><form method="dialog"><button class="round-btn light lightbox-close" aria-label="Cerrar">×</button></form><img src="data:," alt="" data-lightbox-image></dialog>
<div class="toast" role="status" aria-live="polite" data-toast hidden></div>
</body>
</html>
`;
}

const pages = [];
async function emit(route, options, lastmod = today, images = []) {
  const filename = path.join(output, route, 'index.html');
  await mkdir(path.dirname(filename), { recursive: true });
  await writeFile(filename, layout({ route, ...options }));
  pages.push({ route, lastmod, images });
}

const organization = { '@type': 'Organization', '@id': `${s.domain}/#organizacion`, name: 'El Solucionario', alternateName: 'Tareas IACC', url: `${s.domain}/`, logo: abs('/assets/brand/logo-buho-512.webp'), image: abs('/assets/brand/og-image.jpg'), telephone: s.phone, sameAs: [s.facebook, s.facebookPage], areaServed: countries.map(c => c.name), contactPoint: { '@type': 'ContactPoint', telephone: s.phone, contactType: 'customer service', availableLanguage: 'es', url: `https://wa.me/${s.whatsapp}` } };
const itemList = list => ({ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: list.map((d, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(`/biblioteca/${d.slug}/`), name: d.title })) });
const latest = docs.slice(0, 10);
const instWithDocs = institutions.filter(i => docs.some(d => d.institution === i.id));
const reserveMsg = 'Hola, quiero reservar mis tareas semanales.';

// ---------- inicio ----------
// Carrusel de portadas: se arma con todo el material publicado, así que cada PDF o imagen nueva aparece sola.
const coverMeta = d => [d.course, d.week ? `Semana ${d.week}` : '', d.format === 'pdf' ? `${d.pages} págs.` : 'Imagen'].filter(Boolean).join(' · ');
function coverflow(list) {
  if (!list.length) return `<figure class="hero-banner"><img src="/assets/brand/el-solucionario-chile.webp" alt="El Solucionario: asesoría académica en Chile. WhatsApp ${s.phone}." width="1600" height="609"></figure>`;
  const n = list.length;
  const first = list[0];
  const items = list.map((d, i) => {
    const k = i <= n / 2 ? i : i - n;
    const dist = Math.abs(k);
    return `<a class="cover-item${dist === 0 ? ' is-active' : ''}${dist > 3 ? ' is-far' : ''}" href="/biblioteca/${d.slug}/" style="--k:${k};--d:${dist}" data-title="${esc(shortTitle(d))}" data-meta="${esc(coverMeta(d))}" data-inst="${d.institution}" data-inst-name="${esc(instName(d.institution))}" data-kind="${esc(category[d.category].one)}"${dist ? ' tabindex="-1" aria-hidden="true"' : ''}><img src="${d.cover}" alt="Portada: ${esc(d.title)}" width="540" height="699"${dist === 0 ? ' fetchpriority="high"' : ' loading="lazy"'}></a>`;
  }).join('');
  return `<div class="coverflow" data-coverflow role="region" aria-roledescription="carrusel" aria-label="Portadas de los exámenes y tareas publicados">
<div class="cf-stage" data-cf-stage>${items}</div>
<div class="cf-caption" aria-live="polite"><p class="cf-tags"><span class="pill pill-${first.institution}" data-cf-pill>${esc(instName(first.institution))}</span><span class="cf-kind" data-cf-kind>${esc(category[first.category].one)}</span></p><p class="cf-title" data-cf-title>${esc(shortTitle(first))}</p><p class="cf-meta" data-cf-meta>${esc(coverMeta(first))}</p></div>
</div>`;
}

const hero = `<section class="hero"><div class="container hero-grid">
<div class="hero-copy">
<p class="hero-badge"><span class="live-dot" aria-hidden="true"></span>Agenda abierta · Reserva tus tareas semanales</p>
<h1>Tus tareas semanales, <em>resueltas a tiempo.</em></h1>
<p class="lead">Apoyo académico en ${courses.length} ramos de IACC, UNAB, IPLACEX, INACAP, ICCE y UDLA, y una biblioteca gratuita de exámenes y tareas ${formatsText}. Reserva tu semana con anticipación y pídelo de manera confiable y segura.</p>
<div class="btn-row">${button('Reservar mi tarea semanal', wa(reserveMsg))}${button('Ver exámenes y tareas', '/biblioteca/', 'ghost', 'book')}</div>
${guaranteeRow(' is-pills is-dark hero-guarantees')}
<dl class="hero-stats">${[[exams.length, 'exámenes'], [tasks.length, 'tareas'], [courses.length, 'ramos con apoyo'], [countries.length, 'países']].map(([n, t]) => `<div><dt>${t}</dt><dd>${n}</dd></div>`).join('')}</dl>
</div>
<div class="hero-visual">${coverflow(docs)}</div>
</div></section>`;

// Material IACC ordenado por ramo (pestañas) y, dentro de cada ramo, por semana.
const byWeek = (a, b) => (a.week || 99) - (b.week || 99) || a.title.localeCompare(b.title, 'es');
const iaccByCourse = [...new Set(docs.filter(d => d.institution === 'iacc').map(d => d.course))]
  .map(name => ({ name, course: courses.find(c => c.id === slugify(name)), list: docs.filter(d => d.institution === 'iacc' && d.course === name).sort(byWeek) }))
  .sort((a, b) => b.list.length - a.list.length || a.name.localeCompare(b.name, 'es'));
const weekRange = list => { const w = list.map(d => d.week).filter(Boolean); return w.length ? (Math.min(...w) === Math.max(...w) ? `Semana ${w[0]}` : `Semanas ${Math.min(...w)} a ${Math.max(...w)}`) : ''; };
const courseTabs = () => {
  if (!iaccByCourse.length) return '';
  const total = iaccByCourse.reduce((n, c) => n + c.list.length, 0);
  const id = c => c.course?.id || slugify(c.name);
  const main = iaccByCourse.filter(c => c.list.length > 1);
  const few = iaccByCourse.filter(c => c.list.length === 1);
  const fewList = few.flatMap(c => c.list);
  const anchor = c => (c.list.length > 1 ? `ramo-${id(c)}` : 'ramo-mas-ramos-iacc');
  return `<section class="course-tabs-block" aria-label="Tareas IACC por ramo">
<div class="rail-head"><div><p class="eyebrow">IACC · ordenadas por ramo y semana</p><h2>Tareas IACC por ramo <span class="count">${total}</span></h2></div><div class="rail-actions"><a class="link-arrow" href="/instituciones/iacc/">Ver todo IACC ${icon('right', 16)}</a></div></div>
<nav class="course-tabs" aria-label="Ir al ramo">${iaccByCourse.map(c => `<a href="#${anchor(c)}">${esc(c.name)} <span>${c.list.length}</span></a>`).join('')}</nav>
${main.map(c => `<div class="course-panel" id="ramo-${id(c)}">${rail(c.name, c.list, c.course ? `/ramos/${c.course.id}/` : '', c.list.length, [weekRange(c.list), `${c.list.length} documentos`].filter(Boolean).join(' · '))}</div>`).join('')}
${fewList.length ? `<div class="course-panel" id="ramo-mas-ramos-iacc">${rail('Más ramos IACC', fewList, '/instituciones/iacc/', fewList.length, few.map(c => c.name).join(' · '))}</div>` : ''}
</section>`;
};
const otherTasks = tasks.filter(d => d.institution !== 'iacc');

const homeRails = [
  courseTabs(),
  rail('Exámenes', exams, '/examenes/', exams.length, `Evaluaciones y pruebas · ${hasImages ? 'PDF e imágenes' : 'PDF'}`, true),
  otherTasks.length ? rail('Trabajos de otras instituciones', otherTasks, '/tareas/', otherTasks.length, 'UNAB, UDLA, UCSC y más') : '',
  tasks.some(d => d.format === 'imagen') && rail('Tareas en imágenes', tasks.filter(d => d.format === 'imagen'), '/tareas/?formato=imagen', tasks.filter(d => d.format === 'imagen').length, 'Ejercicios resueltos', true),
].filter(Boolean);

await emit('/', {
  title: 'Tareas y exámenes IACC, UNAB, INACAP y UDLA | El Solucionario',
  description: `Tareas semanales, exámenes, clases virtuales y tesis para IACC, UNAB, INACAP, UDLA e IPLACEX. Biblioteca ${formatsText} gratis y reservas por WhatsApp ${s.phone}.`,
  active: 'home',
  ld: [
    { '@context': 'https://schema.org', '@graph': [organization, { '@type': 'WebSite', '@id': `${s.domain}/#sitio`, url: `${s.domain}/`, name: 'Tareas IACC', inLanguage: 'es-CL', publisher: { '@id': `${s.domain}/#organizacion` }, potentialAction: { '@type': 'SearchAction', target: `${s.domain}/biblioteca/?q={search_term_string}`, 'query-input': 'required name=search_term_string' } }] },
    { ...itemList(docs), name: 'Exámenes y tareas publicados' },
  ],
  body: `${hero}
<div class="container"><section class="finder" aria-label="Buscar exámenes y tareas"><div class="finder-search">${searchForm('home-search')}</div>${uniRow()}${countryRow()}</section></div>
<div class="container section rails home-rails">${homeRails.join('\n')}${thesisBanner()}</div>
${refsSection()}`,
});

// ---------- listados: exámenes, tareas y biblioteca ----------
async function listing({ route, list, crumb, title, description, eyebrow, h1, text, active = '', withCategory = false }) {
  const crumbs = breadcrumbs([[crumb]]);
  const courseOptions = [...new Set(list.map(courseOf).filter(Boolean))].sort((a, b) => a.name.localeCompare(b.name));
  const insts = institutions.filter(i => list.some(d => d.institution === i.id));
  const weeks = [...new Set(list.map(d => d.week).filter(Boolean))].sort((a, b) => a - b);
  const formats = [...new Set(list.map(d => d.format))];
  const select = (label, key, options) => `<label><span>${label}</span><select data-filter="${key}"><option value="">Todos</option>${options.map(([value, name]) => `<option value="${value}">${esc(name)}</option>`).join('')}</select></label>`;
  await emit(route, {
    title, description, active,
    ld: [crumbs.ld, ...(list.length ? [{ ...itemList(list), name: crumb }] : [])],
    body: `${pageHero(crumbs, eyebrow, h1, text, `<div class="btn-row">${button('Pedir mi solucionario', wa(reserveMsg))}</div>${guaranteeRow(' is-pills is-dark')}`)}
<div class="container section compact"><section data-library><div class="filter-panel"><div class="search-field">${icon('search', 20)}<label class="sr-only" for="library-search">Buscar</label><input type="search" id="library-search" data-library-search placeholder="Ramo, tema o parte del enunciado…" autocomplete="off"></div>
${withCategory ? select('Tipo', 'category', [['examen', 'Exámenes'], ['tarea', 'Tareas']]) : ''}${formats.length > 1 ? select('Formato', 'format', [['pdf', 'PDF'], ['imagen', 'Imagen']]) : ''}${select('Institución', 'institution', insts.map(i => [i.id, i.name]))}${select('Ramo', 'course', courseOptions.map(c => [c.id, c.name]))}${weeks.length ? select('Semana', 'week', weeks.map(w => [w, `Semana ${w}`])) : ''}
<button class="reset-button" data-reset type="button">Limpiar</button></div>
<div class="results-line"><p data-result-count aria-live="polite">${countLabel(list.length)}</p><span>${icon('download', 16)} Lectura y descarga gratuitas</span></div>
<div class="doc-grid">${list.map(card).join('')}</div>
<div data-empty hidden>${empty('Prueba con otro ramo o quita los filtros. También puedes pedirnos el material que buscas.')}</div>
<div class="related-courses" data-related-courses hidden><h2>Ramos relacionados con tu búsqueda</h2><div class="course-list">${courses.map(c => `<a href="/ramos/${c.id}/" data-related-course data-search="${searchable(c.name)}">${esc(c.name)}<span>Pedir apoyo</span></a>`).join('')}</div></div></section></div>
<div class="container">${cta()}</div>`,
  });
}
const instList = list => {
  const names = [...new Set(list.map(d => instName(d.institution)))];
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : names[0] || 'IACC';
};
await listing({
  route: '/examenes/', list: exams, crumb: 'Exámenes', active: 'exams',
  title: `Exámenes y evaluaciones resueltas: ${instList(exams)}`,
  description: `${countLabel(exams.length)}: exámenes, evaluaciones sumativas y finales de ${instList(exams)} ${formatsText}. Revisa el enunciado y pide tu solucionario por WhatsApp.`,
  eyebrow: 'Exámenes y evaluaciones', h1: 'Exámenes <em>resueltos.</em>',
  text: 'Evaluaciones, sumativas y exámenes finales con su enunciado completo. Pide el solucionario o reserva el apoyo para tu próxima evaluación.',
});
await listing({
  route: '/tareas/', list: tasks, crumb: 'Tareas', active: 'tasks',
  title: `Tareas resueltas ${formatsText}: ${instList(tasks)}`,
  description: `${countLabel(tasks.length)}: tareas semanales y trabajos de ${instList(tasks)} ${formatsText}. Léelas gratis y reserva tu solucionario por WhatsApp ${s.phone}.`,
  eyebrow: 'Tareas semanales', h1: `Tareas ${hasImages ? 'en PDF <em>e imágenes.</em>' : '<em>en PDF.</em>'}`,
  text: 'Tareas semanales y trabajos grupales ordenados por ramo y semana. Recuerda que hacemos tareas semanales: reserva la tuya con anticipación.',
});
await listing({
  route: '/biblioteca/', list: docs, crumb: 'Biblioteca', withCategory: true,
  title: 'Biblioteca de exámenes y tareas: IACC, UNAB, UDLA y UCSC',
  description: `${docs.length} exámenes y tareas de IACC, UNAB, UDLA y UCSC. Busca por tipo, ramo, institución o semana, revisa el enunciado en línea y descárgalo gratis.`,
  eyebrow: 'Material de estudio · Chile', h1: 'Biblioteca de exámenes <em>y tareas.</em>',
  text: 'Todo el material publicado en un solo lugar. Cada documento tiene su propia ficha con visor, descarga y contenido completo.',
});

// ---------- ficha de cada documento ----------
function transcript(text) {
  const clean = text.replace(/\r\n?/g, '\n').replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[correo]');
  const sections = clean.split(/^## Página (\d+)\s*$/m);
  if (sections.length < 3) return `<section class="transcript-page">${clean.trim().split(/\n{2,}/).map(p => `<p>${esc(p.replace(/\s*\n\s*/g, ' '))}</p>`).join('')}</section>`;
  let html = '';
  const parts = sections.slice(1);
  for (let i = 0; i < parts.length; i += 2) {
    const blocks = [];
    for (const raw of parts[i + 1].trim().split(/\n{2,}/).map(b => b.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean)) {
      // Une los fragmentos que continúan la frase anterior (empiezan en minúscula).
      const prev = blocks.at(-1);
      if (prev && !/[.:;?!]$/.test(prev) && !/^[•▪◦-]/.test(raw) && (/^[a-záéíóúñü(]/.test(raw) || (/^[•▪◦-]/.test(prev) && prev.length > 70))) blocks[blocks.length - 1] += ` ${raw}`;
      else blocks.push(raw);
    }
    let body = '';
    let list = [];
    const flush = () => { if (list.length) { body += `<ul>${list.map(li => `<li>${esc(li)}</li>`).join('')}</ul>`; list = []; } };
    for (const b of blocks) {
      if (/^[•▪◦-]\s*/.test(b)) { list.push(b.replace(/^[•▪◦-]\s*/, '')); continue; }
      flush();
      body += /^(Pregunta \d+|Caso\b|Instrucciones|Indicadores de evaluación|\d+\.\s+[A-ZÁÉÍÓÚ][^.]{0,70}$)/.test(b) && b.length < 90 ? `<h4>${esc(b)}</h4>` : `<p>${esc(b)}</p>`;
    }
    flush();
    html += `<section class="transcript-page"><h3>Página ${parts[i]}</h3>${body}</section>`;
  }
  return html;
}
for (const d of docs) {
  const course = courseOf(d);
  const cat = category[d.category];
  const isPdf = d.format === 'pdf';
  const crumbs = breadcrumbs([[cat.name, cat.href], [instName(d.institution), `/instituciones/${d.institution}/`], [course ? course.name : d.course, course ? `/ramos/${course.id}/` : ''], [shortTitle(d)]]);
  const url = abs(`/biblioteca/${d.slug}/`);
  const sameCourse = docs.filter(x => x !== d && x.course === d.course);
  const sameInst = docs.filter(x => x !== d && x.institution === d.institution && x.course !== d.course);
  // Sin emojis: el enlace de WhatsApp los convierte en rombos (�) en algunos equipos. *texto* = negrita en WhatsApp.
  // El enlace va al final: WhatsApp lo convierte en vista previa con la portada del documento (og:image).
  const askMessage = [
    'Hola, quiero pedir mi solucionario.',
    `*${cat.one === 'examen' ? 'Examen' : 'Tarea'} en ${isPdf ? 'PDF' : 'imagen'}:* ${d.title}`,
    `*Ramo:* ${d.course} · ${instName(d.institution)}${d.week ? ` · Semana ${d.week}` : ''}`,
    `*Ver aquí:* ${url}`,
  ].join('\n');
  const [pw, ph] = d.pageSize || [1000, 1295];
  const where = `${shortTitle(d)} (${d.course}, ${instName(d.institution)})`;
  // Primera línea con contenido de cada página: hace que el texto alternativo describa esa página.
  const pageHeads = {};
  const textParts = (d.text || '').split(/^## Página (\d+)\s*$/m);
  for (let i = 1; i < textParts.length; i += 2) {
    const line = textParts[i + 1].split('\n').map(l => l.trim()).find(l => l.length >= 20 && /[a-záéíóúñ]{3}/i.test(l) && !/^(nombre|instrucciones|estimad[oa]|semana \d+|unidad \d+)\b/i.test(l));
    if (line) pageHeads[textParts[i]] = line.length > 90 ? `${line.slice(0, 90).replace(/\s+\S*$/, '')}…` : line;
  }
  const pageAlt = n => `Página ${n} de ${d.pages}${pageHeads[n] ? `: ${pageHeads[n]}` : ''} – ${where}`;
  const figs = figures[d.slug] || [];
  const isSource = f => /^fuente\b/i.test(f.caption || '');
  const figTitle = (f, i) => (f.caption && !isSource(f) ? f.caption : `Figura ${i + 1}`);
  const figAlt = (f, i) => `${f.caption && !isSource(f) ? f.caption.replace(/^(figura|fig\.|imagen)\s*\d+\s*[.:-]?\s*/i, '') : `Figura ${i + 1} de la página ${f.page}${f.ocr ? `: ${f.ocr.split(' ').slice(0, 6).join(' ')}` : ''}`} – ${where}`;
  const figuresHtml = figs.length ? `<section class="figures" id="figuras"><h2>Figuras e imágenes del documento</h2><p class="muted">${figs.length === 1 ? 'Plano, diagrama o imagen incluido' : `${figs.length} planos, diagramas e imágenes incluidos`} en ${cat.the}. Toca una figura para verla en grande.</p><div class="figure-grid">${figs.map((f, i) => `<figure class="doc-figure"><button type="button" class="figure-open" data-lightbox="${f.src}" data-alt="${esc(figAlt(f, i))}" aria-label="Ampliar: ${esc(figTitle(f, i))}"><img src="${f.src}" alt="${esc(figAlt(f, i))}" width="${f.width}" height="${f.height}" loading="lazy" decoding="async"></button><figcaption><strong>${esc(figTitle(f, i))}</strong><span>Página ${f.page}${isSource(f) ? ` · ${esc(f.caption)}` : ''}</span>${f.ocr ? `<small>Texto en la imagen: ${esc(f.ocr)}</small>` : ''}</figcaption></figure>`).join('')}</div></section>` : '';
  const figuresLd = figs.map((f, i) => ({ '@context': 'https://schema.org', '@type': 'ImageObject', contentUrl: abs(f.src), url: abs(f.src), name: figAlt(f, i), caption: figTitle(f, i), description: f.ocr ? `Texto en la imagen: ${f.ocr}` : undefined, width: f.width, height: f.height, encodingFormat: 'image/jpeg', isPartOf: { '@id': `${url}#documento` } }));
  const docLd = {
    '@context': 'https://schema.org', '@type': isPdf ? 'DigitalDocument' : 'LearningResource', '@id': `${url}#documento`, name: d.title, headline: d.title, description: d.description, url, inLanguage: 'es-CL',
    datePublished: d.date, dateModified: d.date, image: [d.cover, ...d.images.slice(0, 3), ...figs.map(f => f.src)].map(abs), thumbnailUrl: abs(d.cover), keywords: [d.course, instName(d.institution), d.type, ...(d.tags || [])].join(', '),
    learningResourceType: d.type, educationalLevel: 'Educación superior', isAccessibleForFree: true,
    about: { '@type': 'Course', name: d.course, provider: { '@type': 'CollegeOrUniversity', name: instFull(d.institution) } },
    associatedMedia: isPdf
      ? { '@type': 'MediaObject', contentUrl: abs(d.pdfUrl), encodingFormat: 'application/pdf', contentSize: fmtSize(d.pdfSize) }
      : { '@type': 'ImageObject', contentUrl: abs(d.image), encodingFormat: 'image/webp', width: pw, height: ph, contentSize: fmtSize(d.imageSize) },
    publisher: { '@id': `${s.domain}/#organizacion` }, isPartOf: { '@type': 'CollectionPage', name: cat.name, url: abs(cat.href) },
  };
  const viewer = isPdf
    ? `<section class="reader" data-reader aria-label="Visor del PDF"><div class="container">
<div class="reader-top"><p class="reader-name">${icon('file', 18)} <span>${esc(shortTitle(d))}</span></p><div class="reader-tools"><button class="tool" data-fullscreen type="button">${icon('expand', 17)}<span>Ampliar</span></button><a class="tool" href="${d.pdfUrl}" ${ext}>${icon('external', 17)}<span>Abrir PDF</span></a><a class="tool tool-primary" href="${d.pdfUrl}" download="${d.slug}.pdf">${icon('download', 17)}<span>Descargar</span></a></div></div>
<div class="reader-stage" data-stage><button class="stage-nav prev" data-prev type="button" aria-label="Página anterior">${icon('left', 22)}</button><div class="book" data-book>${d.images.map((src, i) => `<figure class="leaf" data-leaf="${i + 1}"><img src="${src}" alt="${esc(pageAlt(i + 1))}" width="${pw}" height="${ph}"${i > 1 ? ' loading="lazy"' : ''} decoding="async"></figure>`).join('')}</div><button class="stage-nav next" data-next type="button" aria-label="Página siguiente">${icon('right', 22)}</button></div>
<div class="reader-bar"><span class="counter" data-counter aria-live="polite">Página 1 de ${d.pages}</span><span class="reader-hint">Usa las flechas del teclado o desliza para pasar de página.</span></div>
<ol class="thumbs" data-thumbs>${d.thumbs.map((src, i) => `<li><button type="button" data-goto="${i + 1}" aria-label="Ir a la página ${i + 1}"${i === 0 ? ' aria-current="true"' : ''}><img src="${src}" alt="" width="200" height="${Math.round(200 * ph / pw)}" loading="lazy"><span>${i + 1}</span></button></li>`).join('')}</ol>
</div></section>`
    : `<section class="image-stage" aria-label="Imagen del ${cat.one}"><div class="container"><figure class="image-frame"><button type="button" class="image-open" data-lightbox="${d.image}" data-alt="${esc(d.title)}" aria-label="Ver imagen completa"><img src="${d.image}" alt="${esc(d.title)}" width="${pw}" height="${ph}" fetchpriority="high"></button><figcaption>${icon('expand', 16)} Toca la imagen para verla completa</figcaption></figure></div></section>`;
  const actions = isPdf
    ? `<a class="btn btn-navy" href="${d.pdfUrl}" download="${d.slug}.pdf">${icon('download', 18)}<span>Descargar PDF (${fmtSize(d.pdfSize)})</span></a><a class="btn btn-light" href="${d.pdfUrl}" ${ext}>${icon('external', 18)}<span>Abrir en otra pestaña</span></a>`
    : `<button class="btn btn-light" type="button" data-lightbox="${d.image}" data-alt="${esc(d.title)}">${icon('expand', 18)}<span>Ver imagen completa</span></button><a class="btn btn-navy" href="${d.image}" download="${d.slug}.webp">${icon('download', 18)}<span>Descargar imagen</span></a>`;
  await emit(`/biblioteca/${d.slug}/`, {
    title: `${d.title}${d.title.toUpperCase().includes(instName(d.institution).toUpperCase()) ? '' : ` – ${instName(d.institution)}`} (${isPdf ? 'PDF' : 'imagen'})`,
    description: d.description,
    active: d.category === 'examen' ? 'exams' : 'tasks',
    image: d.cover,
    imageSize: [540, 699],
    type: 'article',
    waFloat: { message: askMessage, cover: d.cover, kicker: `${cat.one === 'examen' ? 'Este examen' : 'Esta tarea'} · ${isPdf ? 'PDF' : 'imagen'}` },
    ld: [crumbs.ld, docLd, ...figuresLd, { '@context': 'https://schema.org', ...organization }],
    body: `<div class="doc-page"><div class="container">${crumbs.html}
<header class="doc-header"><p class="eyebrow">${esc(d.type)} · ${esc(d.course)}</p><h1>${esc(d.title)}</h1><p class="doc-lead">${esc(d.description)}</p>
<ul class="chips"><li><a class="chip chip-strong" href="${cat.href}">${cat.name}</a></li>${docViews(d)}${course ? `<li><a class="chip" href="/ramos/${course.id}/">${esc(course.name)}</a></li>` : ''}<li><a class="chip" href="/instituciones/${d.institution}/">${instName(d.institution)} · ${esc(instFull(d.institution))}</a></li>${d.week ? `<li><span class="chip">Semana ${d.week}</span></li>` : ''}<li><span class="chip">${isPdf ? `PDF · ${d.pages} páginas · ${fmtSize(d.pdfSize)}` : 'Imagen'}</span></li>${figs.length ? `<li><a class="chip" href="#figuras">${figs.length === 1 ? '1 figura' : `${figs.length} figuras`}</a></li>` : ''}${(d.tags || []).map(t => `<li><span class="chip chip-soft">${esc(t)}</span></li>`).join('')}</ul></header></div>
${viewer}
<div class="container doc-attention"><aside class="attention" aria-label="Atención por WhatsApp"><div class="attention-copy"><p class="attention-tag">${flag('cl', 22)} Atención en Chile y Latinoamérica</p><p class="attention-title">¿Necesitas el solucionario de ${cat.the}?</p>${guaranteeRow(' is-pills is-dark')}<p class="attention-note">Reservas anticipadas y entregas semanales · IACC, UNAB, IPLACEX, INACAP, UDLA y más</p>${references.length ? `<a class="attention-refs" href="/referencias/">Ver referencias de alumnos satisfechos ${icon('right', 15)}</a>` : ''}</div><div class="attention-actions"><a class="attention-cta" href="${esc(wa(askMessage))}" ${ext}><span class="attention-wa" aria-hidden="true">${waIcon(30)}</span><span class="attention-cta-text"><small>Respuesta rápida por WhatsApp</small><strong>¡Pide tu solucionario!</strong><span>${s.phone}</span></span>${icon('right', 22)}</a><p class="attention-flags"><span>Atendemos</span>${countries.map(c => `<span title="${c.name}">${flag(c.id, 22)}</span>`).join('')}</p></div></aside></div>
<div class="container doc-layout"><div class="doc-main">
<div class="doc-panel"><div class="doc-buttons">${actions}</div>${shareCard(url, d.title)}</div>
${d.text ? `<section class="transcript" data-collapsible><h2>${isPdf ? 'Contenido del documento' : 'Enunciado'}</h2><p class="muted">${isPdf ? `Transcripción del enunciado publicado en el PDF. ${d.pages} páginas.` : 'Texto del ejercicio publicado en la imagen.'}</p><div class="transcript-body" data-collapsible-body>${transcript(d.text)}</div><button class="btn btn-outline expand-btn" type="button" data-collapsible-toggle aria-expanded="false">Mostrar todo el contenido</button></section>` : ''}
${figuresHtml}
</div>
<aside class="doc-sidebar"><div class="side-card"><span class="icon-badge">${waIcon(26)}</span><p class="eyebrow">El Solucionario</p><h2>¿Te ayudamos con ${cat.the}?</h2><p>El mensaje de WhatsApp incluirá el nombre de este documento.</p>${button('Pedir solucionario', wa(askMessage))}<a class="side-phone" href="${esc(wa(askMessage))}" ${ext}>${s.phone}</a></div>
<div class="side-guarantee"><p class="eyebrow">Nuestra garantía</p>${guaranteeRow(' is-list')}</div>
<dl class="facts"><div><dt>Tipo</dt><dd><a href="${cat.href}">${esc(d.type)}</a></dd></div><div><dt>Institución</dt><dd><a href="/instituciones/${d.institution}/">${esc(instFull(d.institution))}</a></dd></div><div><dt>Ramo</dt><dd>${course ? `<a href="/ramos/${course.id}/">${esc(d.course)}</a>` : esc(d.course)}</dd></div>${d.week ? `<div><dt>Semana</dt><dd>${d.week}</dd></div>` : ''}<div><dt>Formato</dt><dd>${isPdf ? `PDF · ${d.pages} páginas` : 'Imagen'}</dd></div><div><dt>Publicado</dt><dd><time datetime="${d.date}">${fmtDate(d.date)}</time></dd></div></dl>
<a class="side-thesis" href="/tesis/"><span class="icon-badge">${icon('cap', 24)}</span><span><strong>¿Tesis o proyecto de título?</strong><small>También te acompañamos, 100% original.</small></span>${icon('right', 18)}</a></aside></div>
<div class="container section compact rails">${sameCourse.length ? rail(`Más de ${d.course}`, sameCourse, course ? `/ramos/${course.id}/` : '/biblioteca/', sameCourse.length, 'Mismo ramo', true) : ''}${sameInst.length ? rail(`Más material ${instName(d.institution)}`, sameInst.slice(0, 10), `/instituciones/${d.institution}/`, sameInst.length, 'Misma institución', true) : ''}${!sameCourse.length && !sameInst.length ? rail('Últimos publicados', latest.filter(x => x !== d), '/biblioteca/', docs.length - 1, 'Biblioteca', true) : ''}</div>
<div class="container">${cta()}</div></div>`,
  }, d.date, [d.cover, ...d.images, ...figs.map(f => f.src)].map(src => ({ loc: abs(src) })));
}

// ---------- servicios (antes en la portada) ----------
{
  const crumbs = breadcrumbs([['Servicios']]);
  const steps = [
    ['Escríbenos tu ramo y semana', 'Por WhatsApp, con tu institución, el enunciado y la fecha de entrega.'],
    ['Reserva tu cupo', 'Con reservas anticipadas aseguras el apoyo para tu tarea de cada semana.'],
    ['Recibe tu solucionario a tiempo', 'Antes de la fecha de entrega, de manera confiable y segura.'],
  ];
  const gallery = [
    ['/assets/brand/el-solucionario-chile.webp', 1600, 609, 'Banner de El Solucionario con todos los ramos y el WhatsApp +56 9 8492 6335', 'Todos los ramos'],
    ['/assets/brand/tarjetas-el-solucionario.webp', 1448, 1086, 'Tarjetas de El Solucionario: tareas, exámenes, clases virtuales y asesoría online', 'Nuestros servicios'],
    ['/assets/brand/asesoria-internacional.webp', 771, 375, 'Asesoría universitaria en Chile, Perú, México y España', 'Asesoría internacional'],
  ];
  await emit('/servicios/', {
    title: 'Servicios: tareas semanales, exámenes y clases virtuales',
    description: `Tareas semanales, exámenes, clases virtuales y asesoría online en ${courses.length} ramos de IACC, UNAB, IPLACEX, INACAP y más. Cómo funciona y preguntas frecuentes.`,
    active: 'services',
    ld: [crumbs.ld, { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }],
    body: `${pageHero(crumbs, 'Servicios · El Solucionario', 'Apoyo académico <em>de principio a fin.</em>', 'Tareas semanales, exámenes, clases virtuales y asesoría online para estudiantes de Chile y Latinoamérica.', `<div class="btn-row">${button('Reservar mi semana', wa(reserveMsg))}${button(`Ver los ${courses.length} ramos`, '/ramos/', 'ghost', 'book')}</div>`)}
<section class="section"><div class="container"><div class="services">${services.map(sv => `<article class="service"><span class="icon-badge">${icon(sv.icon, 26)}</span><h2>${sv.href ? `<a href="${sv.href}">${esc(sv.name)}</a>` : esc(sv.name)}</h2><p>${esc(sv.text)}</p></article>`).join('')}</div>
${thesisBanner()}
<ul class="promises">${[['calendar', 'Reservas anticipadas'], ['clipboard', 'Reserva tus tareas semanales con nosotros'], ['shield', 'Pídelo de manera confiable y segura'], ['bell', 'Estamos ayudando justo ahora']].map(([ic, t]) => `<li>${icon(ic, 20)}<span>${t}</span></li>`).join('')}</ul></div></section>
<section class="section weekly"><div class="container weekly-grid">
<figure class="weekly-poster"><button class="gallery-open" data-lightbox="/assets/brand/ramos-chile.webp" data-alt="Catálogo de ramos de El Solucionario para estudiantes de Chile" aria-label="Ampliar el catálogo de ramos"><img src="/assets/brand/ramos-chile.webp" alt="Catálogo de ramos de El Solucionario para estudiantes de Chile" width="1055" height="1491" loading="lazy"></button><figcaption>${icon('shield', 18)} Calidad, confianza y resultados</figcaption></figure>
<div class="weekly-copy">${heading('Cómo funciona', `${courses.length} ramos y tareas con apoyo, <em>semana a semana.</em>`, 'Recuerda que hacemos tareas semanales: reserva tu semana con anticipación y recibe tu solucionario antes de la fecha de entrega. Si tu ramo no tiene material publicado, igual puedes agendarlo.')}
<ol class="steps">${steps.map(([t, p], i) => `<li><span class="step-num">${pad2(i + 1)}</span><div><h3>${esc(t)}</h3><p>${esc(p)}</p></div></li>`).join('')}</ol>
<div class="btn-row">${button('Reservar mi semana', wa(reserveMsg))}${button(`Ver los ${courses.length} ramos`, '/ramos/', 'outline', 'book')}</div></div>
</div></section>
<section class="section tinted"><div class="container"><div class="heading-row">${heading('Encuentra tu ramo', '¿En qué área necesitas <em>apoyo?</em>', 'Un catálogo ordenado para llegar más rápido a lo que buscas.')}<a class="link-arrow" href="/ramos/">Ver los ${courses.length} ramos ${icon('right', 16)}</a></div>
<div class="area-grid">${areas.map(a => `<a class="area-card" href="/ramos/?area=${a.id}"><span class="icon-badge">${icon(a.icon, 24)}</span><h3>${a.name}</h3><p>${a.description}</p><span class="area-count">${courses.filter(c => c.area === a.id).length} ramos</span></a>`).join('')}</div></div></section>
<section class="section gallery-section"><div class="container"><div class="heading-row">${heading('Conoce El Solucionario', 'Asesoría académica <em>en Chile.</em>', 'Nuestras piezas oficiales, con los ramos, servicios y canales de contacto.')}<div class="rail-actions"><button class="round-btn" data-rail-prev aria-label="Imagen anterior">${icon('left', 18)}</button><button class="round-btn" data-rail-next aria-label="Imagen siguiente">${icon('right', 18)}</button></div></div>
<div class="gallery" data-rail tabindex="0">${gallery.map(([src, w, h, alt, cap]) => `<figure class="gallery-item"><button class="gallery-open" data-lightbox="${src}" data-alt="${esc(alt)}" aria-label="Ampliar imagen: ${esc(cap)}"><img src="${src}" alt="${esc(alt)}" width="${w}" height="${h}" loading="lazy"></button><figcaption>${esc(cap)}</figcaption></figure>`).join('')}</div></div></section>
<section class="section tinted" id="preguntas"><div class="container faq-grid">${heading('Preguntas frecuentes', 'Lo que suelen <em>preguntarnos.</em>', 'Si te queda alguna duda, escríbenos por WhatsApp.')}<div class="faq-list">${faqs.map(([q, a], i) => `<details${i === 0 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></div></section>
${refsSection()}
<div class="container">${cta()}</div>`,
  });
}

// ---------- tesis, seminario y proyecto de título ----------
{
  const crumbs = breadcrumbs([['Tesis y titulación']]);
  const seminarDocs = docs.filter(d => d.course === 'Seminario de Título').sort((a, b) => (a.week || 0) - (b.week || 0));
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: thesis.faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const serviceLd = { '@context': 'https://schema.org', '@type': 'Service', name: 'Asesoría de tesis, seminario y proyecto de título', serviceType: 'Asesoría académica', url: abs('/tesis/'), description: 'Acompañamiento en tesis, seminario y proyecto de título: tema, marco teórico, metodología, análisis de datos, referencias en normas APA y defensa. 0% IA, 100% original y revisado con Turnitin.', provider: { '@id': `${s.domain}/#organizacion` }, areaServed: countries.map(c => c.name), availableChannel: { '@type': 'ServiceChannel', serviceUrl: `https://wa.me/${s.whatsapp}`, servicePhone: s.phone } };
  await emit('/tesis/', {
    title: 'Tesis, seminario y proyecto de título 100% original',
    description: `Asesoría de tesis, seminario y proyecto de título para IACC, UNAB, INACAP, IPLACEX y más: 0% IA, 100% original, revisado con Turnitin y normas APA. WhatsApp ${s.phone}.`,
    active: 'thesis',
    waFloat: { message: thesisMsg, cover: '/assets/brand/logo-buho.webp', kicker: 'Tesis y titulación', label: '¡Cotiza tu tesis!' },
    ld: [crumbs.ld, serviceLd, faqLd],
    body: `${pageHero(crumbs, 'Tesis · Seminario · Proyecto de título', 'Tu titulación, <em>de principio a fin.</em>', 'Te acompañamos en tu tesis, seminario o proyecto de título con un trabajo 0% IA, 100% original y personalizado, revisado con Turnitin.', `<div class="btn-row">${button('Cotizar mi tesis', wa(thesisMsg))}${button('Cómo trabajamos', '#proceso', 'ghost', 'right')}</div>${guaranteeRow(' is-pills is-dark')}`)}
${seminarDocs.length ? `<section class="section" id="seminario-de-titulo"><div class="container">${heading('Seminario de Título IACC', 'Tareas del Seminario de Título, <em>semana a semana.</em>', 'Enunciados de Ingeniería Industrial: problema, preguntas, objetivos, marco teórico, metodología y recolección de datos. Pide tu informe 100% original.')}${rail('Seminario de Título', seminarDocs, '/ramos/seminario-de-titulo/', seminarDocs.length, 'IACC · Ingeniería Industrial')}</div></section>` : ''}
<section class="section"><div class="container"><div class="services">${thesis.types.map(t => `<article class="service"><span class="icon-badge">${icon(t.icon, 26)}</span><h2>${esc(t.name)}</h2><p>${esc(t.text)}</p></article>`).join('')}</div></div></section>
<section class="section tinted"><div class="container thesis-grid"><div>${heading('Qué incluye', 'Todo lo que necesitas <em>para titularte.</em>', 'Pide el trabajo completo o solo la parte que te falta.')}<ul class="check-list check-grid">${thesis.includes.map(x => `<li>${icon('check', 18)} <span>${esc(x)}</span></li>`).join('')}</ul></div>
<aside class="guarantee-card"><p class="eyebrow">Nuestra garantía</p><h2>Original, personalizado y <em>sin IA.</em></h2>${guaranteeRow(' is-list')}${button('Cotizar por WhatsApp', wa(thesisMsg))}</aside></div></section>
<section class="section" id="proceso"><div class="container">${heading('Cómo trabajamos', 'Paso a paso, <em>con avances por capítulo.</em>', 'Coordinamos todo por WhatsApp, con plazos claros para cada entrega.')}<ol class="steps steps-grid">${thesis.steps.map(([title, text], i) => `<li><span class="step-num">${pad2(i + 1)}</span><div><h3>${esc(title)}</h3><p>${esc(text)}</p></div></li>`).join('')}</ol></div></section>
${refsSection(' tinted')}
<section class="section" id="preguntas"><div class="container faq-grid">${heading('Preguntas frecuentes', 'Sobre tesis y <em>proyectos de título.</em>', 'Si tienes otra duda, escríbenos por WhatsApp.')}<div class="faq-list">${thesis.faqs.map(([q, a], i) => `<details${i === 0 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></div></section>
<div class="container">${cta({ eyebrow: 'Tesis y titulación', title: 'Cotiza tu tesis o proyecto de título.', text: 'Cuéntanos tu carrera, institución, tema y fecha de entrega. Te respondemos por WhatsApp.', label: 'Cotizar por WhatsApp', message: thesisMsg })}</div>`,
  });
}

// ---------- clases virtuales ----------
{
  const crumbs = breadcrumbs([['Clases virtuales']]);
  const faqList = [
    ...classes.faqs.slice(0, 1),
    ['¿De qué ramos hacen clases?', `De los ${courses.length} ramos de nuestro catálogo: ${areas.map(a => a.name.toLowerCase()).join(', ')}. Si tu ramo no aparece, escríbenos igual.`],
    ...classes.faqs.slice(1),
  ];
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqList.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const serviceLd = { '@context': 'https://schema.org', '@type': 'Service', name: 'Clases virtuales y particulares online', serviceType: 'Clases particulares en línea', url: abs('/clases/'), description: `Clases virtuales personalizadas para estudiantes de IACC, UNAB, INACAP, IPLACEX, UDLA y más: reforzamiento, preparación de exámenes, apoyo con tareas y tesis en ${courses.length} ramos.`, provider: { '@id': `${s.domain}/#organizacion` }, areaServed: countries.map(c => c.name), availableChannel: { '@type': 'ServiceChannel', serviceUrl: `https://wa.me/${s.whatsapp}`, servicePhone: s.phone } };
  await emit('/clases/', {
    title: 'Clases virtuales y particulares online en Chile',
    description: `Clases virtuales personalizadas para IACC, UNAB, INACAP, IPLACEX, UDLA y más: reforzamiento, exámenes, tareas y tesis en ${courses.length} ramos. Agenda por WhatsApp ${s.phone}.`,
    active: 'services',
    waFloat: { message: classesMsg, cover: '/assets/brand/logo-buho.webp', kicker: 'Clases virtuales', label: '¡Agenda tu clase!' },
    ld: [crumbs.ld, serviceLd, faqLd],
    body: `${pageHero(crumbs, 'Clases virtuales · Chile y Latinoamérica', 'Clases virtuales y particulares, <em>a tu ritmo.</em>', 'Clases online personalizadas para entender tus ramos, preparar controles y exámenes y ponerte al día con tus tareas. Para estudiantes de IACC, UNAB, INACAP, IPLACEX, UDLA y más.', `<div class="btn-row">${button('Agendar mi clase', wa(classesMsg))}${button('Cómo funciona', '#proceso', 'ghost', 'right')}</div>`)}
<section class="section"><div class="container"><div class="services">${classes.types.map(t => `<article class="service"><span class="icon-badge">${icon(t.icon, 26)}</span><h2>${esc(t.name)}</h2><p>${esc(t.text)}</p></article>`).join('')}</div></div></section>
<section class="section tinted"><div class="container"><div class="heading-row">${heading('Ramos', 'Clases en <em>todas las áreas.</em>', `Elige tu área y revisa los ${courses.length} ramos del catálogo.`)}<a class="link-arrow" href="/ramos/">Ver los ${courses.length} ramos ${icon('right', 16)}</a></div>
<div class="area-grid">${areas.map(a => `<a class="area-card" href="/ramos/?area=${a.id}"><span class="icon-badge">${icon(a.icon, 24)}</span><h3>${a.name}</h3><p>${a.description}</p><span class="area-count">${courses.filter(c => c.area === a.id).length} ramos</span></a>`).join('')}</div></div></section>
<section class="section" id="proceso"><div class="container">${heading('Cómo funciona', 'Agenda tu clase <em>en minutos.</em>', 'Todo se coordina por WhatsApp.')}<ol class="steps steps-grid">${classes.steps.map(([title, text], i) => `<li><span class="step-num">${pad2(i + 1)}</span><div><h3>${esc(title)}</h3><p>${esc(text)}</p></div></li>`).join('')}</ol></div></section>
${refsSection(' tinted')}
<section class="section" id="preguntas"><div class="container faq-grid">${heading('Preguntas frecuentes', 'Sobre las <em>clases virtuales.</em>', 'Si tienes otra duda, escríbenos por WhatsApp.')}<div class="faq-list">${faqList.map(([q, a], i) => `<details${i === 0 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></div></section>
<div class="container">${cta({ eyebrow: 'Clases virtuales', title: 'Agenda tu clase virtual.', text: 'Cuéntanos tu ramo, institución y tema. Te proponemos horarios por WhatsApp.', label: 'Agendar por WhatsApp', message: classesMsg })}</div>`,
  });
}

// ---------- referencias: alumnos satisfechos ----------
if (references.length) {
  const crumbs = breadcrumbs([['Referencias']]);
  await emit('/referencias/', {
    title: references.some(isWork) ? 'Referencias y trabajos realizados: alumnos satisfechos' : 'Referencias: alumnos satisfechos con El Solucionario',
    description: `Capturas reales de WhatsApp${references.some(isWork) ? ' y trabajos realizados 100% únicos' : ''} de alumnos de IACC, UNAB, INACAP y más que confiaron en El Solucionario: tareas, exámenes y tesis 0% IA. WhatsApp ${s.phone}.`,
    active: 'refs',
    ld: [crumbs.ld],
    body: `${pageHero(crumbs, 'Referencias', 'Alumnos satisfechos, <em>capturas reales.</em>', `Conversaciones reales de WhatsApp${references.some(isWork) ? ' y trabajos realizados, personalizados y 100% únicos,' : ''} con estudiantes que confiaron en nosotros. Ocultamos sus nombres y números para cuidar su privacidad.`, `<div class="btn-row">${button('Pedir mi solucionario', wa(reserveMsg))}</div>${guaranteeRow(' is-pills is-dark')}`)}
<section class="section"><div class="container rails">${[
  ['Trabajos realizados', 'Personalizados y 100% únicos', references.filter(isWork)],
  ['Conversaciones de WhatsApp', 'Alumnos satisfechos', references.filter(r => !isWork(r))],
].filter(([, , list]) => list.length).map(([title, eyebrow, list]) => `<section class="rail-block" aria-label="${esc(title)}"><div class="rail-head"><div><p class="eyebrow">${esc(eyebrow)}</p><h2>${esc(title)} <span class="count">${list.length}</span></h2></div><div class="rail-actions"><button class="round-btn" data-rail-prev aria-label="Desplazar a la izquierda">${icon('left', 18)}</button><button class="round-btn" data-rail-next aria-label="Desplazar a la derecha">${icon('right', 18)}</button></div></div><div class="rail ref-rail" data-rail${list.length >= 3 ? ' data-autoplay' : ''} tabindex="0">${list.map(refCard).join('')}</div></section>`).join('')}</div></section>
<div class="container">${cta()}</div>`,
  });
}

// ---------- ramos ----------
{
  const crumbs = breadcrumbs([['Ramos']]);
  await emit('/ramos/', {
    title: 'Ramos con asesoría y solucionarios',
    description: `Catálogo de ${courses.length} ramos con apoyo académico: minería, industria, datos, finanzas, construcción y ciencias. Tareas IACC, UNAB, IPLACEX, INACAP y más.`,
    active: 'courses', ld: [crumbs.ld],
    body: `${pageHero(crumbs, 'Todos los ramos', 'Encuentra <em>tu ramo.</em>', 'Elige un área o busca por nombre. Si tu ramo aún no tiene material publicado, igual puedes agendar tu solucionario por WhatsApp.')}
<div class="container section compact"><section data-course-catalog><div class="search-field catalog-search">${icon('search', 20)}<label class="sr-only" for="course-search">Buscar un ramo</label><input id="course-search" type="search" placeholder="Por ejemplo: Interpretación de Planos" data-course-search autocomplete="off"></div>
<div class="filter-tabs" role="group" aria-label="Filtrar por área"><button type="button" data-area="" aria-pressed="true">Todos</button>${areas.map(a => `<button type="button" data-area="${a.id}" aria-pressed="false">${a.name}</button>`).join('')}</div>
<p class="muted" data-course-count aria-live="polite">${courses.length} ramos</p>
${areas.map(a => `<section class="course-group" data-course-group="${a.id}"><h2><span class="icon-badge sm">${icon(a.icon, 20)}</span>${a.name}</h2><div class="course-list">${courses.filter(c => c.area === a.id).map(c => { const n = docs.filter(d => courseOf(d)?.id === c.id).length; return `<a data-course data-search="${searchable(c.name)}" data-area="${a.id}" href="/ramos/${c.id}/">${esc(c.name)}<span${n ? ' class="has-docs"' : ''}>${n ? `${n} publicado${n > 1 ? 's' : ''}` : 'Pedir apoyo'}</span></a>`; }).join('')}</div></section>`).join('')}
<div data-course-empty hidden>${empty('No encontramos ese ramo en el catálogo. Escríbenos y cuéntanos qué necesitas.')}</div></section></div>
<div class="container">${cta()}</div>`,
  });
}
for (const c of courses) {
  const related = docs.filter(d => courseOf(d)?.id === c.id);
  const area = areas.find(a => a.id === c.area);
  const sameArea = docs.filter(d => !related.includes(d) && courseOf(d)?.area === c.area);
  const crumbs = breadcrumbs([['Ramos', '/ramos/'], [c.name]]);
  const insts = [...new Set(related.map(d => instName(d.institution)))];
  await emit(`/ramos/${c.id}/`, {
    title: related.length ? `${c.name}: exámenes, tareas y solucionarios` : `${c.name}: solucionario y asesoría`,
    description: related.length
      ? `${countLabel(related.length)} de ${c.name} (${insts.join(', ')}): revisa el enunciado en línea, descárgalo y pide tu solucionario por WhatsApp ${s.phone}.`
      : `Solucionario y asesoría en ${c.name} para estudiantes de IACC, UNAB, IPLACEX, INACAP y más. Reserva tus tareas semanales por WhatsApp ${s.phone}.`,
    active: 'courses',
    ld: [crumbs.ld, ...(related.length ? [{ ...itemList(related), name: `Material de ${c.name}` }] : [])],
    body: `${pageHero(crumbs, area.name, `${esc(c.name)}`, related.length ? `Exámenes y tareas de ${c.name} con su enunciado completo. ¿Necesitas el desarrollo? Agenda tu solucionario por WhatsApp.` : `Asesoría y solucionarios para ${c.name}: tareas semanales, exámenes y clases virtuales para estudiantes de IACC, UNAB, IPLACEX, INACAP y más.`, `<div class="btn-row">${button(`Pedir apoyo en ${c.name}`, wa(`Hola, vengo de Tareas IACC. Quiero apoyo en ${c.name}. Mi institución es: `))}</div>`)}
<div class="container section compact">${related.length ? `${heading('Material publicado', `${countLabel(related.length)} de ${esc(c.name)}`, 'Pulsa un documento para verlo en línea o descargarlo.')}<div class="doc-grid">${related.map(card).join('')}</div>` : empty(`Todavía no publicamos material de ${c.name}. Puedes pedir tu solucionario enviando el enunciado y la fecha de entrega.`)}
<div class="help-grid"><div class="help-note"><h2>Para coordinar tu asesoría</h2><p>Envíanos tu institución, la semana o unidad, el enunciado completo y la fecha de entrega. Trabajamos con reservas anticipadas para que llegues a tiempo.</p></div><div class="help-note"><h2>Qué incluye</h2><ul class="check-list">${services.map(sv => `<li>${icon('check', 16)} <strong>${esc(sv.name)}:</strong> ${esc(sv.text)}</li>`).join('')}</ul></div></div></div>
${sameArea.length ? `<div class="container section compact rails">${rail(`Más de ${area.name}`, sameArea, `/ramos/?area=${area.id}`, sameArea.length, 'Misma área', true)}</div>` : ''}
<div class="container">${cta()}</div>`,
  }, related[0]?.date || today);
}

// ---------- instituciones ----------
{
  const crumbs = breadcrumbs([['Universidades']]);
  await emit('/instituciones/', {
    title: 'Universidades e institutos: IACC, UNAB, UDLA, IPLACEX, INACAP, ICCE y UCSC',
    description: 'IACC es nuestra especialidad. También acompañamos a estudiantes de UNAB, IPLACEX, INACAP, UDLA, ICCE y UCSC con tareas, exámenes y asesoría académica.',
    active: 'institutions', ld: [crumbs.ld],
    body: `${pageHero(crumbs, 'Universidades e institutos de Chile', 'Elige tu universidad, <em>encuentra tu ramo.</em>', 'Cada universidad o instituto tiene su página con sus exámenes y tareas, ordenados por ramo y semana. IACC es nuestra especialidad.')}
<div class="container section compact"><div class="institution-grid">${instOrder.map(i => { const n = docs.filter(d => d.institution === i.id).length; return `<a class="institution-card${i.featured ? ' featured' : ''}" href="/instituciones/${i.id}/"><span class="eyebrow">${i.featured ? 'Nuestra especialidad' : 'Chile'}</span><h2>${i.name}</h2><p>${esc(i.full)}</p><span class="institution-status">${n ? countLabel(n) : 'Pedir asesoría'} ${icon('right', 16)}</span></a>`; }).join('')}</div></div>
<div class="container">${cta()}</div>`,
  });
}
for (const i of institutions) {
  const related = docs.filter(d => d.institution === i.id);
  const weeks = [...new Set(related.filter(d => d.week).map(d => d.week))].sort((a, b) => a - b);
  const crumbs = breadcrumbs([['Universidades', '/instituciones/'], [i.name]]);
  const weeksBlock = weeks.length > 1 ? `<section class="section compact"><div class="container iacc-feature"><div class="iacc-copy">${heading(`Especialistas en ${i.name}`, 'Una semana a la vez. <em>Un ramo a la vez.</em>', `Encuentra el material de ${i.name} por semana o agenda el apoyo para la semana que viene.`)}<div class="btn-row">${button('Agendar mi semana', wa(`Hola, estudio en ${i.name} y quiero agendar el solucionario de mi tarea semanal.`))}</div></div>
<div class="weeks"><p class="weeks-label">Semanas con material publicado</p><div class="week-grid">${weeks.map(w => `<a href="/biblioteca/?institucion=${i.id}&amp;semana=${w}"><small>Semana</small><strong>${pad2(w)}</strong><span>${countLabel(related.filter(d => d.week === w).length)}</span></a>`).join('')}</div><p class="weeks-note">${countLabel(related.length)} de ${i.name} en la biblioteca</p></div></div></section>` : '';
  // Qué hacemos y preguntas frecuentes de cada institución (contenido propio de la página, no solo el listado).
  const offer = [
    `<strong>Tareas semanales</strong> y trabajos de ${esc(i.name)}`,
    '<strong>Controles, evaluaciones sumativas y exámenes</strong>',
    '<strong>Foros, informes y casos</strong> según tu pauta',
    `<a href="/clases/"><strong>Clases virtuales</strong></a> de reforzamiento`,
    `<a href="/tesis/"><strong>Tesis, seminario y proyecto de título</strong></a>`,
    `<a href="/ramos/"><strong>${courses.length} ramos</strong></a> de minería, industria, datos, finanzas y más`,
  ];
  const instFaqs = [
    [`¿Hacen tareas y exámenes de ${i.name}?`, `Sí. Acompañamos a estudiantes de ${i.full} con tareas semanales, controles, evaluaciones sumativas, exámenes y clases virtuales en ${courses.length} ramos. Escríbenos tu ramo y la fecha de entrega por WhatsApp.`],
    [`¿Cómo pido el solucionario de mi tarea ${i.name}?`, `Envíanos por WhatsApp (${s.phone}) tu ramo, la semana o unidad, el enunciado y la fecha de entrega. Trabajamos con reservas anticipadas para que llegues a tiempo.`],
    ['¿El trabajo es original?', `Sí. Cada trabajo es 0% IA: lo hace un especialista desde cero, 100% original y personalizado según la pauta de ${i.name}, y lo revisamos con Turnitin antes de entregarlo.`],
    [`¿También apoyan tesis o proyecto de título en ${i.name}?`, 'Sí. Acompañamos tesis, seminarios y proyectos de título de principio a fin, con avances por capítulo y referencias en normas APA.'],
  ];
  const instFaqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: instFaqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const helpBlock = `<section class="section tinted"><div class="container faq-grid"><div>${heading(`Estudiantes de ${i.name}`, `Qué hacemos <em>por ti.</em>`, `Apoyo académico para ${i.full}, coordinado por WhatsApp.`)}<ul class="check-list inst-offer">${offer.map(x => `<li>${icon('check', 18)} <span>${x}</span></li>`).join('')}</ul></div>
<div class="faq-list">${instFaqs.map(([q, a], n) => `<details${n === 0 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></div></section>`;
  const kinds = related.some(d => /sumativa/i.test(`${d.type} ${d.title}`)) ? 'Tareas, sumativas y exámenes' : 'Tareas y exámenes';
  await emit(`/instituciones/${i.id}/`, {
    title: related.length ? `${kinds} ${i.name} resueltos` : `Tareas y exámenes ${i.name}: solucionarios y asesoría`,
    description: related.length
      ? `${countLabel(related.length)} de ${i.full}: ${kinds.toLowerCase()} ${formatsText}. Revisa el enunciado, descárgalo y pide tu solucionario por WhatsApp ${s.phone}.`
      : `Tareas semanales, exámenes, clases virtuales y tesis para estudiantes de ${i.full}: 0% IA, 100% original. Reserva por WhatsApp ${s.phone}.`,
    active: 'institutions',
    ld: [crumbs.ld, ...(related.length ? [{ ...itemList(related), name: `Material ${i.name}` }] : []), instFaqLd],
    body: `${pageHero(crumbs, i.featured ? 'Nuestra especialidad' : 'Estudiantes de Chile', `${kinds} <em>${i.name}</em>`, `Tareas semanales, controles, exámenes y clases virtuales para estudiantes de ${i.full}. ${related.length ? 'Revisa el material publicado o agenda el apoyo para tu próxima entrega.' : 'Agenda el apoyo para tus ramos y entregas semanales.'}`, `<div class="btn-row">${button(`Pedir apoyo ${i.name}`, wa(`Hola, estudio en ${i.name} y quiero pedir mi solucionario. Mi ramo es: `))}</div>`)}
<div class="container section compact">${related.length ? `${heading('Material publicado', `${countLabel(related.length)} de ${i.name}`, 'Ordenados del más reciente al más antiguo.')}<div class="doc-grid">${related.map(card).join('')}</div>` : empty(`Por ahora puedes escribirnos para pedir apoyo en tus ramos de ${i.name}.`)}</div>
${weeksBlock}
${helpBlock}
<div class="container">${cta()}</div>`,
  }, related[0]?.date || today);
}

// ---------- contacto ----------
{
  const crumbs = breadcrumbs([['Contacto']]);
  await emit('/contacto/', {
    title: 'Contacto y reservas por WhatsApp',
    description: `Contacta a El Solucionario por WhatsApp ${s.phone}. Reserva con anticipación tus tareas semanales, exámenes y clases virtuales.`,
    active: 'contact', ld: [crumbs.ld, { '@context': 'https://schema.org', '@type': 'ContactPage', name: 'Contacto El Solucionario', url: abs('/contacto/'), mainEntity: { '@id': `${s.domain}/#organizacion` } }, { '@context': 'https://schema.org', ...organization }],
    body: `${pageHero(crumbs, 'Conversemos sobre tu ramo', 'Estamos para <em>acompañarte.</em>', 'Cuéntanos qué estás estudiando y en qué necesitas apoyo. Coordinamos contigo por WhatsApp.')}
<div class="container section compact"><div class="contact-page"><div class="contact-info">
<a class="contact-detail" href="${esc(wa())}" ${ext}><span class="icon-badge is-wa">${waIcon(26)}</span><span><small>WhatsApp Chile</small><strong>${s.phone}</strong><em>wa.me/${s.whatsapp}</em></span></a>
<a class="contact-detail" href="${s.facebook}" ${ext}><span class="icon-badge is-fb">${icon('facebook', 24)}</span><span><small>Facebook</small><strong>El Solucionario</strong></span></a>
<a class="contact-detail" href="${s.facebookPage}" ${ext}><span class="icon-badge is-fb">${icon('facebook', 24)}</span><span><small>Facebook</small><strong>Tareas y Exámenes UNAB · IACC · INACAP · IPLACEX</strong></span></a>
${countryRow('Escríbenos desde tu país')}
<div class="help-note"><h2>Ten a mano</h2><p>Tu institución, el nombre del ramo, la semana o unidad, el enunciado y la fecha de entrega. ¿Dudas? Revisa las <a href="/servicios/#preguntas">preguntas frecuentes</a>.</p></div></div>
<form class="contact-form" data-contact-form action="https://wa.me/${s.whatsapp}" method="get"><h2>Prepara tu consulta</h2><p>Al continuar se abrirá WhatsApp con tu mensaje listo para enviar.</p>
<label for="contact-country">País<select id="contact-country" name="pais">${countries.map(c => `<option${c.featured ? ' selected' : ''}>${c.name}</option>`).join('')}<option>Otro país</option></select></label>
<label for="contact-institution">Institución<select id="contact-institution" name="institucion" required><option value="">Selecciona tu institución</option>${institutions.map(i => `<option>${i.name}</option>`).join('')}<option>Otra institución</option></select></label>
<label for="contact-course">Ramo<input id="contact-course" name="ramo" placeholder="Ej. Interpretación de Planos" required maxlength="150" list="course-options"><datalist id="course-options">${courses.map(c => `<option value="${esc(c.name)}"></option>`).join('')}</datalist></label>
<div class="form-row"><label for="contact-week">Semana o unidad <span class="optional">(opcional)</span><input id="contact-week" name="semana" placeholder="Ej. Semana 5" maxlength="50"></label><label for="contact-date">Fecha de entrega <span class="optional">(opcional)</span><input id="contact-date" name="fecha" type="date"></label></div>
<label for="contact-message">¿En qué necesitas apoyo?<textarea id="contact-message" name="consulta" rows="4" placeholder="Cuéntanos brevemente sobre tu tarea o examen." maxlength="1500"></textarea></label>
<button type="submit" class="btn btn-wa">${waIcon(19)}<span>Continuar en WhatsApp</span></button><small>Revisarás y enviarás el mensaje desde WhatsApp. Este sitio no almacena tu consulta.</small></form></div></div>`,
  });
}

// ---------- 404, sitemap y robots ----------
await writeFile(path.join(output, '404.html'), layout({ title: 'Página no encontrada', description: 'La página que buscas no existe. Vuelve a la biblioteca de Tareas IACC.', route: '/404.html', body: `<div class="container section not-found"><p class="eyebrow">Error 404</p><h1>No encontramos <em>esta página.</em></h1><p>Puede que el enlace haya cambiado. Busca tu ramo o vuelve a la biblioteca.</p>${searchForm('nf-search')}<div class="btn-row">${button('Ir a la biblioteca', '/biblioteca/', 'navy', 'book')}${button('Volver al inicio', '/', 'outline')}</div></div>` }).replace('content="index, follow, max-image-preview:large"', 'content="noindex"'));
const xmlEsc = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
await writeFile(path.join(output, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${pages.map(p => `<url><loc>${abs(p.route)}</loc><lastmod>${p.lastmod}</lastmod>${p.images.map(img => `<image:image><image:loc>${xmlEsc(img.loc)}</image:loc></image:image>`).join('')}</url>`).join('\n')}
</urlset>
`);
await writeFile(path.join(output, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${s.domain}/sitemap.xml\n`);
console.log(`Sitio generado: ${pages.length} páginas, ${exams.length} exámenes y ${tasks.length} tareas (${docs.filter(d => d.format === 'pdf').length} PDF, ${docs.filter(d => d.format === 'imagen').length} imágenes), ${courses.length} ramos.${allDocs.length > docs.length ? ` (${allDocs.length - docs.length} borradores sin publicar)` : ''}`);
