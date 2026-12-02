/* ── Homepage background ───────────────────────────────────────────────
   A background made in the Background generator (experiments/backgrounds),
   drawn behind the whole page on a fixed canvas. SETTINGS is the
   generator's "Copy settings" output, pasted as is; LIGHT swaps in other
   colours for light mode. The section tabs and pages keep their own solid
   backgrounds, so this only shows around them.

   It renders at a low resolution (each pixel 2 screen pixels, at most 720
   across) and is scaled up with hard pixel edges, like the generator. It holds still
   while motion is off (the MOTION switch or the system setting), and it
   is faded in CSS (home-background.css) so the text over it stays easy
   to read. No WebGL 2: the page just keeps its plain background. */

(function () {
    'use strict';

    /* From the generator. Unused generator fields are simply ignored. */
    var SETTINGS = {
        pixels: 720, fps: 30, speed: 0.45, blend: 'interlace', mix: 0.5,   // speed: 1 in the generator; slowed for the homepage
        layers: [
            { on: false },
            // Dark mode: "close blues", the generator's blues (#09121b #1a5d9c #63a6e5 #abd2f7)
            // squeezed close together so the pattern reads as a texture
            { on: true, pattern: 'diagonal', n: 4, palette: ['#0d1520', '#122233', '#183048', '#1f3d5c'],
              scale: 68, angle: 0, bands: 1, soft: false, scrollX: 0, scrollY: 23,
              dist: 'wave', amp: 18, waves: 4, dspeed: 3.2, squash: 0.6,
              spin: 0, twist: 0, stir: 1.12, stirSpeed: 0.23 }
        ]
    };
    /* Light mode: the same pattern in four pale tints of the same blue, light to a little darker */
    var LIGHT = { palettes: [null, ['#f2f7fc', '#dce9f6', '#c3d9ef', '#a9c8e6']] };

    var PATTERNS = ['stripes', 'diagonal', 'checker', 'diamonds', 'rings', 'dots', 'zigzag', 'waves', 'weave', 'spiral', 'marble'];
    var DISTS = ['none', 'wave', 'interlaced', 'squash'];
    var BLENDS = ['average', 'add', 'multiply', 'screen', 'difference', 'interlace'];

    var canvas = document.createElement('canvas');
    canvas.id = 'home-bg';
    canvas.setAttribute('aria-hidden', 'true');
    var gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
    if (!gl) return;
    document.body.insertBefore(canvas, document.body.firstChild);

    /* The generator's shader, without the image layer */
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
        'uniform vec3 uPal[16];',   // 8 colours per layer
        'uniform vec2 uRes;',
        'uniform float uTime;',
        'uniform int uBlend;',
        'uniform float uMix;',
        'out vec4 fragColor;',
        'vec2 rot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }',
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
        'vec3 pal(int li, int i) { return uPal[li * 8 + i]; }',
        'vec3 layerColour(int li, vec2 p, float t) {',
        '    Layer L = uL[li];',
        '    float y = floor(p.y);',
        '    float s = L.amp * sin(L.freq * y + L.dspeed * t);',
        '    if (L.dist == 1) p.x += s;',
        '    else if (L.dist == 2) p.x += mod(y, 2.0) < 1.0 ? -s : s;',
        '    else if (L.dist == 3) p.y = (y - 0.5 * uRes.y) * L.squash + 0.5 * uRes.y + s;',
        '    vec2 c = p - 0.5 * uRes;',
        '    float r = length(c) / uRes.y;',
        '    c = rot(c, L.spin * t + L.twist * r);',
        '    c += L.scroll * t;',
        '    vec2 q = rot(c, L.angle) / L.scale;',
        '    if (L.stir > 0.0) {',
        '        float w = t * L.stirSpeed;',
        '        for (int k = 0; k < 4; k++) {',
        '            float fk = float(k);',
        '            q += L.stir * vec2(sin(q.y * (1.1 + 0.3 * fk) + w + fk * 1.7), cos(q.x * (0.9 + 0.25 * fk) - w * 0.8 + fk * 2.3));',
        '        }',
        '    }',
        '    float n = L.n;',
        '    float xi = fract(pat(L.pattern, q) * L.bands) * n;',
        '    if (L.soft == 1) {',
        '        float i0 = floor(xi);',
        '        return mix(pal(li, int(mod(i0, n))), pal(li, int(mod(i0 + 1.0, n))), smoothstep(0.0, 1.0, xi - i0));',
        '    }',
        '    return pal(li, int(mod(floor(xi), n)));',
        '}',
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
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, '#version 300 es\nin vec2 aPos;\nvoid main() { gl_Position = vec4(aPos, 0.0, 1.0); }'));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    function u(name) { return gl.getUniformLocation(prog, name); }
    function rgb(hex) { var v = parseInt(hex.slice(1), 16); return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; }
    function isLight() { return document.documentElement.classList.contains('light-mode'); }
    function motionOff() {
        return document.documentElement.classList.contains('reduce-motion') ||
            !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    /* Each background pixel is 2 screen (CSS) pixels, up to the generator's
       width, so the pattern is the same size on a phone as on a laptop; a
       phone just sees less of it. Waves are counted over the generator's
       16:9 preview height, so they keep their wavelength too. */
    var W = SETTINGS.pixels, H = 1, REF_H = SETTINGS.pixels * 9 / 16;
    function setColours() {
        var flat = [];
        [0, 1].forEach(function (li) {
            var L = SETTINGS.layers[li], p = (isLight() && LIGHT.palettes[li]) || L.palette || ['#000000'];
            for (var i = 0; i < 8; i++) flat = flat.concat(rgb(p[i % p.length]));
        });
        gl.uniform3fv(u('uPal'), new Float32Array(flat));
    }
    function setLayers() {
        gl.uniform1i(u('uBlend'), Math.max(0, BLENDS.indexOf(SETTINGS.blend)));
        gl.uniform1f(u('uMix'), SETTINGS.mix);
        SETTINGS.layers.forEach(function (L, i) {
            var k = 'uL[' + i + '].';
            gl.uniform1i(u(k + 'on'), L.on ? 1 : 0);
            if (!L.on) return;
            gl.uniform1i(u(k + 'pattern'), Math.max(0, PATTERNS.indexOf(L.pattern)));
            gl.uniform1i(u(k + 'dist'), Math.max(0, DISTS.indexOf(L.dist)));
            gl.uniform1i(u(k + 'soft'), L.soft ? 1 : 0);
            gl.uniform1f(u(k + 'scale'), Math.max(1, L.scale));
            gl.uniform1f(u(k + 'angle'), (L.angle || 0) * Math.PI / 180);
            gl.uniform1f(u(k + 'bands'), L.bands || 1);
            gl.uniform1f(u(k + 'n'), Math.min(8, L.n));
            gl.uniform2f(u(k + 'scroll'), L.scrollX || 0, L.scrollY || 0);
            gl.uniform1f(u(k + 'amp'), L.amp || 0);
            gl.uniform1f(u(k + 'freq'), 2 * Math.PI * (L.waves || 0) / REF_H);
            gl.uniform1f(u(k + 'dspeed'), L.dspeed || 0);
            gl.uniform1f(u(k + 'squash'), L.squash || 1);
            gl.uniform1f(u(k + 'spin'), L.spin || 0);
            gl.uniform1f(u(k + 'twist'), L.twist || 0);
            gl.uniform1f(u(k + 'stir'), L.stir || 0);
            gl.uniform1f(u(k + 'stirSpeed'), L.stirSpeed || 0);
        });
    }
    function resize() {
        W = Math.max(120, Math.min(SETTINGS.pixels, Math.ceil(innerWidth / 2)));
        H = Math.max(1, Math.round(W * innerHeight / Math.max(1, innerWidth)));
        canvas.width = W; canvas.height = H;
        gl.viewport(0, 0, W, H);
        gl.uniform2f(u('uRes'), W, H);
        draw();
    }

    var t = 0, last = performance.now(), shown = -1, running = false;
    function draw() {
        var tt = SETTINGS.fps ? Math.floor(t * SETTINGS.fps) / SETTINGS.fps : t;
        gl.uniform1f(u('uTime'), tt);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        shown = tt;
    }
    function frame(now) {
        if (!running) return;
        t += Math.min(0.1, (now - last) / 1000) * (SETTINGS.speed || 1);
        last = now;
        var tt = SETTINGS.fps ? Math.floor(t * SETTINGS.fps) / SETTINGS.fps : t;
        if (tt !== shown) draw();   // at 30 fps, only redraw when the frame changes
        requestAnimationFrame(frame);
    }
    var frozen = false;   // held still on purpose (see HomeBackground below)
    function setRunning() {
        var on = !motionOff() && !frozen;
        if (on === running) return;
        running = on;
        if (on) { last = performance.now(); requestAnimationFrame(frame); }
    }

    setColours();
    setLayers();
    resize();
    setRunning();
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(resize, 120); });
    document.addEventListener('themechange', function () { setColours(); draw(); });
    document.addEventListener('motionchange', setRunning);
    if (window.matchMedia) {
        var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
        if (mq.addEventListener) mq.addEventListener('change', setRunning);
    }

    /* For trying variations from the browser console: change SETTINGS or
       LIGHT, then call HomeBackground.refresh(); freeze(true) holds it still. */
    window.HomeBackground = {
        settings: SETTINGS, light: LIGHT,
        refresh: function () { setColours(); setLayers(); resize(); },
        freeze: function (on) { frozen = !!on; setRunning(); }
    };
})();
