export const settings = {
  name: 'Tareas IACC',
  service: 'El Solucionario',
  domain: 'https://tareasiacc.com',
  phone: '+56 9 8492 6335',
  whatsapp: '56984926335',
  facebook: 'https://www.facebook.com/profile.php?id=61550748300429',
  facebookPage: 'https://www.facebook.com/solucionarioIACC',
  // Google Search Console: pega aquí solo el código del meta "google-site-verification".
  googleSiteVerification: '',
  // Google Analytics 4 (opcional): por ejemplo 'G-XXXXXXXXXX'. Vacío = sin analítica.
  googleAnalyticsId: '',
  // Vistas de cada PDF: contador gratuito y sin cuenta (el mismo que usa solucionariouni.com).
  // Vacío = sin contador. Desde localhost se usa el espacio "<espacio>-prueba" para no sumar vistas falsas.
  viewsApi: 'https://abacus.jasoncameron.dev',
  viewsNamespace: 'tareasiacc-biblioteca',
  // Estilo navideño (guirnalda, nieve y gorros): solo del 1 al 31 de diciembre según la fecha del visitante.
  // El 1 de enero desaparece solo, sin volver a publicar. false = no se muestra nunca.
  christmas: true,
};
// Países que se muestran con su bandera. Cada uno abre WhatsApp con un mensaje indicando el país.
export const countries = [
  { id: 'cl', name: 'Chile', featured: true },
  { id: 'pe', name: 'Perú' },
  { id: 'mx', name: 'México' },
  { id: 'es', name: 'España' },
  { id: 'ec', name: 'Ecuador' },
  { id: 'uy', name: 'Uruguay' },
  { id: 'ar', name: 'Argentina' },
];
export const services = [
  { icon: 'pen', name: 'Tareas', text: 'Apoyo en tus trabajos y actividades semanales.', href: '/tareas/' },
  { icon: 'clipboard', name: 'Exámenes', text: 'Preparación y resolución en tiempo real.', href: '/examenes/' },
  { icon: 'screen', name: 'Clases virtuales', text: 'Acompañamiento en clases y contenidos.', href: '/clases/' },
  { icon: 'headset', name: 'Asesoría online', text: 'Atención personalizada, rápida y confiable.' },
];
export const faqs = [
  ['¿Los PDF de la biblioteca son gratuitos?', 'Sí. Puedes leer cada documento en línea y descargarlo en PDF sin registrarte. Son enunciados y material de consulta organizados por ramo, institución y semana.'],
  ['¿Cómo pido el solucionario de una tarea?', 'Escríbenos por WhatsApp al +56 9 8492 6335 con tu institución, el ramo, la semana o unidad, el enunciado y la fecha de entrega. Desde cada PDF puedes abrir WhatsApp con el nombre del documento ya escrito.'],
  ['¿Puedo reservar mis tareas semanales?', 'Sí. Trabajamos con reservas anticipadas: agenda desde el inicio del ramo y coordinamos contigo cada entrega semanal.'],
  ['¿Con qué instituciones trabajan?', 'IACC es nuestra especialidad. También acompañamos a estudiantes de UNAB, IPLACEX, INACAP, UDLA, ICCE, UCSC y otras instituciones de Chile.'],
  ['¿Atienden a estudiantes fuera de Chile?', 'Sí. Además de Chile atendemos a estudiantes de Perú, México, España, Ecuador, Uruguay y Argentina. Pulsa la bandera de tu país para escribirnos.'],
  ['¿Los trabajos son originales?', 'Sí. Cada trabajo es 0% IA: lo hace un especialista desde cero, 100% original y personalizado según tu pauta, y lo revisamos con Turnitin antes de entregarlo.'],
];
// Garantías: se muestran en las fichas de PDF, la portada, los listados y la página de tesis.
export const guarantees = [
  { icon: 'noai', title: '0% IA', text: 'Cada trabajo lo hace un especialista, sin inteligencia artificial.' },
  { icon: 'original', title: '100% original y personalizado', text: 'Hecho desde cero según tu pauta, tu ramo y tu profesor.' },
  { icon: 'doccheck', title: 'Revisado con Turnitin', text: 'Control de similitud antes de entregarte el trabajo.' },
];
// Página /tesis/: tesis, seminario y proyecto de título.
export const thesis = {
  types: [
    { icon: 'cap', name: 'Tesis', text: 'De pregrado y licenciatura, desde la propuesta hasta la defensa.' },
    { icon: 'briefcase', name: 'Proyecto de título', text: 'Para carreras técnicas y profesionales: IACC, INACAP, IPLACEX y más.' },
    { icon: 'book', name: 'Seminario de título', text: 'Investigación individual o grupal, con avances por capítulo.' },
    { icon: 'doccheck', name: 'Referencias y normas APA', text: 'Citas y referencias bibliográficas en APA 7 o la norma que pida tu institución.' },
  ],
  includes: [
    'Elección y delimitación del tema',
    'Anteproyecto o propuesta',
    'Marco teórico con fuentes actualizadas',
    'Metodología y diseño de la investigación',
    'Análisis de datos y resultados',
    'Conclusiones y recomendaciones',
    'Citas y referencias en normas APA 7',
    'Presentación y preparación de la defensa',
    'Correcciones según tu profesor guía',
  ],
  steps: [
    ['Cuéntanos tu tema y tu pauta', 'Por WhatsApp: carrera, institución, tipo de trabajo, lo que llevas avanzado y tus fechas.'],
    ['Plan de trabajo por capítulos', 'Te proponemos etapas y plazos de entrega según tu calendario.'],
    ['Avances y correcciones', 'Recibes cada capítulo y lo ajustamos con las observaciones de tu profesor guía.'],
    ['Revisión final y defensa', 'Normas APA, control con Turnitin y apoyo para preparar tu presentación.'],
  ],
  faqs: [
    ['¿Trabajan con tesis de cualquier carrera?', 'Trabajamos con carreras técnicas y profesionales de IACC, UNAB, INACAP, IPLACEX, UDLA y otras instituciones. Escríbenos tu carrera y tema y te confirmamos el apoyo.'],
    ['¿Puedo pedir solo una parte?', 'Sí. Puedes pedir el trabajo completo o solo lo que te falta: marco teórico, metodología, análisis de datos, referencias en normas APA o la presentación de la defensa.'],
    ['¿Cómo aseguran que sea original?', 'Cada trabajo es 0% IA: lo hace un especialista desde cero, 100% original y personalizado según tu pauta. Antes de entregarlo lo revisamos con Turnitin.'],
    ['¿Qué normas de referencias usan?', 'APA 7 por defecto, o la norma que exija tu institución. Las citas y la lista de referencias quedan revisadas.'],
    ['¿Cuánto demora?', 'Depende del tipo de trabajo y de tu fecha de entrega. Acordamos un plan por capítulos para que llegues a tiempo a cada revisión.'],
  ],
};
// Clases virtuales: página /clases/ (también se enlaza desde Servicios, las universidades y el pie de página).
export const classes = {
  types: [
    { icon: 'screen', name: 'Clases de reforzamiento', text: 'Repasamos los contenidos de tu ramo, a tu ritmo, hasta que los entiendas.' },
    { icon: 'clipboard', name: 'Preparación de exámenes', text: 'Controles, evaluaciones sumativas y exámenes: practicamos con ejercicios como los de tu pauta.' },
    { icon: 'pen', name: 'Apoyo con tus tareas', text: 'Te explicamos paso a paso cómo resolver tus tareas semanales y trabajos.' },
    { icon: 'cap', name: 'Tesis y proyecto de título', text: 'Sesiones para avanzar en tu tesis, seminario o proyecto de título y preparar la defensa.' },
  ],
  steps: [
    ['Cuéntanos qué necesitas', 'Por WhatsApp: institución, ramo, tema y para cuándo lo necesitas.'],
    ['Coordinamos el horario', 'Agendamos contigo el día, la hora y la modalidad de la clase.'],
    ['Clase personalizada en línea', 'Trabajamos sobre tu ramo y tus dudas, con ejemplos y ejercicios de tu pauta.'],
    ['Seguimos contigo', 'Coordinamos las próximas clases según tus evaluaciones y fechas de entrega.'],
  ],
  faqs: [
    ['¿Las clases son en línea?', 'Sí, son 100% virtuales. Coordinamos contigo por WhatsApp el horario y la modalidad, estés en Chile o en otro país de Latinoamérica.'],
    ['¿Para qué instituciones son?', 'Para estudiantes de IACC, UNAB, INACAP, IPLACEX, UDLA, ICCE, UCSC y otras universidades e institutos de Chile.'],
    ['¿Cómo agendo una clase?', 'Escríbenos por WhatsApp al +56 9 8492 6335 con tu ramo, tu institución y el tema. Te proponemos horarios y confirmamos la clase.'],
  ],
};
export const institutions = [
  { id: 'iacc', name: 'IACC', full: 'Instituto Profesional IACC', featured: true },
  { id: 'unab', name: 'UNAB', full: 'Universidad Andrés Bello' },
  { id: 'iplacex', name: 'IPLACEX', full: 'Instituto Profesional IPLACEX' },
  { id: 'inacap', name: 'INACAP', full: 'INACAP' },
  { id: 'udla', name: 'UDLA', full: 'Universidad de Las Américas' },
  { id: 'icce', name: 'ICCE', full: 'ICCE' },
  { id: 'ucsc', name: 'UCSC', full: 'Universidad Católica de la Santísima Concepción' },
  { id: 'duoc', name: 'Duoc UC', full: 'Duoc UC' },
  { id: 'uantof', name: 'UANTOF', full: 'Universidad de Antofagasta' },
];
export const areas = [
  { id: 'mineria', name: 'Minería y geotecnia', icon: 'mountain', description: 'Procesos mineros, geología y operaciones.' },
  { id: 'industria', name: 'Industria y calidad', icon: 'settings', description: 'Mantenimiento, automatización y procesos.' },
  { id: 'datos', name: 'Tecnología y datos', icon: 'chart', description: 'Programación, estadística y análisis de datos.' },
  { id: 'negocios', name: 'Administración y finanzas', icon: 'briefcase', description: 'Gestión, economía y contabilidad.' },
  { id: 'ciencias', name: 'Matemáticas y ciencias', icon: 'function', description: 'Cálculo, física y métodos cuantitativos.' },
  { id: 'construccion', name: 'Construcción y planos', icon: 'ruler', description: 'Dibujo técnico, estructuras y presupuestos.' },
  { id: 'formacion', name: 'Formación y seguridad', icon: 'book', description: 'Aprendizaje, seguridad y legislación.' },
];
export const courseGroups = {
  mineria: ['Perforación y Tronadura', 'Geotecnia', 'Carguío y Transporte', 'Equipos y Maquinarias en Minería', 'Gestión de Cierre de Minas', 'Sistemas de Gestión de Calidad en Minería', 'Geología Estructural y Económica', 'Procesos Metalúrgicos', 'Sistemas de Información Minero', 'Análisis e Interpretación de Datos en Minería', 'Higiene y Seguridad Ocupacional en la Minería', 'Operaciones Unitarias y Servicios Mina'],
  industria: ['Metrología', 'Seminario de Título', 'Proyecto de Título para Ingeniería Industrial', 'Mantenimiento Industrial', 'Automatización y Robótica Industrial', 'Tratamiento y Gestión de Residuos', 'Control de la Calidad', 'Gestión de Mantenimiento Automotriz', 'Electrónica II', 'Calidad Total y Mejoramiento Continuo', 'Microcontroladores', 'Introducción a los Procesos Industriales', 'Taller de Control de Procesos', 'Simulación de Sistemas Industriales'],
  datos: ['Control Estadístico de Procesos y Big Data', 'Ciberseguridad', 'Análisis de Datos', 'Big Data', 'Introducción a la Programación', 'Herramientas Tecnológicas', 'Modelos Predictivos', 'Analítica de la UNAB', 'Estadística Aplicada', 'Modelos Estocásticos', 'Técnicas de Analítica Predictiva'],
  negocios: ['Contabilidad de Costos', 'Software de Administración ERP', 'Administración de Procesos y Contratos', 'Economía Circular', 'Formulación de Proyectos', 'Administración Financiera', 'Economía', 'Innovación y Emprendimiento', 'Finanzas Estratégicas', 'Logística de Distribución y Transporte', 'Macroeconomía', 'Gestión Estratégica y Control de Gestión', 'Administración de Operaciones', 'Econometría', 'Comportamiento Organizacional y Liderazgo', 'Finanzas para la Toma de Decisiones', 'Control de Gestión'],
  ciencias: ['Métodos Cuantitativos', 'Cálculo', 'Herramientas de Álgebra y Cálculo', 'Física de Procesos', 'Física II', 'Termodinámica', 'Estadística y Probabilidades', 'Resistencia de Materiales', 'Cálculo de Varias Variables', 'Investigación de Operaciones'],
  construccion: ['Interpretación de Planos', 'Procesos Extractivos Químicos de Construcción', 'Cálculo Estructural', 'Cubicación y Presupuestos ICCE'],
  formacion: ['Introducción a la Seguridad Privada', 'Salud Ocupacional y Epidemiología', 'Psicoprevención y Psicología de la Emergencia', 'Emprendimiento e Intraemprendimiento', 'Habilidades para el Aprendizaje', 'Legislación Laboral y Comercial'],
};
export const slugify = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const courses = Object.entries(courseGroups).flatMap(([area, names]) => names.map(name => ({ id: slugify(name), name, area })));
