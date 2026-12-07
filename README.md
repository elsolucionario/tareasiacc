# tareasiacc.com · El Solucionario

Exámenes y tareas resueltos (en PDF y en imagen) y asesoría académica de **El Solucionario** (WhatsApp +56 9 8492 6335). Sitio estático: no necesita base de datos, WordPress ni servidor propio. Se publica gratis en **GitHub Pages** con el dominio `tareasiacc.com` y se indexa con **Google Search Console**.

## Qué incluye

- **Inicio**: portada con carrusel 3D automático de todas las portadas (cada documento nuevo aparece solo), buscador, una fila que se desliza con las **universidades e institutos** (IACC, UNAB, UDLA...) y otra con las banderas de Chile, Perú, México, España, Ecuador, Uruguay y Argentina (cada una abre WhatsApp indicando el país), y carruseles automáticos sin botones: **Exámenes**, **Tareas en PDF** y **Tareas en imágenes** (este último aparece cuando hay alguna imagen publicada).
- **Exámenes** (`/examenes/`) y **Tareas PDF** (`/tareas/`): listados estáticos con filtros (formato, institución, ramo, semana). `/biblioteca/` reúne todo y atiende las búsquedas.
- **Una página por documento** en `/biblioteca/<slug>/`. Se abre directo en el visor (arriba quedan el título y los datos; debajo, el recuadro de WhatsApp). Incluye:
  - PDF: visor tipo libro (portada sola y luego páginas de a dos; una página en el celular), miniaturas, flechas del teclado, deslizar con el dedo y pantalla completa;
  - imagen: la imagen con marca de agua y botón **Ver imagen completa**;
  - botones de compartir (WhatsApp, Facebook, Telegram, copiar enlace), descripción SEO propia, etiquetas y el texto del documento para que Google lo indexe;
  - **Figuras e imágenes del documento**: los planos, diagramas y tablas en imagen que trae el PDF, cada uno con su pie de foto y el texto que se lee dentro (OCR), para que aparezcan en Google Imágenes;
  - botón flotante de WhatsApp **¡Pide tu solucionario!** con la miniatura del documento. El mensaje que llega incluye el nombre, el ramo y el enlace de la ficha; WhatsApp muestra la portada como vista previa (cuando el sitio ya está publicado en `tareasiacc.com`);
  - carruseles "Más de <ramo>" y "Más material <institución>" que se deslizan solos;
  - datos estructurados (`DigitalDocument`, `BreadcrumbList`) e imagen para redes sociales (la portada).
- El PDF también tiene URL propia e indexable: `/pdf/<slug>.pdf`.
- **Servicios** (`/servicios/`): servicios, reservas de tareas semanales, áreas, galería y preguntas frecuentes.
- **Tesis** (`/tesis/`): tesis, seminario y proyecto de título (tipos de trabajo, qué incluye, referencias en normas APA, cómo trabajamos y preguntas frecuentes). Se anuncia también en el menú, en el inicio (debajo de Exámenes), en Servicios, en cada ficha y en el pie de página.
- **Clases** (`/clases/`): clases virtuales y particulares online (tipos de clase, áreas, cómo agendar y preguntas frecuentes). Textos en `classes` de `content/catalog.mjs`. Se enlaza desde Servicios, cada universidad y el pie de página.
- **Universidades** (`/instituciones/<id>/`): cada una tiene su material, sus semanas y un bloque propio "Qué hacemos por ti" con preguntas frecuentes de esa institución (para búsquedas como "tareas INACAP").
- **Vistas de cada PDF** (👁 "6 vistas"): la ficha suma 1 vista por visita (una vez por sesión) y las tarjetas muestran el número (si aún no tiene vistas, no se muestra nada). Usa el contador gratuito `abacus.jasoncameron.dev`, sin cuenta (`viewsApi` y `viewsNamespace` en `content/catalog.mjs`; vacío = sin contador). Desde localhost o la red local cuenta en `tareasiacc-biblioteca-prueba`, así las pruebas no suman vistas reales.
- **Estilo navideño** (guirnalda de luces bajo la cabecera, nieve en las secciones azules, gorro en el logo y en el botón de WhatsApp, 🎄 en la portada): solo del 1 al 31 de diciembre según la fecha de quien visita; el 1 de enero desaparece solo, sin volver a publicar, y reaparece el próximo diciembre. Es solo CSS (`.navidad` al final de `public/styles.css`); para apagarlo, `christmas: false` en `content/catalog.mjs`.
- **Garantías** (0% IA, 100% original y personalizado, revisado con Turnitin): junto al botón de WhatsApp de cada ficha, en la barra lateral, en el inicio, en los listados y en la página de tesis.
- **Universidades** (`/instituciones/`) y una página por universidad o instituto (`/instituciones/<id>/`, con sus exámenes y tareas y las semanas con material), páginas por **ramo** (58), contacto que arma el mensaje de WhatsApp, `sitemap.xml` con imágenes y `robots.txt`.

Si el `type` del documento contiene "Evaluación", "Examen", "Prueba", "Sumativa", "Control" o "Solemne" se publica en **Exámenes**; si no, en **Tareas**. Para forzarlo agrega `"categoria": "examen"` o `"categoria": "tarea"` en su ficha.

## Trabajar en tu computador

Requiere Node.js 22 o superior (y Python con PyMuPDF y Pillow solo para procesar PDF e imágenes nuevos; Tesseract OCR con español es opcional).

```powershell
npm run build
```

```powershell
npm start
```

Abrir http://127.0.0.1:4173. `npm run check` revisa enlaces rotos, un título H1 por página, títulos y descripciones únicos, JSON-LD válido, PDF, imágenes, portadas y sitemap.

## Agregar un PDF nuevo

1. Crea una carpeta con un nombre descriptivo en minúsculas y guiones (será la URL), por ejemplo `public/assets/documents/s4-tarea-metrologia-calibracion-iacc/`, y guarda dentro el archivo como `documento.pdf`.
2. Ejecuta `npm run pdf`. Genera las páginas, miniaturas, portada y el texto (`content/textos/`) y agrega un borrador en `content/documents.json`.
3. En `content/documents.json` completa el borrador: `title`, `description` (unos 150 caracteres, única, con ramo + institución + tema), `tags`, `institution` (`iacc`, `unab`, `udla`, `ucsc`, `iplacex`, `inacap`, `icce`), `course` (nombre exacto del ramo en `content/catalog.mjs`), `type`, `week` y `date` (AAAA-MM-DD). Borra la línea `"borrador": true`.
4. Ejecuta `npm run build` y `npm run check`, y sube los cambios (ver abajo). GitHub publica solo.

## Material de otras universidades

La web se ordena por **universidad → ramo → semana**: así buscan los estudiantes en Chile ("tarea semana 5 interpretación de planos IACC"). Un documento de otra universidad se agrega igual que cualquier PDF; lo único que cambia es `institution` en su ficha:

| Universidad o instituto | `institution` |
|---|---|
| Instituto Profesional IACC | `iacc` |
| Universidad Andrés Bello | `unab` |
| Universidad de Las Américas | `udla` |
| Universidad Católica de la Santísima Concepción | `ucsc` |
| Instituto Profesional IPLACEX | `iplacex` |
| INACAP | `inacap` |
| ICCE | `icce` |

Con eso aparece solo en su página de universidad, en la fila de universidades del inicio, en los filtros de Exámenes y Tareas y en los carruseles. Si el ramo no existe todavía, agrégalo en `content/catalog.mjs` (lista `courses`). Para una universidad nueva (por ejemplo Universidad de Chile), agrega una línea en `institutions` de `content/catalog.mjs`: `{ id: 'uchile', name: 'U. de Chile', full: 'Universidad de Chile' }`.

Consejo para el nombre de la carpeta (será la URL): semana + tipo + tema + ramo + universidad, por ejemplo `s4-tarea-costos-produccion-contabilidad-de-costos-unab`.

## Cómo te encuentra Google (SEO)

- **Por texto**: cada ficha publica el texto completo del documento, página por página. `npm run pdf` lo extrae del PDF; las imágenes y las páginas escaneadas se leen con **OCR** (Tesseract).
- **Por imagen**: Google Imágenes indexa la portada, cada página (con un texto alternativo que describe esa página) y las **figuras** que trae el PDF (planos, diagramas, tablas), cada una como imagen propia con su pie de foto y las palabras que se leen dentro. Todas van en el sitemap de imágenes y en los datos estructurados.
- **Por enlace**: título, descripción y URL únicos por documento, enlaces internos por universidad, ramo y semana.

`npm run figuras` vuelve a extraer las figuras de todos los PDF (también se ejecuta al final de `npm run pdf`). El OCR necesita Tesseract con español; si no está instalado todo funciona igual, solo sin el texto de las imágenes.

## Referencias: alumnos satisfechos (capturas de WhatsApp)

La sección **Alumnos satisfechos** (inicio, Servicios, Tesis y la página `/referencias/`) y el enlace "Ver referencias" del recuadro de WhatsApp de cada ficha aparecen solos cuando hay al menos una captura publicada. Sin capturas no se muestra nada.

1. Copia las capturas originales en `referencias/capturas/`. Esa carpeta **no se publica** (está en `.gitignore`) porque tiene nombres y números de los alumnos.
2. Ejecuta `npm run referencias`. Cada captura nueva queda como borrador en `content/referencias.json` y se genera una copia en `referencias/revisar/` con:
   - los números de teléfono y correos tapados automáticamente (con OCR);
   - la barra superior del chat (nombre y foto del contacto) tapada, en capturas de pantalla completa;
   - la marca de agua diagonal de El Solucionario (mismo texto y opacidad que la de los PDF), para que no se pueda copiar la captura sin la marca;
   - el crédito tareasiacc.com.
3. Abre la imagen de `referencias/revisar/` y comprueba que no se vea ningún nombre, número ni foto. Si falta tapar algo, agrega un rectángulo en `ocultar` (`[x0, y0, x1, y1]` en % del ancho y alto; por ejemplo `[0, 0, 100, 11]` es la barra superior) y vuelve a ejecutar.
4. Completa `institution`, `course` y, si quieres, `caption` (una frase **textual** del alumno, sin inventar), borra `"borrador": true` y ejecuta `npm run referencias` otra vez: la imagen pasa a `public/assets/referencias/` y se publica.

`enfoque` (0 a 100) elige qué parte de la captura se ve en la miniatura: 0 = arriba, 100 = abajo. En capturas horizontales (por ejemplo, WhatsApp Web) usa `[x, y]`: `[0, 50]` muestra el lado izquierdo, donde están los mensajes del alumno.

## Agregar un examen o tarea en imagen (foto o captura)

1. Crea una carpeta con el nombre de la URL, por ejemplo `public/assets/imagenes/s5-tarea-calculo-derivadas-iacc/`, y guarda dentro la foto como `original.jpg` (también sirve `.png` o `.webp`). El original **no** se publica.
2. Ejecuta `npm run imagenes`. Genera `imagen.webp` con la marca de agua de El Solucionario y la franja de WhatsApp, la portada para los carruseles y un borrador en `content/documents.json` con `"format": "imagen"`.
3. Completa el borrador igual que un PDF (`title`, `description`, `institution`, `course`, `type`, `week`, `date`) y borra `"borrador": true`. El texto del enunciado se lee con OCR y queda en `content/textos/<slug>.txt`: revísalo y corrige lo que haga falta (Google lo indexa).
4. `npm run build`, `npm run check` y sube los cambios.

Si el PDF trae la marca antigua de Biblioteca Lindey (+51), `npm run pdf:marca` la reemplaza por la de El Solucionario (+56) y guarda el original en `referencias/pdf-originales/` (esa carpeta no se sube a GitHub). Si el PDF no trae ninguna marca (por ejemplo, el enunciado original de IACC), `npm run pdf:marca` le pone la de El Solucionario con el mismo estilo (diagonal y pie con enlace a WhatsApp con el nombre del documento); conviene completar antes el título en `content/documents.json` para que el mensaje de WhatsApp lo incluya. Luego ejecuta `npm run pdf`.

`scripts/import-chile.mjs` es de la primera versión: importaba desde solucionariouni.com y **sobrescribe** el inventario. Ya no se usa.

## Datos de contacto y marca

Teléfono, WhatsApp, Facebook, países, servicios, garantías (`guarantees`), la página de tesis (`thesis`) y preguntas frecuentes están en `content/catalog.mjs`. Los ramos también (agrupados por área).

## Publicar con GitHub (una sola vez)

1. En GitHub crea un repositorio **público** llamado `tareasiacc` (GitHub Pages gratis requiere repositorio público).
2. En esta carpeta:

```powershell
git init -b main
```

```powershell
git add .
```

```powershell
git commit -m "Sitio tareasiacc.com"
```

```powershell
git remote add origin https://github.com/TU_USUARIO/tareasiacc.git
```

```powershell
git push -u origin main
```

3. En el repositorio: **Settings → Pages → Build and deployment → Source: GitHub Actions**. Cada `git push` vuelve a generar y publicar el sitio (pestaña **Actions**).
4. **Settings → Pages → Custom domain**: escribe `tareasiacc.com`, guarda y, cuando esté disponible, activa **Enforce HTTPS**.
5. En el panel DNS de donde compraste el dominio:

| Tipo | Nombre | Valor |
|---|---|---|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| CNAME | www | TU_USUARIO.github.io |

Los cambios de DNS pueden tardar hasta 24 horas.

## Google Search Console (indexar en Google)

1. Entra a https://search.google.com/search-console con la cuenta Google del negocio y agrega la propiedad.
   - **Dominio** `tareasiacc.com` (recomendado): Google entrega un registro **TXT**; agrégalo en el DNS.
   - **Prefijo de URL** `https://tareasiacc.com/`: elige "Etiqueta HTML", copia solo el código de `content="..."`, pégalo en `googleSiteVerification` dentro de `content/catalog.mjs` y sube el cambio.
2. Menú **Sitemaps** → envía `sitemap.xml`.
3. En **Inspección de URLs** pega la portada y algunas fichas de PDF y pulsa **Solicitar indexación**.
4. Opcional: crea una propiedad de Google Analytics 4 y pega su ID (`G-…`) en `googleAnalyticsId`.

Buenas prácticas para posicionar: una descripción distinta para cada documento, títulos con ramo + institución + semana, publicar con frecuencia y compartir los enlaces de cada ficha en Facebook y WhatsApp.

## Archivos

- `content/catalog.mjs`: marca, contactos, países, instituciones, ramos, servicios, garantías, tesis y preguntas frecuentes.
- `content/documents.json`: ficha de cada documento (PDF o imagen). `content/textos/`: texto de cada documento. `content/figuras.json`: figuras de cada PDF (se genera solo). `content/referencias.json`: capturas de alumnos satisfechos.
- `public/`: estilos, JavaScript, imágenes de marca, páginas de los PDF, `CNAME` del dominio.
- `scripts/build.mjs`: genera el sitio en `dist/`. `scripts/check.mjs`: verificaciones. `scripts/serve.mjs`: servidor local.
- `scripts/procesar_pdfs.py` y `scripts/remarcar_pdfs.py`: preparación de PDF. `scripts/procesar_imagenes.py`: preparación de imágenes. `scripts/figuras.py`: figuras de los PDF. `scripts/referencias.py`: capturas de alumnos satisfechos. `scripts/ocr.py`: lectura de texto en imágenes.
- `.github/workflows/publicar.yml`: publicación automática en GitHub Pages.

El sitio indica que es un servicio independiente, sin afiliación con IACC ni con las demás instituciones.
