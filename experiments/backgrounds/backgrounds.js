/* ── Background generator ──────────────────────────────────────────────
   Two layers, each a pattern drawn by a WebGL 2 fragment shader, mixed
   together. Per layer:

   • pattern: stripes, checks, rings ... or an uploaded image, cut down to
     a few colours (median cut) so it behaves like a palette image
   • scanline distortion, after EarthBound's battle backgrounds:
       offset = amplitude · sin(frequency · line + speed · time)
     applied as a wave (every line), interlaced (alternate lines opposite
     ways) or squash (each line reads a different source row)
   • swirl, after Balatro's paint-like table: spin around the centre, a
     twist that grows with distance, and a "stir" that pushes the
     coordinates through sine waves of themselves several times over
   (No palette cycling: the colours never flash or change on their own.)

   It renders at a low resolution (the canvas is scaled up with hard
   pixel edges in CSS) and optionally at 15 / 30 fps for an older feel.
   Settings live in one object, S, mirrored into the address (#…) so a
   background can be shared, and "Copy settings" gives the recipe. */

(function () {
    'use strict';

    /* ── Settings ───────────────────────────────────────────────────── */
    var PATTERNS = ['stripes', 'diagonal', 'checker', 'diamonds', 'rings', 'dots', 'zigzag', 'waves', 'weave', 'spiral', 'marble', 'image'];
    var DISTS = ['none', 'wave', 'interlaced', 'squash'];
    var BLENDS = ['average', 'add', 'multiply', 'screen', 'difference', 'interlace'];
    var MAXN = 8;   // colours per layer palette

    function layerDefaults() {
        return {
            on: true, pattern: 'stripes', n: 4, palette: ['#1b1b3a', '#693668', '#a74482', '#f84aa7'],
            scale: 24, angle: 0, bands: 1, soft: false, scrollX: 0, scrollY: 0,
            dist: 'none', amp: 8, waves: 2, dspeed: 1.5, squash: 1,
            spin: 0, twist: 0, stir: 0, stirSpeed: 0.3
        };
    }
    function defaults() {
        return { aspect: '16:9', pixels: 320, fps: 30, speed: 1, blend: 'average', mix: 0.5, scan: 0.35,
                 layers: [layerDefaults(), Object.assign(layerDefaults(), { on: false })] };
    }
    function withLayer(over) { return Object.assign(layerDefaults(), over); }

    /* Hand-made starting points */
    var PRESETS = [
        { name: 'Felt table', s: { fps: 0, pixels: 256, scan: 0.45, layers: [
            withLayer({ pattern: 'rings', n: 3, palette: ['#0c3b2e', '#1d7a52', '#e9c46a'], scale: 46, soft: false, spin: 0.12, twist: 5, stir: 1.1, stirSpeed: 0.35 }),
            withLayer({ on: false })] } },
        { name: 'Pink static', s: { fps: 30, blend: 'average', layers: [
            withLayer({ pattern: 'stripes', n: 5, palette: ['#2b0a24', '#6d1a5c', '#c2378f', '#ff7ac6', '#ffd1ec'], scale: 10, dist: 'interlaced', amp: 14, waves: 3, dspeed: 2.4 }),
            withLayer({ pattern: 'diamonds', n: 4, palette: ['#14001f', '#3b0f5c', '#8c3fd6', '#e6b3ff'], scale: 28, dist: 'wave', amp: 6, waves: 1.5, dspeed: 1.2 })] } },
        { name: 'Blueprint wobble', s: { fps: 30, blend: 'screen', mix: 0.6, layers: [
            withLayer({ pattern: 'weave', n: 4, palette: ['#06223f', '#0b3c6e', '#2c6fb3', '#cfe6ff'], scale: 32, dist: 'squash', amp: 10, waves: 1, dspeed: 1, squash: 0.85 }),
            withLayer({ pattern: 'diagonal', n: 3, palette: ['#000814', '#003566', '#a3d5ff'], scale: 14, scrollX: 12, scrollY: 6 })] } },
        { name: 'Tidepool', s: { fps: 30, blend: 'add', mix: 0.35, layers: [
            withLayer({ pattern: 'waves', n: 6, palette: ['#03191e', '#06404a', '#0b7a75', '#19b3a1', '#7de2d1', '#e0fbf4'], scale: 18, dist: 'wave', amp: 10, waves: 2.5, dspeed: 1.6 }),
            withLayer({ pattern: 'dots', n: 3, palette: ['#000000', '#0a3d62', '#60a3bc'], scale: 22, stir: 0.6, stirSpeed: 0.4 })] } },
        { name: 'Candy spiral', s: { fps: 30, blend: 'difference', mix: 0.7, layers: [
            withLayer({ pattern: 'spiral', n: 6, palette: ['#ff595e', '#ff924c', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'], scale: 30, spin: 0.3 }),
            withLayer({ pattern: 'rings', n: 3, palette: ['#000000', '#2d2d2d', '#ffffff'], scale: 20, dist: 'interlaced', amp: 8, waves: 4, dspeed: 3 })] } },
        { name: 'Night arcade', s: { fps: 15, blend: 'interlace', mix: 0.5, layers: [
            withLayer({ pattern: 'checker', n: 4, palette: ['#0d0221', '#261447', '#ff3864', '#2de2e6'], scale: 16, angle: 45, dist: 'interlaced', amp: 6, waves: 6, dspeed: 2 }),
            withLayer({ pattern: 'zigzag', n: 4, palette: ['#0d0221', '#540d6e', '#f9c80e', '#ff4365'], scale: 12, scrollY: -20 })] } },
        { name: 'Sunset squash', s: { fps: 30, layers: [
            withLayer({ pattern: 'stripes', n: 6, palette: ['#2d0b3a', '#6b1d5c', '#c2374f', '#f26b38', '#f9a03f', '#ffe08a'], scale: 9, dist: 'squash', amp: 20, waves: 1.5, dspeed: 1.1, squash: 0.8 }),
            withLayer({ on: false })] } },
        { name: 'Moth dust', s: { fps: 0, blend: 'multiply', mix: 0.55, scan: 0.25, layers: [
            withLayer({ pattern: 'marble', n: 5, palette: ['#2b211b', '#5c4433', '#9c7a5b', '#d8c3a5', '#f4ecd8'], scale: 26, soft: true, stir: 0.8, stirSpeed: 0.2 }),
            withLayer({ pattern: 'dots', n: 3, palette: ['#ffffff', '#cbb89d', '#6e5a47'], scale: 9, scrollX: 5, scrollY: 3 })] } }
    ];

    var S = defaults();
    var image = null;   // { data: ImageData (downsized), palette: [...] } when an image is in use

    /* ── Random ─────────────────────────────────────────────────────── */
    function mulberry(seed) {
        return function () {
            seed |= 0; seed = seed + 0x6D2B79F5 | 0;
            var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
            t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }
    var rng = mulberry(Date.now() & 0xffffffff);
    function rand(a, b) { return a + rng() * (b - a); }
    function pick(list) { return list[Math.floor(rng() * list.length)]; }
    function round(v, d) { var m = Math.pow(10, d || 0); return Math.round(v * m) / m; }

    function hsl(h, s, l) {
        h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
        var a = s * Math.min(l, 1 - l);
        var f = function (n) { var k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
        return '#' + [f(0), f(8), f(4)].map(function (x) { return ('0' + Math.round(x * 255).toString(16)).slice(-2); }).join('');
    }
    /* A palette from a colour scheme, dark to light so stripes and rings read as ramps */
    function makePalette(n) {
        var h0 = rand(0, 360), scheme = pick(['analogous', 'analogous', 'complement', 'triad', 'split', 'mono']);
        var sat = rand(0.45, 0.95), lo = rand(0.06, 0.2), hi = rand(0.72, 0.92);
        var out = [];
        for (var i = 0; i < n; i++) {
            var u = n > 1 ? i / (n - 1) : 0, h;
            if (scheme === 'analogous') h = h0 + (u - 0.5) * 70;
            else if (scheme === 'complement') h = i % 2 ? h0 + 180 : h0;
            else if (scheme === 'triad') h = h0 + 120 * (i % 3);
            else if (scheme === 'split') h = h0 + [0, 150, 210][i % 3];
            else h = h0 + u * 12;
            out.push(hsl(h, sat * (0.85 + 0.3 * rng()), lo + (hi - lo) * u));
        }
        return out;
    }
    function randomColours(L) {
        L.n = pick([3, 4, 4, 5, 6, 8]);
        L.palette = makePalette(L.n);
        L.mono = '';   // no longer shades of one colour
    }
    function hexToHsl(hex) {
        var v = parseInt(hex.slice(1), 16);
        var r = (v >> 16 & 255) / 255, g = (v >> 8 & 255) / 255, b = (v & 255) / 255;
        var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min, h = 0, s = 0;
        if (d) {
            s = d / (1 - Math.abs(2 * l - 1));
            if (max === r) h = 60 * (((g - b) / d) % 6);
            else if (max === g) h = 60 * ((b - r) / d + 2);
            else h = 60 * ((r - g) / d + 4);
        }
        return [h, s, l];
    }
    /* Monochrome: n shades of one colour, dark to light, in its own hue. The
       darkest and lightest lose a little saturation, as shades do, and the
       picked colour itself takes the slot nearest its own lightness. */
    function makeMono(hex, n) {
        var c = hexToHsl(hex), out = [], lo = 0.07, hi = 0.93, best = 0, bestD = 9;
        for (var i = 0; i < n; i++) {
            var u = n > 1 ? i / (n - 1) : 0.5, l = lo + (hi - lo) * u;
            out.push(hsl(c[0], c[1] * (1 - 0.4 * Math.abs(u - 0.5) * 2), l));
            if (Math.abs(l - c[2]) < bestD) { bestD = Math.abs(l - c[2]); best = i; }
        }
        out[best] = hex.toLowerCase();
        return out;
    }
    function randomMotion(L) {
        L.dist = pick(['none', 'wave', 'wave', 'interlaced', 'interlaced', 'squash']);
        L.amp = round(rand(2, 28)); L.waves = round(rand(0.5, 8), 1); L.dspeed = round(rand(0.5, 4), 1); L.squash = round(rand(0.5, 1.6), 2);
        L.spin = rng() < 0.6 ? 0 : round(rand(-0.4, 0.4), 2);
        L.twist = rng() < 0.55 ? 0 : round(rand(-8, 8), 1);
        L.stir = rng() < 0.55 ? 0 : round(rand(0.2, 1.2), 2);
        L.stirSpeed = round(rand(0.1, 0.9), 2);
        L.scrollX = rng() < 0.6 ? 0 : round(rand(-30, 30)); L.scrollY = rng() < 0.6 ? 0 : round(rand(-30, 30));
    }
    function randomLayer(L, keepImage) {
        if (!(keepImage && L.pattern === 'image')) L.pattern = pick(PATTERNS.slice(0, -1));
        L.scale = round(8 + Math.pow(rng(), 1.5) * 70); L.angle = pick([0, 0, 45, -45, round(rand(-90, 90))]);
        L.bands = pick([1, 1, 1, 2, 3]); L.soft = rng() < 0.2;
        if (!(keepImage && image && L === S.layers[0])) randomColours(L);
        randomMotion(L);
    }
    function randomize() {
        S.fps = pick([30, 30, 15, 0]);
        S.blend = pick(['average', 'average', 'average', 'add', 'screen', 'multiply', 'difference', 'interlace']);
        S.mix = 0.5;
        randomLayer(S.layers[0], true);
        randomLayer(S.layers[1], false);
        S.layers[0].on = true;
        S.layers[1].on = rng() < 0.85;
        if (image) S.layers[1].palette = shiftPalette(image.palette, S.layers[1].n);
    }

    /* ── WebGL ──────────────────────────────────────────────────────── */
    var canvas = document.getElementById('bg-canvas');
    var gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false });
    if (!gl) { document.getElementById('nogl').hidden = false; return; }

    var VERT = '#version 300 es\nin vec2 aPos;\nvoid main() { gl_Position = vec4(aPos, 0.0, 1.0); }';
    var FRAG = [
        '#version 300 es',
        'precision highp float;',
        'precision highp int;',
        'struct Layer {',
        '    int on; int pattern; int dist; int soft;',
        '    float scale; float angle; float bands; float n; vec2 scroll;',
        '    float amp; float freq; float dspeed; float squash;',
        '    float spin; float twist; float stir; float stirSpeed;',
        '};',
        'uniform Layer uL[2];',
        'uniform vec2 uRes;',
        'uniform float uTime;',
        'uniform int uBlend;',
        'uniform float uMix;',
        'uniform sampler2D uPal;',   // 8 x 2: one row of colours per layer
        'uniform sampler2D uImg;',   // the image, as palette indices in red
        'uniform vec2 uImgSize;',
        'uniform int uHasImg;',
        'out vec4 fragColor;',
        '',
        'vec2 rot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }',
        '',
        '// Each pattern gives a value in [0, 1), later cut into palette bands',
        'float pat(int k, vec2 q) {',
        '    if (k == 0) return fract(q.y);',
        '    if (k == 1) return fract((q.x + q.y) * 0.5);',
        '    if (k == 2) { float cell = mod(floor(q.x) + floor(q.y), 2.0); vec2 f = abs(fract(q) - 0.5); return fract(cell * 0.5 + max(f.x, f.y)); }',
        '    if (k == 3) { vec2 f = abs(fract(q) - 0.5); return fract(f.x + f.y); }',
        '    if (k == 4) return fract(length(q) * 0.5);',
        '    if (k == 5) return clamp(length(fract(q) - 0.5) * 1.414, 0.0, 0.999);',
        '    if (k == 6) return fract(q.y + abs(fract(q.x) - 0.5));',
        '    if (k == 7) return fract(q.y * 0.5 + 0.35 * sin(q.x * 1.6));',
        '    if (k == 8) { vec2 f = floor(fract(q) * 4.0); return fract((f.x + f.y) / 8.0 + step(0.5, fract(q.x * 0.5)) * 0.5); }',
        '    if (k == 9) return fract(atan(q.y, q.x) / 6.2831853 * 3.0 + length(q) * 0.25);',
        '    return fract(0.5 + 0.5 * sin(q.x * 0.9 + 2.2 * sin(q.y * 0.6 + 1.7 * sin(q.x * 0.35))));',
        '}',
        '',
        'vec3 pal(int li, int i) { return texelFetch(uPal, ivec2(i, li), 0).rgb; }',
        '',
        'vec3 layerColour(int li, vec2 p, float t) {',
        '    Layer L = uL[li];',
        '    float y = floor(p.y);',
        '    // Scanline distortion: one sine offset per line',
        '    float s = L.amp * sin(L.freq * y + L.dspeed * t);',
        '    if (L.dist == 1) p.x += s;',
        '    else if (L.dist == 2) p.x += mod(y, 2.0) < 1.0 ? -s : s;',
        '    else if (L.dist == 3) p.y = (y - 0.5 * uRes.y) * L.squash + 0.5 * uRes.y + s;',
        '    // Swirl: spin around the centre, more twist further out',
        '    vec2 c = p - 0.5 * uRes;',
        '    float r = length(c) / uRes.y;',
        '    c = rot(c, L.spin * t + L.twist * r);',
        '    c += L.scroll * t;',
        '    vec2 q = rot(c, L.angle) / L.scale;',
        '    // Stir: fold the space through waves of itself, a few times',
        '    if (L.stir > 0.0) {',
        '        float w = t * L.stirSpeed;',
        '        for (int k = 0; k < 4; k++) {',
        '            float fk = float(k);',
        '            q += L.stir * vec2(sin(q.y * (1.1 + 0.3 * fk) + w + fk * 1.7), cos(q.x * (0.9 + 0.25 * fk) - w * 0.8 + fk * 2.3));',
        '        }',
        '    }',
        '    float n = L.n, x;',
        '    bool direct = false;',
        '    if (L.pattern == 11 && uHasImg == 1) {',
        '        x = floor(texture(uImg, q * 32.0 / uImgSize + 0.5).r * 8.0);',
        '        direct = true;',
        '    } else {',
        '        x = fract(pat(L.pattern == 11 ? 0 : L.pattern, q) * L.bands) * n;',
        '    }',
        '    // The colours stay put: no palette cycling (it flashes too much)',
        '    bool smoothly = L.soft == 1 && !direct;',
        '    float xi = x;',
        '    if (smoothly) {',
        '        float i0 = floor(xi);',
        '        return mix(pal(li, int(mod(i0, n))), pal(li, int(mod(i0 + 1.0, n))), smoothstep(0.0, 1.0, xi - i0));',
        '    }',
        '    return pal(li, int(mod(floor(xi), n)));',
        '}',
        '',
        'void main() {',
        '    vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);',
        '    bool hasA = uL[0].on == 1, hasB = uL[1].on == 1;',
        '    vec3 a = hasA ? layerColour(0, p, uTime) : vec3(0.0);',
        '    vec3 col = a;',
        '    if (hasB) {',
        '        vec3 b = layerColour(1, p, uTime);',
        '        if (!hasA) col = b;',
        '        else if (uBlend == 0) col = mix(a, b, uMix);',
        '        else if (uBlend == 1) col = a + b * uMix;',
        '        else if (uBlend == 2) col = a * mix(vec3(1.0), b, uMix);',
        '        else if (uBlend == 3) col = 1.0 - (1.0 - a) * (1.0 - b * uMix);',
        '        else if (uBlend == 4) col = abs(a - b * uMix);',
        '        else col = mod(floor(p.y), 2.0) < 1.0 ? a : mix(a, b, min(1.0, uMix * 2.0));',
        '    }',
        '    fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
        '}'
    ].join('\n');

    function compile(type, src) {
        var sh = gl.createShader(type);
        gl.shaderSource(sh, src); gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
        return sh;
    }
    var prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);

    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    var U = {};
    ['uRes', 'uTime', 'uBlend', 'uMix', 'uPal', 'uImg', 'uImgSize', 'uHasImg'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    var FIELDS = ['on', 'pattern', 'dist', 'soft', 'scale', 'angle', 'bands', 'n', 'scroll', 'amp', 'freq', 'dspeed', 'squash', 'spin', 'twist', 'stir', 'stirSpeed'];
    var UL = [0, 1].map(function (i) {
        var o = {};
        FIELDS.forEach(function (f) { o[f] = gl.getUniformLocation(prog, 'uL[' + i + '].' + f); });
        return o;
    });

    function makeTex(unit) {
        var t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        return t;
    }
    var palTex = makeTex(0);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var imgTex = makeTex(1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.uniform1i(U.uPal, 0);
    gl.uniform1i(U.uImg, 1);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

    function hexToRgb(h) { var v = parseInt(h.slice(1), 16); return [v >> 16 & 255, v >> 8 & 255, v & 255]; }

    var W = 320, H = 180;
    function aspectRatio() { var a = S.aspect.split(':'); return +a[0] / +a[1]; }
    function resize() {
        W = +S.pixels; H = Math.round(W / aspectRatio());
        canvas.width = W; canvas.height = H;
        gl.viewport(0, 0, W, H);
        document.getElementById('stage').style.setProperty('--rows', H);
    }

    /* Push everything in S to the shader (cheap, so it just runs on every change) */
    function upload() {
        var px = new Uint8Array(MAXN * 2 * 4);
        S.layers.forEach(function (L, li) {
            for (var i = 0; i < MAXN; i++) {
                var c = hexToRgb(L.palette[i % L.palette.length] || '#000000');
                px.set([c[0], c[1], c[2], 255], (li * MAXN + i) * 4);
            }
        });
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, palTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, MAXN, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);

        gl.uniform2f(U.uRes, W, H);
        gl.uniform1i(U.uBlend, BLENDS.indexOf(S.blend));
        gl.uniform1f(U.uMix, S.mix);
        gl.uniform1i(U.uHasImg, image ? 1 : 0);
        S.layers.forEach(function (L, li) {
            var u = UL[li];
            gl.uniform1i(u.on, L.on ? 1 : 0);
            gl.uniform1i(u.pattern, PATTERNS.indexOf(L.pattern));
            gl.uniform1i(u.dist, DISTS.indexOf(L.dist));
            gl.uniform1i(u.soft, L.soft ? 1 : 0);
            gl.uniform1f(u.scale, Math.max(1, L.scale));
            gl.uniform1f(u.angle, L.angle * Math.PI / 180);
            gl.uniform1f(u.bands, L.bands);
            gl.uniform1f(u.n, Math.min(MAXN, L.n));
            gl.uniform2f(u.scroll, L.scrollX, L.scrollY);
            gl.uniform1f(u.amp, L.amp);
            gl.uniform1f(u.freq, 2 * Math.PI * L.waves / H);
            gl.uniform1f(u.dspeed, L.dspeed);
            gl.uniform1f(u.squash, L.squash);
            gl.uniform1f(u.spin, L.spin);
            gl.uniform1f(u.twist, L.twist);
            gl.uniform1f(u.stir, L.stir);
            gl.uniform1f(u.stirSpeed, L.stirSpeed);
        });
        document.querySelector('.bg-crt').style.setProperty('--scan', S.scan);
        dirty = true;
    }

    /* ── Image: median cut to a few colours, then a map of indices ──── */
    function medianCut(pixels, n) {
        var boxes = [pixels];
        function range(box, ch) {
            var lo = 255, hi = 0;
            for (var i = 0; i < box.length; i++) { var v = box[i][ch]; if (v < lo) lo = v; if (v > hi) hi = v; }
            return hi - lo;
        }
        while (boxes.length < n) {
            var best = -1, bestR = -1, bestCh = 0;
            boxes.forEach(function (b, i) {
                if (b.length < 2) return;
                for (var ch = 0; ch < 3; ch++) { var r = range(b, ch); if (r > bestR) { bestR = r; best = i; bestCh = ch; } }
            });
            if (best < 0) break;
            var box = boxes[best].slice().sort(function (p, q) { return p[bestCh] - q[bestCh]; });
            var mid = box.length >> 1;
            boxes.splice(best, 1, box.slice(0, mid), box.slice(mid));
        }
        var cols = boxes.map(function (b) {
            var s = [0, 0, 0];
            b.forEach(function (p) { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; });
            return s.map(function (v) { return v / Math.max(1, b.length); });
        });
        while (cols.length < n) cols.push(cols[cols.length - 1] || [0, 0, 0]);
        cols.sort(function (p, q) { return (0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]) - (0.299 * q[0] + 0.587 * q[1] + 0.114 * q[2]); });
        return cols;
    }
    function toHex(c) { return '#' + c.map(function (v) { return ('0' + Math.round(v).toString(16)).slice(-2); }).join(''); }
    function shiftPalette(pal, n) {
        // Layer B gets the image's colours too, starting further along, so the two layers differ
        var out = [];
        for (var i = 0; i < n; i++) out.push(pal[(i + Math.ceil(pal.length / 2)) % pal.length]);
        return out;
    }
    function indexImage() {
        var n = Math.min(MAXN, S.layers[0].n);
        var d = image.data.data, pix = [];
        var step = Math.max(1, Math.floor(d.length / 4 / 20000));
        for (var i = 0; i < d.length; i += 4 * step) pix.push([d[i], d[i + 1], d[i + 2]]);
        var cols = medianCut(pix, n);
        image.palette = cols.map(toHex);
        S.layers[0].palette = image.palette.slice();
        var out = new Uint8Array(image.data.width * image.data.height * 4);
        for (var p = 0, o = 0; p < d.length; p += 4, o += 4) {
            var best = 0, bd = 1e9;
            for (var k = 0; k < cols.length; k++) {
                var dr = d[p] - cols[k][0], dg = d[p + 1] - cols[k][1], db = d[p + 2] - cols[k][2];
                var dist = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
                if (dist < bd) { bd = dist; best = k; }
            }
            out[o] = Math.round((best + 0.5) / 8 * 255); out[o + 3] = 255;
        }
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, imgTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, image.data.width, image.data.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, out);
        gl.uniform2f(U.uImgSize, image.data.width, image.data.height);
    }
    function useImage(file) {
        if (!file || !/^image\//.test(file.type)) { status('That file isn’t an image.'); return; }
        var url = URL.createObjectURL(file), img = new Image();
        img.onload = function () {
            var k = Math.min(1, 256 / Math.max(img.naturalWidth, img.naturalHeight));
            var c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
            var x = c.getContext('2d');
            x.drawImage(img, 0, 0, c.width, c.height);
            URL.revokeObjectURL(url);
            image = { data: x.getImageData(0, 0, c.width, c.height), palette: [] };
            var A = S.layers[0];
            A.pattern = 'image'; A.on = true; A.n = Math.max(A.n, 6); A.scale = 32; A.angle = 0; A.bands = 1;
            indexImage();
            S.layers[1].palette = shiftPalette(image.palette, S.layers[1].n);
            document.querySelector('[data-act="noimg"]').hidden = false;
            build(); upload(); save();
            status('Using “' + file.name + '”: its colours are the palette, and it’s Layer A’s pattern.');
        };
        img.onerror = function () { status('Couldn’t read that image.'); };
        img.src = url;
    }
    function dropImage() {
        image = null;
        S.layers.forEach(function (L) { if (L.pattern === 'image') L.pattern = 'stripes'; });
        document.querySelector('[data-act="noimg"]').hidden = true;
        build(); upload(); save();
        status('Image removed. Its colours are still in the palette.');
    }

    /* ── Controls, built from one list ──────────────────────────────── */
    var GLOBAL = [
        { k: 'aspect', label: 'Shape', type: 'select', options: ['16:9', '8:7', '4:3', '1:1', '9:16'] },
        { k: 'pixels', label: 'Resolution', type: 'select', options: [[160, '160 px · chunky'], [256, '256 px · console'], [320, '320 px'], [480, '480 px'], [720, '720 px · fine']], num: true },
        { k: 'fps', label: 'Frame rate', type: 'select', options: [[0, 'Smooth'], [30, '30 fps'], [15, '15 fps']], num: true },
        { k: 'speed', label: 'Speed', type: 'range', min: 0, max: 3, step: 0.05, reset: 1 },
        { k: 'blend', label: 'Mix layers', type: 'select', options: BLENDS },
        { k: 'mix', label: 'Layer B amount', type: 'range', min: 0, max: 1, step: 0.01, reset: 0.5 },
        { k: 'scan', label: 'Scanlines', type: 'range', min: 0, max: 1, step: 0.01 }
    ];
    var LAYER = [
        { k: 'on', label: 'Show', type: 'check' },
        { k: 'pattern', label: 'Pattern', type: 'select', options: PATTERNS },
        { k: 'palette', type: 'palette' },
        { k: 'mono', type: 'mono' },
        { k: 'n', label: 'Colours', type: 'range', min: 2, max: MAXN, step: 1, reset: 4 },
        { k: 'scale', label: 'Size', type: 'range', min: 4, max: 96, step: 1, reset: 24 },
        { k: 'angle', label: 'Angle', type: 'range', min: -90, max: 90, step: 1 },
        { k: 'bands', label: 'Repeats', type: 'range', min: 1, max: 4, step: 1 },
        { k: 'soft', label: 'Smooth colours', type: 'check' },
        { k: 'scrollX', label: 'Drift across', type: 'range', min: -60, max: 60, step: 1 },
        { k: 'scrollY', label: 'Drift down', type: 'range', min: -60, max: 60, step: 1 },
        { h: 'Scanline wobble' },
        { k: 'dist', label: 'Mode', type: 'select', options: DISTS },
        { k: 'amp', label: 'Amount', type: 'range', min: 0, max: 40, step: 1 },
        { k: 'waves', label: 'Waves', type: 'range', min: 0, max: 12, step: 0.1 },
        { k: 'dspeed', label: 'Speed', type: 'range', min: 0, max: 6, step: 0.1 },
        { k: 'squash', label: 'Squash', type: 'range', min: 0.25, max: 2, step: 0.01, reset: 1 },
        { h: 'Swirl' },
        { k: 'spin', label: 'Spin', type: 'range', min: -1, max: 1, step: 0.01 },
        { k: 'twist', label: 'Twist', type: 'range', min: -12, max: 12, step: 0.1 },
        { k: 'stir', label: 'Stir', type: 'range', min: 0, max: 1.5, step: 0.01 },
        { k: 'stirSpeed', label: 'Stir speed', type: 'range', min: 0, max: 2, step: 0.01, reset: 0.3 },
    ];
    var uid = 0;
    function field(def, obj, onChange) {
        if (def.h) { var h = document.createElement('h4'); h.textContent = def.h; return h; }
        if (def.type === 'palette') return paletteField(obj, onChange);
        if (def.type === 'mono') return monoField(obj, onChange);
        var id = 'f' + (++uid);
        var row = document.createElement('label');
        row.className = 'bg-field' + (def.type === 'check' ? ' is-check' : '');
        row.htmlFor = id;
        var name = document.createElement('span');
        name.textContent = def.label;
        row.appendChild(name);
        var input, out;
        if (def.type === 'select') {
            input = document.createElement('select');
            def.options.forEach(function (o) {
                var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o;
                var opt = document.createElement('option');
                opt.value = v; opt.textContent = t;
                if (String(obj[def.k]) === String(v)) opt.selected = true;
                input.appendChild(opt);
            });
            if (def.k === 'pattern' && !image) input.querySelector('option[value="image"]').textContent = 'image (use an image first)';
            input.addEventListener('change', function () { obj[def.k] = def.num ? +input.value : input.value; onChange(def.k); });
        } else if (def.type === 'check') {
            input = document.createElement('input');
            input.type = 'checkbox'; input.checked = !!obj[def.k];
            input.addEventListener('change', function () { obj[def.k] = input.checked; onChange(def.k); });
        } else {
            // A slider and a box to type in, kept in step. Typed values are held to the slider's range.
            input = document.createElement('input');
            input.type = 'range'; input.min = def.min; input.max = def.max; input.step = def.step; input.value = obj[def.k];
            out = document.createElement('input');
            out.type = 'number'; out.className = 'bg-num';
            out.min = def.min; out.max = def.max; out.step = def.step; out.value = fmt(obj[def.k]);
            out.setAttribute('aria-label', def.label + ' value');
            input.addEventListener('input', function () { obj[def.k] = +input.value; out.value = fmt(+input.value); onChange(def.k, true); });
            input.addEventListener('change', function () { onChange(def.k, false); });   // let go of the slider
            out.addEventListener('input', function () {
                if (out.value === '' || isNaN(+out.value)) return;   // still typing ("-", "0.")
                var v = Math.max(def.min, Math.min(def.max, +out.value));
                obj[def.k] = v; input.value = v;
                onChange(def.k, true);
            });
            out.addEventListener('change', function () {
                var v = out.value === '' || isNaN(+out.value) ? obj[def.k] : Math.max(def.min, Math.min(def.max, +out.value));
                if (def.step >= 1) v = Math.round(v);
                obj[def.k] = v; input.value = v; out.value = fmt(v);
                onChange(def.k, false);
            });
            // Double-click the slider: back to where it starts
            var start = def.reset !== undefined ? def.reset : (def.min <= 0 && def.max >= 0 ? 0 : def.min);
            input.addEventListener('dblclick', function () {
                obj[def.k] = start; input.value = start; out.value = fmt(start);
                onChange(def.k, false);
            });
            input.title = 'Double-click to reset to ' + fmt(start);
        }
        input.id = id;
        row.appendChild(input);
        if (out) row.appendChild(out);
        return row;
    }
    function fmt(v) { return Math.abs(v) >= 10 || v % 1 === 0 ? String(round(v, 1)) : String(round(v, 2)); }
    function paletteField(L, onChange) {
        var row = document.createElement('div');
        row.className = 'bg-field';
        var name = document.createElement('span');
        name.textContent = 'Palette';
        var sw = document.createElement('div');
        sw.className = 'bg-swatches';
        sw.style.gridColumn = '2 / -1';
        for (var i = 0; i < L.n; i++) (function (i) {
            var wrap = document.createElement('span');
            wrap.className = 'bg-swatch';
            var c = document.createElement('input');
            c.type = 'color'; c.value = L.palette[i] || '#000000';
            c.setAttribute('aria-label', 'Colour ' + (i + 1));
            c.addEventListener('input', function () { L.palette[i] = c.value; L.mono = ''; onChange('palette', true); });
            wrap.appendChild(c);
            sw.appendChild(wrap);
        })(i);
        row.appendChild(name);
        row.appendChild(sw);
        return row;
    }
    /* Pick one colour: the layer's palette becomes shades of it, live. The
       swatches above are updated in place, so the colour picker stays open. */
    function monoField(L, onChange) {
        var id = 'f' + (++uid);
        var row = document.createElement('div');
        row.className = 'bg-field bg-mono';
        var name = document.createElement('label');
        name.htmlFor = id;
        name.textContent = 'Monochrome';
        var wrap = document.createElement('span');
        wrap.className = 'bg-swatch';
        var c = document.createElement('input');
        c.type = 'color'; c.id = id;
        c.value = L.mono || L.palette[Math.floor((L.n - 1) / 2)] || '#3366cc';
        wrap.appendChild(c);
        var note = document.createElement('span');
        note.className = 'bg-mono-note';
        note.textContent = 'pick a colour for shades of it';
        c.addEventListener('input', function () {
            L.mono = c.value;
            L.palette = makeMono(c.value, L.n);
            row.parentNode.querySelectorAll('.bg-swatch input:not(#' + id + ')').forEach(function (s, i) { s.value = L.palette[i] || s.value; });
            onChange('palette', true);
        });
        row.appendChild(name);
        var box = document.createElement('span');
        box.className = 'bg-mono-pick';
        box.appendChild(wrap);
        box.appendChild(note);
        row.appendChild(box);
        return row;
    }

    function build() {
        var g = document.getElementById('global-controls');
        g.innerHTML = '';
        GLOBAL.forEach(function (def) {
            g.appendChild(field(def, S, function (k) {
                if (k === 'aspect' || k === 'pixels') resize();
                upload(); save();
            }));
        });
        S.layers.forEach(function (L, li) {
            var box = document.getElementById('layer-' + li);
            box.innerHTML = '';
            LAYER.forEach(function (def) {
                box.appendChild(field(def, L, function (k, live) {
                    if (k === 'n') {
                        // keep the palette as long as the colour count
                        if (L.mono) L.palette = makeMono(L.mono, L.n);   // a monochrome palette stays monochrome
                        else while (L.palette.length < L.n) L.palette.push(makePalette(1)[0]);
                        if (li === 0 && image && L.pattern === 'image') indexImage();
                    }
                    if (k === 'n' && !live) build();   // more or fewer swatches, once the slider is let go
                    upload(); save();
                }));
            });
        });
        var sel = document.getElementById('preset');
        if (!sel.options.length) {
            var none = document.createElement('option');
            none.value = ''; none.textContent = 'Choose a preset…';
            sel.appendChild(none);
            PRESETS.forEach(function (p, i) {
                var o = document.createElement('option');
                o.value = i; o.textContent = p.name;
                sel.appendChild(o);
            });
            sel.addEventListener('change', function () {
                if (sel.value === '') return;
                var p = PRESETS[+sel.value];
                var keep = { aspect: S.aspect, pixels: S.pixels };
                S = JSON.parse(JSON.stringify(Object.assign(defaults(), p.s, keep)));
                resize(); build(); upload(); save();
                status('Preset: ' + p.name);
            });
        }
    }

    /* ── Tabs ───────────────────────────────────────────────────────── */
    var tabs = [document.getElementById('tab-0'), document.getElementById('tab-1')];
    function selectTab(i, focus) {
        tabs.forEach(function (t, n) {
            t.setAttribute('aria-selected', String(n === i));
            t.tabIndex = n === i ? 0 : -1;
            document.getElementById('layer-' + n).hidden = n !== i;
        });
        if (focus) tabs[i].focus();
    }
    tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { selectTab(i); });
        t.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); selectTab(1 - i, true); }
        });
    });

    /* ── Address bar: the settings, so a background can be shared ───── */
    var saveTimer;
    function save() {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(function () {
            try {
                var json = JSON.stringify(S);
                history.replaceState(null, '', '#' + btoa(unescape(encodeURIComponent(json))));
            } catch (e) { /* the address just won't update */ }
        }, 400);
    }
    function load() {
        if (location.hash.length < 2) return false;
        try {
            var s = JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(1)))));
            var d = defaults();
            S = Object.assign(d, s);
            S.layers = [0, 1].map(function (i) { return Object.assign(layerDefaults(), (s.layers || [])[i] || {}); });
            S.layers.forEach(function (L) { if (L.pattern === 'image') L.pattern = 'stripes'; });   // the image itself isn't in the link
            return true;
        } catch (e) { return false; }
    }

    /* ── Status line ────────────────────────────────────────────────── */
    var statusTimer;
    function status(text) {
        var el = document.getElementById('status');
        el.textContent = text;
        clearTimeout(statusTimer);
        statusTimer = setTimeout(function () { el.textContent = ''; }, 5000);
    }

    /* ── Running ────────────────────────────────────────────────────── */
    function motionOff() {
        if (window.SiteTheme) return window.SiteTheme.motionOff();
        return document.documentElement.classList.contains('reduce-motion') ||
            !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
    /* The warning: nothing moves until Start is pressed. "Don't show this
       again" is remembered in this browser (localStorage "bg-warning-ok"). */
    var warning = document.getElementById('warning');
    var accepted = false;
    try { accepted = localStorage.getItem('bg-warning-ok') === '1'; } catch (e) { /* ask every time */ }
    warning.hidden = accepted;

    var playing = false, t = 0, last = performance.now(), dirty = true, recorder = null, recCtx = null;
    var playBtn = document.querySelector('[data-act="play"]');
    function setPlaying(on) {
        if (on && !accepted) { document.getElementById('warning-start').focus(); return; }
        playing = on;
        playBtn.textContent = on ? 'Pause' : 'Play';
        playBtn.setAttribute('aria-pressed', String(on));
    }
    setPlaying(accepted && !motionOff());
    document.addEventListener('motionchange', function (e) { setPlaying(!e.detail.off); });
    document.getElementById('warning-start').addEventListener('click', function () {
        accepted = true;
        if (document.getElementById('warning-skip').checked) {
            try { localStorage.setItem('bg-warning-ok', '1'); } catch (e) { /* asks again next time */ }
        }
        warning.hidden = true;
        setPlaying(!motionOff());
        document.querySelector('[data-act="random"]').focus();
    });

    function draw() {
        var tt = S.fps ? Math.floor(t * S.fps) / S.fps : t;
        gl.uniform1f(U.uTime, tt);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (recCtx) recCtx.drawImage(canvas, 0, 0, recCtx.canvas.width, recCtx.canvas.height);
    }
    function frame(now) {
        var dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        if (playing) { t += dt * S.speed; dirty = true; }
        if (dirty || recCtx) { draw(); dirty = false; }
        requestAnimationFrame(frame);
    }

    /* ── Exports ────────────────────────────────────────────────────── */
    function scaled() {
        var k = Math.max(1, Math.ceil(1920 / W));
        var c = document.createElement('canvas');
        c.width = W * k; c.height = H * k;
        var x = c.getContext('2d');
        x.imageSmoothingEnabled = false;
        return x;
    }
    function download(blob, name) {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    }
    function savePng() {
        var x = scaled();
        draw();   // read the canvas straight after drawing, before the browser clears it
        x.drawImage(canvas, 0, 0, x.canvas.width, x.canvas.height);
        x.canvas.toBlob(function (b) { download(b, 'background.png'); status('Saved a ' + x.canvas.width + ' × ' + x.canvas.height + ' PNG.'); }, 'image/png');
    }
    function recordVideo() {
        if (recorder) return;
        if (!accepted) { setPlaying(true); return; }   // shows the warning first
        if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) { status('This browser can’t record video.'); return; }
        var types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
        var type = types.filter(function (m) { return MediaRecorder.isTypeSupported(m); })[0];
        if (!type) { status('This browser can’t record video.'); return; }
        recCtx = scaled();
        var chunks = [];
        recorder = new MediaRecorder(recCtx.canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 8e6 });
        recorder.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        recorder.onstop = function () {
            download(new Blob(chunks, { type: type }), 'background.' + (/mp4/.test(type) ? 'mp4' : 'webm'));
            recorder = null; recCtx = null;
            status('Saved a 6 second video.');
        };
        if (!playing) setPlaying(true);
        recorder.start();
        status('Recording 6 seconds…');
        setTimeout(function () { recorder.stop(); }, 6000);
    }
    function copySettings() {
        var text = JSON.stringify(S, null, 2);
        var done = function () { status('Settings copied. Paste them to me when you want this one on the homepage.'); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
        else { fallbackCopy(text); done(); }
    }
    function fallbackCopy(text) {
        var ta = document.createElement('textarea');
        ta.value = text; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (e) { /* nothing more to try */ }
        ta.remove();
    }

    /* ── Buttons, keys, dropping a file ─────────────────────────────── */
    /* Which layer Randomize / New colours / New motion change: both, A or B */
    var target = 'both';
    function targets() { return target === 'both' ? [0, 1] : [+target]; }
    function targetName() { return target === 'both' ? 'both layers' : 'Layer ' + 'AB'[+target]; }
    document.querySelectorAll('input[name="target"]').forEach(function (r) {
        r.addEventListener('change', function () {
            if (!r.checked) return;
            target = r.value;
            if (target !== 'both') selectTab(+target);   // show the layer the buttons now change
        });
    });

    var ACTIONS = {
        random: function () {
            if (target === 'both') randomize();
            else { var L = S.layers[+target]; randomLayer(L, true); L.on = true; }
            build(); upload(); save();
            document.getElementById('preset').value = '';
            status('Randomized ' + targetName() + '.');
        },
        colours: function () {
            targets().forEach(function (i) {
                var L = S.layers[i];
                // With both layers, an image layer keeps the image's colours; pick Layer A alone to change them
                if (!(target === 'both' && i === 0 && image && L.pattern === 'image')) randomColours(L);
            });
            build(); upload(); save();
            status('New colours for ' + targetName() + '.');
        },
        motion: function () {
            targets().forEach(function (i) { randomMotion(S.layers[i]); });
            build(); upload(); save();
            status('New motion for ' + targetName() + '.');
        },
        noimg: dropImage,
        play: function () { setPlaying(!playing); },
        png: savePng,
        video: recordVideo,
        copy: copySettings,
        full: function () {
            var st = document.getElementById('stage');
            if (document.fullscreenElement) document.exitFullscreen();
            else if (st.requestFullscreen) st.requestFullscreen();
        }
    };
    document.querySelectorAll('[data-act]').forEach(function (b) {
        b.addEventListener('click', function () { ACTIONS[b.getAttribute('data-act')](); });
    });
    document.getElementById('img-file').addEventListener('change', function (e) {
        useImage(e.target.files[0]);
        e.target.value = '';
    });
    document.addEventListener('keydown', function (e) {
        if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) return;
        if (e.key === 'r' || e.key === 'R') ACTIONS.random();
        else if (e.key === ' ') { e.preventDefault(); ACTIONS.play(); }
    });
    window.addEventListener('dragover', function (e) { e.preventDefault(); document.body.classList.add('is-dropping'); });
    window.addEventListener('dragleave', function (e) { if (!e.relatedTarget) document.body.classList.remove('is-dropping'); });
    window.addEventListener('drop', function (e) {
        e.preventDefault();
        document.body.classList.remove('is-dropping');
        if (e.dataTransfer && e.dataTransfer.files[0]) useImage(e.dataTransfer.files[0]);
    });

    /* ── Start ──────────────────────────────────────────────────────── */
    if (!load()) {
        var first = PRESETS[0];
        S = JSON.parse(JSON.stringify(Object.assign(defaults(), first.s)));
    }
    resize();
    build();
    if (!location.hash) document.getElementById('preset').value = '0';
    upload();
    requestAnimationFrame(frame);
})();
