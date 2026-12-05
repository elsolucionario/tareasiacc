import { mkdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const origin = 'https://solucionariouni.com';
const entities = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
const clean = s => s.replace(/<[^>]+>/g, '').replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, c) => c.startsWith('#x') ? String.fromCodePoint(parseInt(c.slice(2), 16)) : c.startsWith('#') ? String.fromCodePoint(+c.slice(1)) : entities[c] || m).trim();
async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`${response.status}: ${url}`);
  return response;
}
async function save(url, filename) {
  const destination = path.join(root, 'public', filename);
  try { await access(destination); return; } catch {}
  const response = await get(url);
  await mkdir(path.dirname(destination), { recursive: true });
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (filename.endsWith('.pdf') && new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') throw new Error(`Invalid PDF: ${url}`);
  await writeFile(destination, bytes);
}
const documents = [];
for (const institution of ['iacc', 'unab', 'udla', 'ucsc']) {
  const source = `${origin}/universidad/${institution}/`;
  const html = await (await get(source)).text();
  for (const block of html.matchAll(/<section class="bloque"><h2>([\s\S]*?)<\/h2>([\s\S]*?)<\/section>/g)) {
    for (const match of block[2].matchAll(/<li class="ficha ficha--doc"([^>]*)>([\s\S]*?)<\/li>/g)) {
      const card = match[2];
      const href = card.match(/<a href="([^"]+)"/)?.[1];
      const sourceUrl = new URL(href, source).href;
      const slug = sourceUrl.split('/').filter(Boolean).at(-1);
      const title = clean(card.match(/class="ficha__titulo">([\s\S]*?)<\/span>/)?.[1] || '');
      const metadata = clean(card.match(/class="ficha__meta">([\s\S]*?)<\/span>/)?.[1] || '');
      const page = await (await get(sourceUrl)).text();
      const pdfHref = page.match(/href="([^"]+\.pdf)"/)?.[1];
      if (!pdfHref || !title) throw new Error(`Incomplete document: ${sourceUrl}`);
      const images = [...new Set([...page.matchAll(/<img[^>]+src="([^"]+\/pagina-\d+\.jpg)"/g)].map(m => new URL(m[1], sourceUrl).href))];
      const coverUrl = new URL(card.match(/<img[^>]+src="([^"]+)"/)[1], source).href;
      const pdfFile = `assets/documents/${slug}/documento.pdf`;
      const cover = `assets/documents/${slug}/portada.jpg`;
      const pageFiles = images.map((_, i) => `assets/documents/${slug}/pagina-${i + 1}.jpg`);
      await Promise.all([save(new URL(pdfHref, sourceUrl).href, pdfFile), save(coverUrl, cover)]);
      for (let i = 0; i < images.length; i += 4) {
        await Promise.all(images.slice(i, i + 4).map((url, offset) => save(url, pageFiles[i + offset])));
      }
      documents.push({ slug, title, institution, course: clean(block[1]), type: metadata.split(' · ')[0], pages: images.length, week: Number(title.match(/\bS(\d+)\b/)?.[1]) || null, date: match[1].match(/data-fecha="([^"]+)"/)?.[1] || '', sourceUrl, pdf: `/${pdfFile}`, cover: `/${cover}`, images: pageFiles.map(file => `/${file}`) });
      console.log(`Imported ${institution.toUpperCase()}: ${title}`);
    }
  }
}
if (documents.length < 1) throw new Error('No Chilean documents found');
await mkdir(path.join(root, 'content'), { recursive: true });
await writeFile(path.join(root, 'content/documents.json'), JSON.stringify(documents, null, 2) + '\n');
console.log(`Imported ${documents.length} documents. Files are stored locally.`);
