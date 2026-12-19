/* LUMEN · generador de QR propio (modo byte, corrección M, versiones 1 a 10). Sin servicios externos. */
var LUMEN_QR = (function () {
  var ECC_M = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
  var BLOQ_M = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  function bit(x, i) { return ((x >>> i) & 1) !== 0; }
  function crudos(v) { var r = (16 * v + 128) * v + 64; if (v >= 2) { var n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; }
  function datosCW(v) { return Math.floor(crudos(v) / 8) - ECC_M[v] * BLOQ_M[v]; }
  function mul(x, y) { var z = 0; for (var i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 255; }
  function divisor(g) { var r = []; for (var i = 0; i < g - 1; i++) r.push(0); r.push(1); var raiz = 1; for (i = 0; i < g; i++) { for (var j = 0; j < r.length; j++) { r[j] = mul(r[j], raiz); if (j + 1 < r.length) r[j] ^= r[j + 1]; } raiz = mul(raiz, 2); } return r; }
  function resto(datos, div) { var r = div.map(function () { return 0; }); datos.forEach(function (b) { var f = b ^ r.shift(); r.push(0); div.forEach(function (c, i) { r[i] ^= mul(c, f); }); }); return r; }
  function utf8(s) { var out = []; s = unescape(encodeURIComponent(s)); for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i)); return out; }

  function crear(texto) {
    var bytes = utf8(texto), v;
    for (v = 1; v <= 10; v++) { var lenBits = v < 10 ? 8 : 16; if (4 + lenBits + bytes.length * 8 <= datosCW(v) * 8) break; }
    if (v > 10) throw new Error('Texto demasiado largo para el QR');
    var bits = [], cap = datosCW(v) * 8;
    function poner(val, n) { for (var i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    poner(4, 4); poner(bytes.length, v < 10 ? 8 : 16); bytes.forEach(function (b) { poner(b, 8); });
    poner(0, Math.min(4, cap - bits.length)); poner(0, (8 - bits.length % 8) % 8);
    for (var pad = 0xEC; bits.length < cap; pad ^= 0xEC ^ 0x11) poner(pad, 8);
    var datos = []; for (var i = 0; i < bits.length; i += 8) { var b = 0; for (var k = 0; k < 8; k++) b = (b << 1) | bits[i + k]; datos.push(b); }
    // corrección y entrelazado
    var nb = BLOQ_M[v], ecl = ECC_M[v], raw = Math.floor(crudos(v) / 8), cortos = nb - raw % nb, largoCorto = Math.floor(raw / nb), div = divisor(ecl), bloques = [], p = 0;
    for (i = 0; i < nb; i++) { var d = datos.slice(p, p + largoCorto - ecl + (i < cortos ? 0 : 1)); p += d.length; var e = resto(d, div); if (i < cortos) d.push(0); bloques.push(d.concat(e)); }
    var final = [];
    for (i = 0; i < bloques[0].length; i++) for (var j = 0; j < bloques.length; j++) if (i !== largoCorto - ecl || j >= cortos) final.push(bloques[j][i]);
    // matriz
    var n = v * 4 + 17, M = [], F = [];
    for (i = 0; i < n; i++) { M.push(new Array(n).fill(false)); F.push(new Array(n).fill(false)); }
    function fn(x, y, dark) { M[y][x] = dark; F[y][x] = true; }
    for (i = 0; i < n; i++) { fn(6, i, i % 2 === 0); fn(i, 6, i % 2 === 0); }
    [[3, 3], [n - 4, 3], [3, n - 4]].forEach(function (c) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var dist = Math.max(Math.abs(dx), Math.abs(dy)), xx = c[0] + dx, yy = c[1] + dy; if (xx >= 0 && xx < n && yy >= 0 && yy < n) fn(xx, yy, dist !== 2 && dist !== 4); }
    });
    var al = [];
    if (v > 1) { var na = Math.floor(v / 7) + 2, paso = Math.ceil((v * 4 + 4) / (na * 2 - 2)) * 2; al = [6]; for (var pos = n - 7; al.length < na; pos -= paso) al.splice(1, 0, pos); }
    for (i = 0; i < al.length; i++) for (j = 0; j < al.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) continue;
      for (var ay = -2; ay <= 2; ay++) for (var ax = -2; ax <= 2; ax++) fn(al[i] + ax, al[j] + ay, Math.max(Math.abs(ax), Math.abs(ay)) !== 1);
    }
    function formato(mask) {
      var dat = (0 << 3) | mask, r = dat; for (var q = 0; q < 10; q++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      var b = ((dat << 10) | r) ^ 0x5412;
      for (q = 0; q <= 5; q++) fn(8, q, bit(b, q));
      fn(8, 7, bit(b, 6)); fn(8, 8, bit(b, 7)); fn(7, 8, bit(b, 8));
      for (q = 9; q < 15; q++) fn(14 - q, 8, bit(b, q));
      for (q = 0; q < 8; q++) fn(n - 1 - q, 8, bit(b, q));
      for (q = 8; q < 15; q++) fn(8, n - 15 + q, bit(b, q));
      fn(8, n - 8, true);
    }
    formato(0);
    if (v >= 7) { var r = v; for (i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); var vb = (v << 12) | r; for (i = 0; i < 18; i++) { var bb = bit(vb, i), a = n - 11 + i % 3, c = Math.floor(i / 3); fn(a, c, bb); fn(c, a, bb); } }
    // datos en zigzag
    var idx = 0;
    for (var der = n - 1; der >= 1; der -= 2) {
      if (der === 6) der = 5;
      for (var vert = 0; vert < n; vert++) for (j = 0; j < 2; j++) {
        var x = der - j, sube = ((der + 1) & 2) === 0, y = sube ? n - 1 - vert : vert;
        if (!F[y][x] && idx < final.length * 8) { M[y][x] = bit(final[idx >>> 3], 7 - (idx & 7)); idx++; }
      }
    }
    // máscara con menor penalidad
    function cond(m, x, y) { switch (m) { case 0: return (x + y) % 2 === 0; case 1: return y % 2 === 0; case 2: return x % 3 === 0; case 3: return (x + y) % 3 === 0; case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; case 5: return x * y % 2 + x * y % 3 === 0; case 6: return (x * y % 2 + x * y % 3) % 2 === 0; default: return ((x + y) % 2 + x * y % 3) % 2 === 0; } }
    function aplicar(m) { for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (!F[y][x] && cond(m, x, y)) M[y][x] = !M[y][x]; }
    function penalidad() {
      var pen = 0, osc = 0, y, x;
      for (y = 0; y < n; y++) { var run = 1; for (x = 1; x < n; x++) { if (M[y][x] === M[y][x - 1]) { run++; if (run === 5) pen += 3; else if (run > 5) pen++; } else run = 1; } }
      for (x = 0; x < n; x++) { run = 1; for (y = 1; y < n; y++) { if (M[y][x] === M[y - 1][x]) { run++; if (run === 5) pen += 3; else if (run > 5) pen++; } else run = 1; } }
      for (y = 0; y < n - 1; y++) for (x = 0; x < n - 1; x++) { var c0 = M[y][x]; if (c0 === M[y][x + 1] && c0 === M[y + 1][x] && c0 === M[y + 1][x + 1]) pen += 3; }
      for (y = 0; y < n; y++) for (x = 0; x < n; x++) if (M[y][x]) osc++;
      return pen + Math.floor(Math.abs(osc * 20 - n * n * 10) / (n * n)) * 10;
    }
    var mejor = 0, menor = Infinity;
    for (var m = 0; m < 8; m++) { aplicar(m); formato(m); var pz = penalidad(); if (pz < menor) { menor = pz; mejor = m; } aplicar(m); }
    aplicar(mejor); formato(mejor);
    return { tam: n, version: v, modulos: M };
  }
  function svg(texto, color) {
    var q = crear(texto), n = q.tam, b = 4, d = '';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (q.modulos[y][x]) d += 'M' + (x + b) + ' ' + (y + b) + 'h1v1h-1z';
    return '<svg class="qr" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (n + 2 * b) + ' ' + (n + 2 * b) + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="' + (color || '#0d1b26') + '"/></svg>';
  }
  return { crear: crear, svg: svg };
})();
if (typeof module !== 'undefined') module.exports = LUMEN_QR;
