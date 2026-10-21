// Código de barras Code 39 en SVG (sin librerías). Vale para el localizador TK-YYYY-XXXX.
// Cada carácter: 9 elementos (barra/espacio alternos), 3 anchos; 'n' estrecho, 'w' ancho.
const T = {
  '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn', '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn',
  '7': 'nnnwnnwnw', '8': 'wnnwnnwnn', '9': 'nnwwnnwnn', A: 'wnnnnwnnw', B: 'nnwnnwnnw', C: 'wnwnnwnnn', D: 'nnnnwwnnw',
  E: 'wnnnwwnnn', F: 'nnwnwwnnn', G: 'nnnnnwwnw', H: 'wnnnnwwnn', I: 'nnwnnwwnn', J: 'nnnnwwwnn', K: 'wnnnnnnww',
  L: 'nnwnnnnww', M: 'wnwnnnnwn', N: 'nnnnwnnww', O: 'wnnnwnnwn', P: 'nnwnwnnwn', Q: 'nnnnnnwww', R: 'wnnnnnwwn',
  S: 'nnwnnnwwn', T: 'nnnnwnwwn', U: 'wwnnnnnnw', V: 'nwwnnnnnw', W: 'wwwnnnnnn', X: 'nwnnwnnnw', Y: 'wwnnwnnnn',
  Z: 'nwwnwnnnn', '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', '*': 'nwnnwnwnn'
};

export function code39(texto, alto = 70) {
  const s = '*' + String(texto).toUpperCase().replace(/[^0-9A-Z. -]/g, '') + '*';
  let x = 10, barras = '';
  for (const c of s) {
    [...T[c]].forEach((a, i) => {
      const w = a === 'w' ? 3 : 1;
      if (i % 2 === 0) barras += `<rect x="${x}" y="0" width="${w}" height="${alto}"/>`;
      x += w;
    });
    x += 1; // separador entre caracteres
  }
  return `<svg class="barras" viewBox="0 0 ${x + 9} ${alto}" preserveAspectRatio="none" role="img" aria-label="Código de barras de ${texto}"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">${barras}</g></svg>`;
}

// Autocomprobación: cada patrón tiene 9 elementos y exactamente 3 anchos (regla de Code 39)
for (const [c, p] of Object.entries(T)) console.assert(p.length === 9 && p.split('w').length === 4, 'Code39 mal definido: ' + c);
