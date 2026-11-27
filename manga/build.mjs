// Genera ../assets/manga.svg: la página de manga del README.
// Uso: cd manga && npm install && npm run build
// Los textos están en el objeto C, acá abajo. Cambiás, corrés el build y commiteás el SVG.
// Todo el texto se convierte a trazos, así GitHub lo muestra igual en cualquier máquina.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadFamily, textPath, glyphAt } from './lib/type.mjs';

// ───────────────────────── Contenido editable ─────────────────────────
const C = {
  titulo: 'BABYKURAMADEV',
  capituloJp: '第108話',
  capitulo: 'Capítulo 108: Un side project más',
  lugar: 'Buenos Aires. 3:07 AM.',
  globoDev: ['UN SIDE PROJECT MÁS', 'Y ME VOY A DORMIR.'],
  narrador: ['Lleva más de 100 repos', 'diciendo lo mismo.'],
  ajedrezCaption: 'Mientras tanto, en la otra pestaña…',
  ajedrezGrito: ['¡¿OTRA VEZ', 'LA DAMA?!'],
  gatoGrito: '¡¡NO, NO, NO!!',
  terminal: '$ git push --force',
  fichaTitulo: 'FICHA DEL PERSONAJE',
  fichaJp: 'キャラクター紹介',
  ficha: [
    ['Clase', ['Senior Software Developer']],
    ['Armas', ['PHP, Laravel, TypeScript,', 'React, Node']],
    ['Misión', ['Road to AI & GTM Engineer']],
    ['Debilidad', ['colgarse la dama']],
    ['Base', ['Buenos Aires, Argentina']],
  ],
  // Orden: arriba y después en sentido horario. 1 = borde del gráfico.
  stats: [['Anime', 1.28], ['Backend', 0.95], ['Frontend', 0.7], ['Ajedrez', 0.2], ['IA', 0.6]],
  frase: '«Buildeo cosas.»',
  fin: 'Continuará…',
};

// ───────────────────────── Paleta y tipografías ─────────────────────────
const INK = '#000', PAPER = '#fff', SPOT = '#ff6a1a', SPOT_DARK = '#b8420a';
const dela = loadFamily('dela-gothic-one');          // título y onomatopeyas
const hand = loadFamily('shantell-sans', 700);       // globos y cartelas
const handX = loadFamily('shantell-sans', 800);      // énfasis
const mono = loadFamily('jetbrains-mono', 700);      // terminal
const sym = loadFamily('noto-sans-symbols-2');       // piezas de ajedrez

// ───────────────────────── Utilidades ─────────────────────────
const f = (v) => Math.round(v * 10) / 10;
const pts = (a) => a.map(([x, y]) => `${f(x)},${f(y)}`).join(' ');
const lerp = (a, b, t) => a + (b - a) * t;
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const T = (str, fam, o = {}) => `<path d="${textPath(str, fam, o).d}" fill="${o.fill ?? INK}"/>`;
const W = (str, fam, size) => textPath(str, fam, { size }).width;
// Trazo con borde: primero el contorno grueso, encima el relleno.
const outlined = (d, { fill = INK, stroke = PAPER, sw = 6, extra = '' } = {}) =>
  `<path d="${d}" fill="${stroke}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"${extra}/><path d="${d}" fill="${fill}"${extra}/>`;

// Trama de puntos en degradé: cada fila es una línea punteada con puntas redondas,
// y el grosor de la línea es el diámetro del punto. Pocas líneas, miles de puntos.
function dotsRows({ x0, x1, y0, y1, pitch = 7, r0 = 0, r1 = 3, ease = 1, color = PAPER }) {
  let s = '';
  const n = Math.floor((y1 - y0) / (pitch / 2));
  for (let i = 0; i <= n; i++) {
    const r = lerp(r0, r1, Math.pow(i / n, ease));
    if (r < 0.12) continue;
    const y = y0 + (i * pitch) / 2;
    s += `<path d="M${f(x0 + (i % 2 ? pitch / 2 : 0))} ${f(y)}H${x1}" stroke-width="${f(r * 2)}"/>`;
  }
  return `<g fill="none" stroke="${color}" stroke-linecap="round" stroke-dasharray="0.01 ${f(pitch - 0.01)}">${s}</g>`;
}
// Igual, pero en anillos concéntricos: sirve para resplandores.
function dotsRings({ cx, cy, R0, R1, step = 5.5, pitch = 6.5, r0, r1, ease = 1, color = INK }) {
  let s = '';
  const n = Math.floor((R1 - R0) / step);
  for (let i = 0; i <= n; i++) {
    const r = lerp(r0, r1, Math.pow(i / n, ease));
    if (r < 0.12) continue;
    const R = R0 + i * step;
    const count = Math.round((2 * Math.PI * R) / pitch);
    const p = (2 * Math.PI * R) / count;
    const rot = i % 2 ? (180 / count) : 0;
    s += `<circle cx="${cx}" cy="${cy}" r="${f(R)}" stroke-width="${f(r * 2)}" stroke-dasharray="0.01 ${(p - 0.01).toFixed(3)}"${rot ? ` transform="rotate(${rot.toFixed(2)} ${cx} ${cy})"` : ''}/>`;
  }
  return `<g fill="none" stroke="${color}" stroke-linecap="round">${s}</g>`;
}
// Líneas de foco (集中線): cuñas finas que apuntan al centro.
function focusLines({ cx, cy, n, inner, outer, width, seed }) {
  const r = rng(seed); let d = '';
  for (let i = 0; i < n; i++) {
    const a = ((i + r() * 0.8) / n) * Math.PI * 2;
    const ri = lerp(inner[0], inner[1], r()), w = lerp(width[0], width[1], r()) / outer;
    d += `M${f(cx + Math.cos(a) * ri)} ${f(cy + Math.sin(a) * ri)}L${f(cx + Math.cos(a - w) * outer)} ${f(cy + Math.sin(a - w) * outer)}L${f(cx + Math.cos(a + w) * outer)} ${f(cy + Math.sin(a + w) * outer)}Z`;
  }
  return `<path d="${d}" fill="${INK}"/>`;
}
// Globo de diálogo con colita.
function bubble({ cx, cy, rx, ry, tip, spread = 0.16 }) {
  const a = Math.atan2((tip[1] - cy) / ry, (tip[0] - cx) / rx);
  const on = (ang, k = 1) => [cx + Math.cos(ang) * rx * k, cy + Math.sin(ang) * ry * k];
  const tail = pts([on(a - spread), tip, on(a + spread)]);
  const cover = pts([on(a - spread * 0.8, 0.8), on(a - spread * 0.8, 1.05), on(a + spread * 0.8, 1.05), on(a + spread * 0.8, 0.8)]);
  return `<polygon points="${tail}" fill="${PAPER}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`
    + `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${PAPER}" stroke="${INK}" stroke-width="3"/>`
    + `<polygon points="${cover}" fill="${PAPER}"/>`;
}
// Globo de grito: estrella irregular.
function shout({ cx, cy, rx, ry, n = 16, depth = 0.24, seed = 1 }) {
  const r = rng(seed); const p = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    const k = i % 2 ? 1 - depth * (0.7 + r() * 0.5) : 1 + r() * 0.16;
    p.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return `<polygon points="${pts(p)}" fill="${PAPER}" stroke="${INK}" stroke-width="3" stroke-linejoin="miter"/>`;
}
const centered = (lines, fam, { size, cx, cy, leading = 1.28, fill = INK }) => {
  const h = (lines.length - 1) * size * leading;
  return lines.map((l, i) => T(l, fam, { size, x: cx, y: cy - h / 2 + i * size * leading + size * 0.36, anchor: 'middle', fill })).join('');
};

// ───────────────────────── Viñeta 1: la ciudad ─────────────────────────
function panel1() {
  const x0 = 14, y0 = 14, x1 = 886, y1 = 300;
  let s = `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="${INK}"/>`;
  const r = rng(11);
  for (let i = 0; i < 70; i++) {
    const x = x0 + 4 + r() * (x1 - x0 - 8), y = 100 + r() * 62, rad = 0.5 + r() * 1.1;
    if (x < 480 && y < 140) continue;                 // no pisar la línea de capítulo
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad)}" fill="${PAPER}"/>`;
  }
  // Resplandor de la ciudad: trama que se abre hacia el horizonte.
  s += dotsRows({ x0, x1, y0: 128, y1: 300, pitch: 7, r0: 0, r1: 3.2, ease: 1.12 });

  // Luna, con una medialuna de trama y un par de cráteres.
  const mx = 662, my = 166, mr = 76;
  s += `<circle cx="${mx}" cy="${my}" r="${mr}" fill="${PAPER}"/>`;
  s += `<g clip-path="url(#moon)">${dotsRows({ x0: mx - mr, x1: mx + mr, y0: my - mr, y1: my + mr, pitch: 5, r0: 1.25, r1: 1.25, color: INK })}`
    + `<circle cx="${mx + 13}" cy="${my - 11}" r="${mr - 5}" fill="${PAPER}"/>`
    + `<circle cx="624" cy="142" r="13" fill="url(#tone)"/><circle cx="708" cy="150" r="8" fill="url(#tone)"/><circle cx="700" cy="204" r="10" fill="url(#tone)"/></g>`;
  s += `<circle cx="${mx}" cy="${my}" r="${mr}" fill="none" stroke="${INK}" stroke-width="2.5"/>`;

  // Siluetas. [x, ancho, alto] sobre la línea de base.
  const base = y1;
  const boxes = [
    [14, 40, 58], [150, 46, 80], [196, 150, 46], [346, 38, 92], [384, 84, 70], [396, 60, 100], [408, 36, 126], [419, 14, 142],
    [468, 50, 64], [518, 38, 100], [556, 54, 48], [610, 40, 34], [671, 53, 30], [724, 46, 78], [770, 58, 108], [828, 58, 60],
  ];
  let sil = boxes.map(([x, w, h]) => `M${x} ${base}V${base - h}h${w}V${base}Z`).join('');
  sil += 'M54 300V168h96V300Z';                                             // el edificio del protagonista
  sil += 'M244 256V238h54V256ZM248 238a23 33 0 0 1 46 0ZM267 208h8v-13h-8Z'; // cúpula
  sil += 'M162 220h18v-12h-18ZM736 222h20v-13h-20ZM528 200h16v-10h-16Z';     // tanques de agua
  sil += `M649 ${base}L654 132L660 114L666 132L671 ${base}Z`;               // Obelisco
  s += `<path d="${sil}" fill="${INK}"/>`;
  s += `<path d="M271 196V172M364 208V184M426 158V138M799 192V164M799 174h9M66 168V150M66 156h8" stroke="${INK}" stroke-width="2.2" fill="none"/>`;
  s += `<rect x="658.2" y="140" width="3.6" height="5" fill="${PAPER}"/>`;

  // Ventanas encendidas, salpicadas.
  let win = '';
  for (const [x, w, h] of boxes) {
    for (let wx = x + 6; wx < x + w - 7; wx += 9) for (let wy = base - h + 9; wy < base - 8; wy += 11) if (r() < 0.11) win += `M${wx} ${wy}h3.4v4.6h-3.4Z`;
  }
  s += `<path d="${win}" fill="${PAPER}"/>`;
  // Ventanas del edificio del protagonista: una sola con luz naranja.
  let own = '';
  const lit = new Set(['0,1', '3,2', '1,3', '3,4', '0,4']);
  for (let c = 0; c < 4; c++) for (let rw = 0; rw < 5; rw++) if (lit.has(`${c},${rw}`)) own += `M${66 + c * 21} ${182 + rw * 23}h11v14h-11Z`;
  s += `<path d="${own}" fill="${PAPER}"/>`;
  s += `<rect class="win" x="108" y="205" width="11" height="14" fill="${SPOT}"/>`;

  // カタカタ: el tecleo saliendo por la ventana.
  const kata = [['カ', 146, 198, 20, -10], ['タ', 173, 180, 24, 7], ['カ', 204, 164, 28, -6], ['タ', 240, 153, 32, 9]];
  kata.forEach(([ch, cx, cy, size, rot], i) => {
    s += `<g class="k${i + 1}">${outlined(glyphAt(ch, dela, { size, cx, cy }).d, { fill: PAPER, stroke: INK, sw: 5, extra: ` transform="rotate(${rot} ${cx} ${cy})"` })}</g>`;
  });

  // Título, a todo el ancho.
  const size = (44 * 838) / W(C.titulo, dela, 44);
  const t = textPath(C.titulo, dela, { size, x: 450, y: 88, anchor: 'middle' }).d;
  s += `<path d="${t}" fill="${SPOT}" transform="translate(5 6)"/>`;
  s += `<path d="${t}" fill="${INK}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="${t}" fill="${PAPER}"/>`;

  // Línea de capítulo.
  const jw = W(C.capituloJp, dela, 16);
  s += `<rect x="31" y="106" width="${f(jw + 18)}" height="27" fill="${SPOT}"/>`;
  s += T(C.capituloJp, dela, { size: 16, x: 40, y: 125.5 });
  s += T(C.capitulo, hand, { size: 16.5, x: 31 + jw + 30, y: 125.5, fill: PAPER });

  // Cartela de lugar y hora.
  const lw = W(C.lugar, hand, 14.5);
  s += `<rect x="${f(872 - lw - 22)}" y="258" width="${f(lw + 22)}" height="30" fill="${PAPER}" stroke="${INK}" stroke-width="2.5"/>`;
  s += T(C.lugar, hand, { size: 14.5, x: 872 - lw - 11, y: 278.5 });
  return s;
}

// ───────────────────────── Viñeta 2: el escritorio ─────────────────────────
function panel2() {
  let s = `<rect x="14" y="312" width="530" height="290" fill="${PAPER}"/>`;
  s += `<g clip-path="url(#wall)">${dotsRings({ cx: 395, cy: 402, R0: 118, R1: 560, r0: 0, r1: 2.35, ease: 0.85 })}</g>`;
  s += `<path d="M14 530H506" stroke="${INK}" stroke-width="5"/>`;

  // Monitor con código.
  s += `<path d="M384 476h22l4 44h-30Z" fill="${INK}"/><rect x="350" y="517" width="90" height="13" rx="6" fill="${INK}"/>`;
  s += `<rect x="292" y="334" width="206" height="142" rx="9" fill="${INK}"/><rect x="300" y="342" width="190" height="120" rx="3" fill="${PAPER}"/>`;
  const r = rng(5); let code = '', codeSpot = '', cursor = '';
  const indents = [0, 12, 24, 24, 12, 24, 36, 12, 0];
  indents.forEach((ind, i) => {
    const y = 357 + i * 12.2; let x = 312 + ind; const segs = i === 8 ? 1 : 1 + Math.floor(r() * 3);
    for (let k = 0; k < segs; k++) {
      const len = 12 + r() * 34; if (x + len > 474) break;
      const seg = `M${f(x)} ${f(y)}h${f(len)}`;
      if (r() < 0.22) codeSpot += seg; else code += seg;
      x += len + 9;
    }
    if (i === 8) cursor = `<rect class="cursor" x="${f(x - 2)}" y="${f(y - 5.5)}" width="6.5" height="11" fill="${SPOT}"/>`;
  });
  s += `<path d="${code}" stroke="${INK}" stroke-width="4.6" stroke-linecap="round" fill="none"/><path d="${codeSpot}" stroke="${SPOT}" stroke-width="4.6" stroke-linecap="round" fill="none"/>${cursor}`;

  // Mate y bombilla.
  s += `<path d="M338 500L357 469" stroke="${PAPER}" stroke-width="7" stroke-linecap="round"/><path d="M338 500L357 469" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/><path d="M357 469l6-3" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/>`;
  s += `<path d="M319 503c-5 8-5 20 4 25h22c9-5 9-17 4-25Z" fill="${INK}" stroke="${PAPER}" stroke-width="2"/><ellipse cx="334" cy="503" rx="15.5" ry="4.2" fill="${PAPER}" stroke="${INK}" stroke-width="2.4"/><path d="M324 513c-2 4-1 8 1 10" stroke="${PAPER}" stroke-width="2" stroke-linecap="round" fill="none"/>`;

  // El protagonista, de espaldas. Primero una copia blanca corrida: es la luz del monitor en el borde.
  const body = 'M26 602C30 570 70 560 112 556L190 556C234 560 264 574 274 602Z';
  const hair = 'M98 522L90 492L80 474L102 478L100 450L122 464L132 438L150 460L166 434L178 460L200 444L198 472L218 470L206 496L202 522Z';
  const fig = `<path d="${body}"/><ellipse cx="150" cy="566" rx="62" ry="19"/><ellipse cx="150" cy="524" rx="48" ry="54"/><path d="${hair}"/><rect x="84" y="502" width="24" height="50" rx="10"/><rect x="192" y="502" width="24" height="50" rx="10"/>`;
  s += `<g fill="${PAPER}" stroke="${PAPER}" stroke-width="3" stroke-linejoin="round" transform="translate(4 -3)">${fig}</g><g fill="${INK}">${fig}</g>`;
  s += `<path d="M209 513v27" stroke="${PAPER}" stroke-width="2.6" stroke-linecap="round"/>`;

  // Globo y cartela del narrador.
  s += bubble({ cx: 148, cy: 372, rx: 124, ry: 45, tip: [166, 434], spread: 0.15 });
  s += centered(C.globoDev, hand, { size: 16.5, cx: 148, cy: 372 });
  s += `<rect x="296" y="545" width="190" height="43" fill="${INK}"/>`;
  s += T(C.narrador[0], hand, { size: 13, x: 307, y: 563, fill: PAPER }) + T(C.narrador[1], hand, { size: 13, x: 307, y: 579.5, fill: PAPER });
  return s;
}

// ───────────────────────── Viñeta 3: el ajedrez ─────────────────────────
function panel3() {
  let s = `<rect x="500" y="312" width="390" height="290" fill="${PAPER}"/>`;
  s += focusLines({ cx: 702, cy: 462, n: 84, inner: [128, 182], outer: 420, width: [2, 7.5], seed: 3 });

  // Tablero inclinado.
  const bx = 610, by = 374, q = 46;
  const at = (c, rw) => [bx + c * q + q / 2, by + rw * q + q / 2];
  let b = `<rect x="${bx - 4}" y="${by - 4}" width="${q * 4 + 8}" height="${q * 4 + 20}" fill="${INK}"/><rect x="${bx}" y="${by}" width="${q * 4}" height="${q * 4}" fill="${PAPER}"/>`;
  let dark = '';
  for (let c = 0; c < 4; c++) for (let rw = 0; rw < 4; rw++) if ((c + rw) % 2) dark += `M${bx + c * q} ${by + rw * q}h${q}v${q}h-${q}Z`;
  b += `<path d="${dark}" fill="${INK}"/>`;
  const piece = (ch, c, rw, white) => {
    const [cx, cy] = at(c, rw);
    if (!white) return `<path d="${glyphAt(ch, sym, { size: 40, cx, cy }).d}" fill="${INK}" stroke="${PAPER}" stroke-width="1.2"/>`;
    const solid = { '♕': '♛', '♔': '♚' }[ch];
    return `<path d="${glyphAt(solid, sym, { size: 40, cx, cy }).d}" fill="${PAPER}" stroke="${PAPER}" stroke-width="2.4" stroke-linejoin="round"/><path d="${glyphAt(ch, sym, { size: 40, cx, cy }).d}" fill="${INK}"/>`;
  };
  const [qx, qy] = at(2, 1), [nx, ny] = at(0, 2);
  b += `<rect x="${qx - q / 2 + 3}" y="${qy - q / 2 + 3}" width="${q - 6}" height="${q - 6}" fill="none" stroke="${SPOT}" stroke-width="5"/>`;
  b += piece('♟', 0, 0, false) + piece('♞', 0, 2, false) + piece('♔', 1, 3, true) + piece('♕', 2, 1, true);
  // Flecha de la captura.
  const ang = Math.atan2(qy - ny, qx - nx), ux = Math.cos(ang), uy = Math.sin(ang);
  const a0 = [nx + ux * 22, ny + uy * 22], a1 = [qx - ux * 30, qy - uy * 30], tipA = [qx - ux * 16, qy - uy * 16];
  const head = pts([[a1[0] - uy * 9, a1[1] + ux * 9], tipA, [a1[0] + uy * 9, a1[1] - ux * 9]]);
  b += `<path d="M${f(a0[0])} ${f(a0[1])}L${f(a1[0])} ${f(a1[1])}" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><polygon points="${head}" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
  b += `<path d="M${f(a0[0])} ${f(a0[1])}L${f(a1[0])} ${f(a1[1])}" stroke="${SPOT}" stroke-width="5.5" stroke-linecap="round"/><polygon points="${head}" fill="${SPOT}"/>`;
  s += `<g transform="rotate(-11 702 466)">${b}</g>`;

  // ガーン: el golpe de darse cuenta. La ー va girada porque el texto es vertical.
  const gan = [['ガ', 574, 404, 0], ['ー', 566, 455, 90], ['ン', 558, 506, 0]];
  for (const [ch, cx, cy, rot] of gan) s += outlined(glyphAt(ch, dela, { size: 46, cx, cy }).d, { sw: 7, extra: ` transform="rotate(${rot - 7} ${cx} ${cy})"` });

  // El doble signo de pregunta de la jugada mala.
  const qq = textPath('??', dela, { size: 78, x: 812, y: 428, anchor: 'middle' }).d;
  s += `<g class="qq"><g transform="rotate(9 812 400)"><path d="${qq}" fill="${PAPER}" stroke="${PAPER}" stroke-width="17" stroke-linejoin="round"/><path d="${qq}" fill="${INK}" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/><path d="${qq}" fill="${SPOT}"/></g></g>`;

  const cw = W(C.ajedrezCaption, hand, 13.5);
  s += `<rect x="562" y="323" width="${f(cw + 20)}" height="28" fill="${PAPER}" stroke="${INK}" stroke-width="2.5"/>` + T(C.ajedrezCaption, hand, { size: 13.5, x: 572, y: 341.5 });
  s += shout({ cx: 806, cy: 554, rx: 72, ry: 33, n: 15, depth: 0.22, seed: 9 });
  s += centered(C.ajedrezGrito, handX, { size: 14.5, cx: 806, cy: 554, leading: 1.2 });
  return s;
}

// ───────────────────────── Viñeta 4: el gato ─────────────────────────
function panel4() {
  let s = `<rect x="14" y="608" width="386" height="278" fill="${INK}"/>`;
  s += dotsRings({ cx: 240, cy: 748, R0: 66, R1: 250, r0: 2.75, r1: 0, ease: 0.9, color: PAPER });

  const tail = 'M305 884C360 884 386 842 366 802C358 784 366 772 379 770';
  const cat = '<ellipse cx="240" cy="748" rx="60" ry="48"/><path d="M186 730L181 668L224 704Z"/><path d="M294 730L299 668L256 704Z"/><path d="M198 786C170 820 160 860 162 900L318 900C320 860 310 820 282 786Z"/>';
  const arm = '<polygon points="219.2,834.3 204.8,805.7 144.6,840.3 155.4,861.7"/><circle cx="212" cy="820" r="16"/><circle cx="150" cy="851" r="12"/>';
  // Contorno blanco por debajo para que la silueta no se pierda contra el fondo.
  s += `<g class="tail"><path d="${tail}" stroke="${PAPER}" stroke-width="22" stroke-linecap="round" fill="none"/><path d="${tail}" stroke="${INK}" stroke-width="17" stroke-linecap="round" fill="none"/></g>`;
  s += `<g fill="${PAPER}" stroke="${PAPER}" stroke-width="5" stroke-linejoin="round">${cat}</g><g fill="${INK}">${cat}</g>`;
  // Cara.
  s += `<path d="M201 748Q216 733 231 743Q217 757 201 748Z" fill="${PAPER}"/><path d="M279 748Q264 733 249 743Q263 757 279 748Z" fill="${PAPER}"/>`;
  s += `<ellipse cx="217" cy="745" rx="3.4" ry="7.6" fill="${INK}"/><ellipse cx="263" cy="745" rx="3.4" ry="7.6" fill="${INK}"/>`;
  s += `<path d="M236 765h8l-4 5Z" fill="${PAPER}"/><path d="M240 770q-5 7-11 3M240 770q5 7 11 3M214 767l-22-4M214 772l-21 4M266 767l22-4M266 772l21 4M194 690l8 16M286 690l-8 16" stroke="${PAPER}" stroke-width="1.6" stroke-linecap="round" fill="none"/>`;

  // Tecla ENTER y la pata que la aprieta.
  s += `<rect x="52" y="858" width="124" height="34" rx="8" fill="${SPOT_DARK}" stroke="${INK}" stroke-width="3"/>`;
  s += `<g class="press"><rect x="56" y="843" width="116" height="31" rx="8" fill="${SPOT}" stroke="${INK}" stroke-width="3"/>${T('ENTER', dela, { size: 11.5, x: 67, y: 863.5 })}`
    + `<g fill="${PAPER}" stroke="${PAPER}" stroke-width="5" stroke-linejoin="round">${arm}</g><g fill="${INK}">${arm}</g><path d="M142 846l-3 8M150 849l-3 8" stroke="${PAPER}" stroke-width="1.8" stroke-linecap="round"/></g>`;
  s += `<path d="M48 834l-12-9M70 829l-6-14M98 828l1-14" stroke="${PAPER}" stroke-width="3" stroke-linecap="round"/>`;

  // ポチッ: el click.
  const pochi = [['ポ', 52, 786, 34, -12], ['チ', 90, 774, 38, -8], ['ッ', 124, 772, 27, -4]];
  s += '<g class="pochi">' + pochi.map(([ch, cx, cy, size, rot]) => outlined(glyphAt(ch, dela, { size, cx, cy }).d, { fill: PAPER, stroke: INK, sw: 6, extra: ` transform="rotate(${rot} ${cx} ${cy})"` })).join('') + '</g>';

  // Grito desde fuera de la viñeta y la terminal.
  s += shout({ cx: 98, cy: 658, rx: 92, ry: 40, n: 17, depth: 0.2, seed: 21 });
  s += centered([C.gatoGrito], handX, { size: 16, cx: 102, cy: 659 });
  const tw = W(C.terminal, mono, 11.5);
  s += `<rect x="${f(388 - tw - 20)}" y="620" width="${f(tw + 20)}" height="26" fill="${PAPER}" stroke="${INK}" stroke-width="2"/>` + T(C.terminal, mono, { size: 11.5, x: 388 - tw - 10, y: 637 });
  return s;
}

// ───────────────────────── Viñeta 5: la ficha ─────────────────────────
function panel5() {
  let s = `<rect x="412" y="608" width="474" height="278" fill="${PAPER}"/><rect x="412" y="608" width="474" height="42" fill="${INK}"/>`;
  s += T(C.fichaTitulo, dela, { size: 17.5, x: 428, y: 635.5, fill: PAPER });
  s += T(C.fichaJp, dela, { size: 11.5, x: 872, y: 634, anchor: 'end', fill: SPOT });

  // Gráfico de habilidades.
  const cx = 504, cy = 780, R = 50, n = C.stats.length;
  const P = (i, k) => [cx + Math.cos(-Math.PI / 2 + (i * 2 * Math.PI) / n) * R * k, cy + Math.sin(-Math.PI / 2 + (i * 2 * Math.PI) / n) * R * k];
  const ring = (k) => pts(C.stats.map((_, i) => P(i, k)));
  s += `<polygon points="${ring(1)}" fill="url(#tone)" stroke="${INK}" stroke-width="2"/>`;
  s += [0.33, 0.66].map((k) => `<polygon points="${ring(k)}" fill="none" stroke="${INK}" stroke-width="1"/>`).join('');
  s += C.stats.map((_, i) => { const [x, y] = P(i, 1); return `<path d="M${cx} ${cy}L${f(x)} ${f(y)}" stroke="${INK}" stroke-width="1"/>`; }).join('');
  s += `<polygon points="${pts(C.stats.map(([, v], i) => P(i, v)))}" fill="${SPOT}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`;
  const label = [[0, -22, 'middle'], [7, 2, 'start'], [4, 15, 'start'], [-4, 15, 'end'], [-7, 2, 'end']];
  C.stats.forEach(([name, v], i) => {
    const [x, y] = P(i, Math.max(1, v)); const [dx, dy, anchor] = label[i];
    s += T(name, hand, { size: 11.5, x: x + dx, y: y + dy + 4, anchor });
  });

  // Datos. El cuerpo se achica solo si alguna línea no entra en la columna.
  const colX = 616, colW = 872 - colX;
  const widest = Math.max(...C.ficha.map(([k, lines]) => Math.max(W(`${k}:`, handX, 13.5) + 6 + W(lines[0], hand, 13.5), ...lines.slice(1).map((l) => W(l, hand, 13.5)))));
  const fs = Math.min(13.5, (13.5 * colW) / widest);
  let y = 680;
  for (const [k, lines] of C.ficha) {
    const kw = W(`${k}:`, handX, fs);
    s += T(`${k}:`, handX, { size: fs, x: colX, y });
    lines.forEach((l, i) => { s += T(l, hand, { size: fs, x: i === 0 ? colX + kw + 6 : colX, y: y + i * 18 }); });
    y += (lines.length - 1) * 18 + 9;
    s += `<path d="M${colX} ${y}H872" stroke="${INK}" stroke-width="1"/>`;
    y += 19;
  }
  s += T(C.frase, handX, { size: 21, x: colX, y: 846 });

  // Cierre.
  const fw = W(C.fin, hand, 12.5);
  s += `<rect x="${f(886 - fw - 78)}" y="858" width="${f(fw + 78)}" height="28" fill="${INK}"/>`;
  s += T('つづく', dela, { size: 13, x: 886 - fw - 68, y: 877, fill: SPOT }) + T(C.fin, hand, { size: 12.5, x: 886 - fw - 12, y: 876.5, fill: PAPER });
  return s;
}

// ───────────────────────── Página ─────────────────────────
const panels = [
  { id: 'c1', shape: [[14, 14], [886, 14], [886, 300], [14, 300]], draw: panel1 },
  { id: 'c2', shape: [[14, 312], [536, 312], [496, 596], [14, 596]], draw: panel2 },
  { id: 'c3', shape: [[548, 312], [886, 312], [886, 596], [508, 596]], draw: panel3 },
  { id: 'c4', shape: [[14, 608], [400, 608], [400, 886], [14, 886]], draw: panel4 },
  { id: 'c5', shape: [[412, 608], [886, 608], [886, 886], [412, 886]], draw: panel5 },
];

const css = `
@media (prefers-reduced-motion: no-preference) {
  .k1 { animation: k1 3s steps(1) infinite; } .k2 { animation: k2 3s steps(1) infinite; }
  .k3 { animation: k3 3s steps(1) infinite; } .k4 { animation: k4 3s steps(1) infinite; }
  @keyframes k1 { 0% { opacity: 0; } 10% { opacity: 1; } } @keyframes k2 { 0% { opacity: 0; } 22% { opacity: 1; } }
  @keyframes k3 { 0% { opacity: 0; } 34% { opacity: 1; } } @keyframes k4 { 0% { opacity: 0; } 46% { opacity: 1; } }
  .cursor { animation: blink 1.1s steps(1) infinite; }
  @keyframes blink { 50% { opacity: 0; } }
  .win { animation: flick 5s steps(1) infinite; }
  @keyframes flick { 0%, 100% { opacity: 1; } 47% { opacity: .55; } 49% { opacity: 1; } 51% { opacity: .7; } 53% { opacity: 1; } }
  .tail { transform-origin: 305px 884px; animation: sway 3.4s ease-in-out infinite alternate; }
  @keyframes sway { from { transform: rotate(-4deg); } to { transform: rotate(5deg); } }
  .press { animation: press 5s ease-out infinite; }
  @keyframes press { 0%, 70%, 100% { transform: translateY(-7px); } 74%, 92% { transform: translateY(0); } }
  .pochi { animation: pochi 5s steps(1) infinite; }
  @keyframes pochi { 0% { opacity: 0; } 74% { opacity: 1; } 96% { opacity: 0; } }
  .qq { transform-origin: 812px 400px; animation: thump 5s ease-out infinite; }
  @keyframes thump { 0%, 30%, 42%, 100% { transform: scale(1); } 34% { transform: scale(1.14); } }
}`;

const alt = 'Página de manga de BabyKuramaDev. Capítulo 108: Un side project más. Buenos Aires, 3:07 de la mañana: un dev frente al monitor dice que hace un side project más y se va a dormir; en la otra pestaña se cuelga la dama jugando ajedrez; el gato aprieta Enter y hace git push --force. Ficha del personaje: Senior Software Developer; PHP, Laravel, TypeScript, React y Node; Road to AI & GTM Engineer.';

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 900" role="img" aria-labelledby="t d">
<title id="t">BabyKuramaDev, capítulo 108</title><desc id="d">${alt.replace(/&/g, '&amp;')}</desc>
<style>${css}</style>
<defs>
<pattern id="tone" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.25" cy="1.25" r="0.85"/><circle cx="3.75" cy="3.75" r="0.85"/></pattern>
<clipPath id="moon"><circle cx="662" cy="166" r="76"/></clipPath>
<clipPath id="wall"><polygon points="14,312 536,312 505.3,530 14,530"/></clipPath>
${panels.map((p) => `<clipPath id="${p.id}"><polygon points="${pts(p.shape)}"/></clipPath>`).join('\n')}
</defs>
<rect width="900" height="900" fill="${PAPER}"/>
${panels.map((p) => `<g clip-path="url(#${p.id})">${p.draw()}</g>\n<polygon points="${pts(p.shape)}" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="miter"/>`).join('\n')}
</svg>
`;

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'manga.svg'), svg);
console.log(`assets/manga.svg  ${(svg.length / 1024).toFixed(0)} KB`);
