import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { courses, institutions, settings } from '../content/catalog.mjs';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const walk = async dir => (await Promise.all((await readdir(dir, { withFileTypes: true })).map(entry => (entry.isDirectory() ? walk(path.join(dir, entry.name)) : path.join(dir, entry.name))))).flat();
const files = await walk(dist);
const html = files.filter(file => file.endsWith('.html'));
const docs = JSON.parse(await readFile(path.join(root, 'content/documents.json'), 'utf8')).filter(d => !d.borrador);
const figures = JSON.parse(await readFile(path.join(root, 'content/figuras.json'), 'utf8').catch(() => '{}'));
const references = JSON.parse(await readFile(path.join(root, 'content/referencias.json'), 'utf8').catch(() => '[]')).filter(r => r.image && !r.borrador);
let figureCount = 0;
const viewKeys = new Set();
const exists = async file => Boolean((await stat(file).catch(() => null))?.isFile());

assert.equal(new Set(courses.map(c => c.id)).size, courses.length, 'Los ramos deben ser únicos');
assert.equal(new Set(docs.map(d => d.slug)).size, docs.length, 'Los slugs de documentos deben ser únicos');

const titles = new Map();
const descriptions = new Map();
let links = 0;
let jsonld = 0;
const warnings = [];
for (const file of html) {
  const content = await readFile(file, 'utf8');
  const name = path.relative(dist, file);
  assert.match(content, /<html lang="es-CL">/, `Idioma: ${name}`);
  assert.equal((content.match(/<h1\b/g) || []).length, 1, `Debe haber un h1: ${name}`);
  assert.ok(!/51970302148|970 302 148|lindey|solucionariouni/i.test(content), `Marca o número antiguo en ${name}`);
  const title = content.match(/<title>([^<]*)<\/title>/)?.[1];
  const description = content.match(/<meta name="description" content="([^"]*)"/)?.[1];
  assert.ok(title && description, `Falta title o description: ${name}`);
  if (!name.startsWith('404')) {
    assert.ok(!titles.has(title), `Título repetido en ${name} y ${titles.get(title)}`);
    assert.ok(!descriptions.has(description), `Descripción repetida en ${name} y ${descriptions.get(description)}`);
    titles.set(title, name);
    descriptions.set(description, name);
    assert.match(content, /<link rel="canonical" href="https:\/\/[^"]+\/"/, `Canónica: ${name}`);
    if (description.length > 190) warnings.push(`Descripción larga (${description.length}): ${name}`);
  }
  for (const m of content.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    JSON.parse(m[1]);
    jsonld++;
  }
  for (const m of content.matchAll(/(?:src|href)="(\/[^"?#]*)(?:[?#][^"]*)?"/g)) {
    let target = path.join(dist, decodeURI(m[1]));
    if (m[1].endsWith('/')) target = path.join(target, 'index.html');
    assert.ok(await exists(target), `Enlace roto ${m[1]} en ${name}`);
    links++;
  }
  for (const m of content.matchAll(/href="(https:\/\/wa\.me\/[^"]+)"/g)) {
    const pathname = new URL(m[1].replace(/&amp;/g, '&')).pathname;
    assert.ok(pathname === `/${settings.whatsapp}` || pathname === '/', `WhatsApp incorrecto en ${name}: ${pathname}`);
  }
}
const sitemap = await readFile(path.join(dist, 'sitemap.xml'), 'utf8');
for (const doc of docs) {
  assert.ok(institutions.some(i => i.id === doc.institution), `Institución desconocida: ${doc.slug}`);
  assert.ok(doc.description, `Falta descripción: ${doc.slug}`);
  assert.ok(await exists(path.join(dist, doc.cover)), `Portada: ${doc.slug}`);
  if (doc.format === 'imagen' || !doc.pdf) {
    assert.equal(doc.images.length, 1, `Imagen única: ${doc.slug}`);
    assert.ok((await stat(path.join(dist, doc.images[0]))).size > 1000, `Imagen: ${doc.slug}`);
    assert.ok(!(await exists(path.join(dist, doc.images[0].replace(/[^/]+$/, 'original.jpg')))), `Original publicado: ${doc.slug}`);
  } else {
    assert.equal(doc.pages, doc.images.length, `Páginas: ${doc.slug}`);
    assert.equal((await readFile(path.join(dist, 'pdf', `${doc.slug}.pdf`))).subarray(0, 5).toString(), '%PDF-', `PDF: ${doc.slug}`);
    for (const image of doc.images) {
      assert.ok((await stat(path.join(dist, image))).size > 100, `Página: ${image}`);
      assert.ok(await exists(path.join(dist, image.replace(/pagina-(\d+)\.jpg$/, 'mini-$1.jpg'))), `Miniatura: ${image}`);
    }
  }
  assert.ok(sitemap.includes(`${settings.domain}/biblioteca/${doc.slug}/`), `Falta en sitemap: ${doc.slug}`);
  // Figuras para Google Imágenes: el archivo existe, está en la ficha y en el sitemap de imágenes.
  const page = await readFile(path.join(dist, 'biblioteca', doc.slug, 'index.html'), 'utf8');
  for (const figure of figures[doc.slug] || []) {
    assert.ok((await stat(path.join(dist, figure.src))).size > 1000, `Figura: ${figure.src}`);
    assert.ok(page.includes(`src="${figure.src}"`), `Figura sin mostrar: ${figure.src}`);
    assert.ok(sitemap.includes(`${settings.domain}${figure.src}`), `Figura fuera del sitemap: ${figure.src}`);
    figureCount++;
  }
  // Contador de vistas: la ficha suma la visita con una clave válida para el servicio (3 a 64 caracteres).
  if (settings.viewsApi) {
    const key = page.match(/data-views="([^"]+)" data-count/)?.[1];
    assert.ok(key && /^[A-Za-z0-9_.-]{3,64}$/.test(key), `Contador de vistas: ${doc.slug}`);
    viewKeys.add(key);
  }
}
if (settings.viewsApi) assert.equal(viewKeys.size, docs.length, 'Hay claves de vistas repetidas');
for (const route of ['examenes', 'tareas', 'biblioteca', 'servicios', 'tesis', 'clases', 'contacto']) assert.ok(await exists(path.join(dist, route, 'index.html')), `Falta /${route}/`);
for (const id of ['cl', 'pe', 'mx', 'es', 'ec', 'uy', 'ar']) assert.ok(await exists(path.join(dist, 'assets/flags', `${id}.svg`)), `Bandera ${id}`);
assert.ok(await exists(path.join(dist, 'CNAME')), 'Falta CNAME para GitHub Pages');
// Referencias (capturas de alumnos): cada una publicada, visible en /referencias/ y sin el original con datos personales.
if (references.length) {
  const page = await readFile(path.join(dist, 'referencias', 'index.html'), 'utf8');
  for (const r of references) {
    assert.ok(await exists(path.join(dist, r.image)), `Falta la captura ${r.image}`);
    assert.ok(page.includes(`src="${r.image}"`), `La captura ${r.image} no aparece en /referencias/`);
  }
}
assert.ok(!files.some(file => file.includes(`${path.sep}capturas${path.sep}`) || file.includes(`${path.sep}revisar${path.sep}`)), 'Las capturas originales y los borradores (referencias/) no se deben publicar');
const publishedRefs = new Set(references.map(r => r.image));
for (const file of files.filter(f => f.includes(`${path.sep}assets${path.sep}referencias${path.sep}`))) {
  assert.ok(publishedRefs.has(`/assets/referencias/${path.basename(file)}`), `Captura sin publicar en la carpeta pública: ${path.basename(file)} (ejecuta npm run referencias)`);
}
warnings.forEach(w => console.warn(`Aviso: ${w}`));
console.log(`OK: ${html.length} páginas HTML, ${links} enlaces locales, ${jsonld} bloques JSON-LD, ${docs.length} documentos (PDF e imágenes) con portada, ${figureCount} figuras en el sitemap de imágenes, ${references.length} referencias de alumnos, títulos y descripciones únicos.`);
