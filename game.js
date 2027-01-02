/**
 * Mix a color of the painting yourself. The paint is a small WebGL simulation: color and
 * thickness live in a texture, a brush drags them along, and light falls on the ridges.
 * mixes.bin holds the finished color of every mix of the five paints, calculated with the app.
 */
const PAINTS = [['Titanium White', '#F5F3EE', 10], ['Yellow Ochre', '#C49A24', 4], ['Cadmium Red Light', '#D93526', 4], ['Burnt Sienna', '#8A3C18', 4], ['French Ultramarine', '#1E22AA', 4]];
// A color of the painting, and a mix that makes it
const GOALS = [['Lips', '#b0553e', [1, 0, 1, 3, 0], '38% 55.6%'], ['Cheek', '#e4b59b', [7, 1, 0, 1, 0], '43% 43%'], ['Headscarf', '#618dad', [4, 1, 0, 0, 4], '51% 24.5%'], ['Jacket', '#938566', [3, 4, 1, 0, 1], '51% 78.5%']];
const W = 900, H = 640;
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

// How different two colors look (CIEDE2000)
function lab([r, g, b]) {
    const l = [r, g, b].map(v => (v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92));
    const f = v => (v > 0.008856 ? Math.cbrt(v) : (903.3 * v + 16) / 116);
    const x = f((0.4124564 * l[0] + 0.3575761 * l[1] + 0.1804375 * l[2]) / 0.95047), y = f(0.2126729 * l[0] + 0.7151522 * l[1] + 0.072175 * l[2]), z = f((0.0193339 * l[0] + 0.119192 * l[1] + 0.9503041 * l[2]) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export function difference(p, q) {
    const [L1, a1, b1] = lab(p), [L2, a2, b2] = lab(q), rad = Math.PI / 180;
    const c = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2, g = 0.5 * (1 - Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7)));
    const A1 = a1 * (1 + g), A2 = a2 * (1 + g), C1 = Math.hypot(A1, b1), C2 = Math.hypot(A2, b2);
    const h = (a, b) => (a || b ? (Math.atan2(b, a) / rad + 360) % 360 : 0), h1 = h(A1, b1), h2 = h(A2, b2);
    let dh = C1 * C2 ? h2 - h1 : 0; if (dh > 180) dh -= 360; if (dh < -180) dh += 360;
    const dH = 2 * Math.sqrt(C1 * C2) * Math.sin(dh / 2 * rad), L = (L1 + L2) / 2, C = (C1 + C2) / 2;
    let hm = h1 + h2; if (C1 * C2) hm = Math.abs(h1 - h2) > 180 ? (hm + 360) / 2 : hm / 2; hm %= 360;
    const T = 1 - 0.17 * Math.cos((hm - 30) * rad) + 0.24 * Math.cos(2 * hm * rad) + 0.32 * Math.cos((3 * hm + 6) * rad) - 0.2 * Math.cos((4 * hm - 63) * rad);
    const SL = 1 + 0.015 * (L - 50) ** 2 / Math.sqrt(20 + (L - 50) ** 2), SC = 1 + 0.045 * C, SH = 1 + 0.015 * C * T;
    const RT = -2 * Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7)) * Math.sin(60 * rad * Math.exp(-(((hm - 275) / 25) ** 2)));
    return Math.sqrt(((L2 - L1) / SL) ** 2 + ((C2 - C1) / SC) ** 2 + (dH / SH) ** 2 + RT * (C2 - C1) / SC * dH / SH);
}

const VERT = '#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const HEAD = '#version 300 es\nprecision highp float;in vec2 uv;out vec4 o;uniform sampler2D tex;uniform vec2 size;';
// Color in rgb, thickness in a. Thickness below 1 at the rim, ridges on top.
const SMEAR = HEAD + `uniform vec2 from;uniform vec2 to;uniform float r;uniform vec3 mixc;uniform float rate;
void main(){vec2 p=uv*size;vec2 d=to-from;float l=max(length(d),.001);vec2 n=d/l;float t=clamp(dot(p-from,n),0.,l);vec2 q=p-(from+n*t);float s=dot(q,vec2(-n.y,n.x));
float k=exp(-pow(length(q)/r,4.));float hair=.5+.5*sin(s*.42+sin(s*.13)*2.);float pull=k*(.72+.28*hair);
vec4 here=texture(tex,uv),back=texture(tex,(p-d*pull*1.05)/size);vec4 c=back;
if(back.a<.02)c.rgb=here.rgb;if(here.a>.02&&back.a>.02)c.rgb=mix(here.rgb,back.rgb,.9);
float body=smoothstep(.0,.25,back.a);c.a=max(back.a,here.a*(1.-k*.25));c.a+=body*k*(hair-.5)*.115*min(l/r*3.,1.);c.a=mix(c.a,clamp(c.a,0.,1.5),1.);
c.rgb=mix(c.rgb,mixc,k*rate);o=mix(here,c,step(.004,k));}`;
const STAMP = HEAD + `uniform vec2 at;uniform float r;uniform float seed;uniform vec3 color;
void main(){vec2 q=uv*size-at;float a=atan(q.y,q.x);float e=r*(1.+.07*sin(2.*a+seed*1.7)+.05*sin(3.*a+seed*2.9)+.02*sin(7.*a+seed));float d=length(q)/e;vec4 c=texture(tex,uv);
float k=smoothstep(1.,.965,d);float h=.62+.5*sqrt(max(0.,1.-pow(min(d,1.),3.)))+.04*sin(q.x*.06+q.y*.04+seed);o=vec4(mix(c.rgb,color,k),mix(c.a,max(h,c.a*.7+.2),k));}`;
const TINT = HEAD + 'uniform vec3 mixc;uniform float k;void main(){vec4 c=texture(tex,uv);o=vec4(mix(c.rgb,mixc,k),c.a);}';
const SHOW = HEAD + `uniform vec3 ground;uniform float ease;
float h(vec2 d){return texture(tex,uv+d/size).a;}
void main(){vec4 c=texture(tex,uv);float e=1.3;vec2 g=vec2(h(vec2(e,0.))-h(vec2(-e,0.)),h(vec2(0.,e))-h(vec2(0.,-e)))*7.;
g+=.35*vec2(h(vec2(4.,0.))-h(vec2(-4.,0.)),h(vec2(0.,4.))-h(vec2(0.,-4.)))*5.;vec3 n=normalize(vec3(-g,1.25));vec3 l=normalize(vec3(-.5,.65,.95));
float diff=dot(n,l)/l.z;vec3 v=normalize(l+vec3(0.,0.,1.));float s=pow(max(dot(n,v),0.),60.);float a=smoothstep(.18,.4,c.a);
vec3 col=c.rgb*clamp(.42+.58*diff,.35,1.25)+s*.38*a;
float shade=0.;for(int i=1;i<6;i++){shade+=smoothstep(.1,.6,texture(tex,uv+vec2(-2.4,3.4)*float(i)/size).a);}
vec3 back=ground*(1.-.34*shade/5.);vec2 b=min(uv,1.-uv)*size;float edge=1.;o=vec4(mix(back,col,a),edge);}`;

function wetPaint(canvas) {
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: false, antialias: false });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
    gl.getExtension('OES_texture_float_linear');
    const make = frag => {
        const p = gl.createProgram();
        [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]].forEach(([type, src]) => {
            const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
            if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
            gl.attachShader(p, s);
        });
        gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
        return p;
    };
    const prog = { smear: make(SMEAR), stamp: make(STAMP), tint: make(TINT), show: make(SHOW) };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const layer = () => {
        const t = gl.createTexture(), f = gl.createFramebuffer();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.HALF_FLOAT, null);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        return { t, f };
    };
    let a = layer(), b = layer();
    const draw = (name, set, toScreen) => {
        const p = prog[name];
        gl.useProgram(p);
        gl.bindFramebuffer(gl.FRAMEBUFFER, toScreen ? null : b.f);
        gl.viewport(0, 0, toScreen ? canvas.width : W, toScreen ? canvas.height : H);
        gl.bindTexture(gl.TEXTURE_2D, a.t);
        gl.uniform2f(gl.getUniformLocation(p, 'size'), W, H);
        for (const [k, v] of Object.entries(set)) { const u = gl.getUniformLocation(p, k); if (Array.isArray(v)) gl[`uniform${v.length}f`](u, ...v); else gl.uniform1f(u, v); }
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (!toScreen) [a, b] = [b, a];
    };
    const clear = () => [a, b].forEach(l => { gl.bindFramebuffer(gl.FRAMEBUFFER, l.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); });
    clear();
    return { draw, clear };
}

export async function startGame(section, calm) {
    const canvas = section.querySelector('canvas'), tubes = section.querySelector('.tubes'), goals = section.querySelector('.goals');
    const score = section.querySelector('.result b'), word = section.querySelector('.result span');
    const wet = wetPaint(canvas);
    if (!wet) { section.querySelector('.table-top').hidden = true; return; }
    const table = new Uint8Array(await (await fetch('/media/mixes.bin')).arrayBuffer());
    const mixOf = n => { let i = 0; n.forEach((v, k) => { i = i * (PAINTS[k][2] + 1) + v; }); return [...table.subarray(i * 3, i * 3 + 3)].map(v => v / 255); };

    let parts = [0, 0, 0, 0, 0], goal = 0, mix = [0, 0, 0], progress = 1, drops = [], auto = null, last = null, idle = 0, dirty = true, reach = 0, touched = false, demo = null;
    const ground = () => rgb(GOALS[goal][1]);
    const total = () => parts.reduce((a, b) => a + b);
    const radius = () => Math.min(H * 0.44, 96 + 52 * Math.sqrt(total()));
    const say = (n, text) => { score.textContent = n; word.textContent = text; };

    function judge() {
        const d = difference(mix, ground()), points = Math.max(0, Math.round(100 - 4 * d));
        const [l, a, b] = lab(mix).map((v, i) => v - lab(ground())[i]);
        const most = [[Math.abs(l), l > 0 ? 'Too light' : 'Too dark'], [Math.abs(a), a > 0 ? 'Too red' : 'Not red enough'], [Math.abs(b), b > 0 ? 'Too yellow' : 'Too blue']].sort((x, y) => y[0] - x[0])[0][1];
        say(points, points >= 95 ? 'Perfect match!' : points >= 80 ? `Close. ${most}.` : `${most}.`);
    }
    function add(k) {
        if (parts[k] >= PAINTS[k][2]) { word.textContent = 'That is enough of this one'; return; }
        parts[k]++;
        mix = mixOf(parts);
        const first = total() === 1, angle = Math.random() * 6.3, far = first ? 0 : radius() * 0.45;
        drops.push({ x: W / 2 + Math.cos(angle) * far * 1.25, y: H / 2 + Math.sin(angle) * far, r: first ? 122 : 84, seed: Math.random() * 9, color: rgb(PAINTS[k][1]), t: 0 });
        progress = first ? 1 : 0;
        reach = radius(); idle = 0; dirty = true;
        canvas.classList.toggle('wet', !first);
        if (first) judge(); else say('', 'Now stir it');
        paintTubes();
    }
    function smear(x0, y0, x1, y1, by) {
        const moved = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(1, Math.ceil(moved / 16));
        for (let i = 0; i < steps; i++) {
            const at = t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
            wet.draw('smear', { from: at(i / steps), to: at((i + 1) / steps), r: 62, mixc: mix, rate: progress < 1 ? 0.03 + progress * 0.12 : 0 });
        }
        dirty = true;
        if (progress >= 1) return;
        const touching = Math.hypot((x1 - W / 2) / 1.3, y1 - H / 2) < reach + 50;
        progress = by ?? Math.min(1, progress + (touching ? moved / 3000 : 0));
        if (progress > 0.45) wet.draw('tint', { mixc: mix, k: ((progress - 0.45) / 0.55) ** 3 * 0.25 });
        if (progress >= 1) { wet.draw('tint', { mixc: mix, k: 1 }); canvas.classList.remove('wet'); judge(); demo?.(); }
    }
    const stir = () => { if (progress < 1 && !auto) auto = { t: 0 }; };
    function reset() { parts = [0, 0, 0, 0, 0]; progress = 1; drops = []; auto = null; demo = null; wet.clear(); dirty = true; canvas.classList.remove('wet'); say(0, 'Squeeze out some paint'); paintTubes(); }
    function choose(i) {
        goal = i;
        [...goals.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
        section.style.setProperty('--goal', GOALS[i][1]);
        section.style.setProperty('--goal-ink', lab(ground())[0] > 50 ? '#14130f' : '#ffffff');
        reset();
    }
    async function teach() {
        reset();
        const mine = demo = () => {};
        for (const [k, n] of GOALS[goal][2].entries()) for (let i = 0; i < n; i++) { if (demo !== mine) return; add(k); await new Promise(r => setTimeout(r, 230)); }
        if (demo === mine) setTimeout(stir, 350);
    }

    goals.replaceChildren(...GOALS.map(([name, , , at], i) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<i style="--at:${at}"></i>${name}`; b.onclick = () => { touched = true; choose(i); }; return b; }));
    tubes.replaceChildren(...PAINTS.map(([name, hex], k) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.innerHTML = `<svg class="tube" viewBox="0 0 46 92" aria-hidden="true"><path d="M17 0h12v9H17z" fill="#2a2a2e"/><path d="M15 9h16l3 9H12z" fill="#b9bcc4"/><path d="M12 18h22l5 66H7z" fill="#e4e6eb"/><path d="M12 18h7l-3 66H7z" fill="#fff" opacity=".7"/><path d="M10.4 40h25.2l2 27H8.400z" fill="${hex}"/><path d="M5 84h36v6H5z" fill="#c3c6ce"/></svg><span>${name}</span><b></b>`;
        b.onclick = () => { touched = true; demo = null; auto = null; add(k); };
        return b;
    }));
    function paintTubes() { [...tubes.children].forEach((b, k) => { const n = b.querySelector('b'); n.classList.toggle('some', parts[k] > 0); if (parts[k]) n.textContent = parts[k]; }); }
    section.querySelector('#stir').onclick = () => { touched = true; stir(); };
    section.querySelector('#clear').onclick = () => { touched = true; reset(); };
    section.querySelector('#hint').onclick = () => { touched = true; teach(); };

    const place = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (1 - (e.clientY - r.top) / r.height) * H]; };
    canvas.addEventListener('pointerdown', e => { touched = true; auto = null; last = place(e); canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (!last) return; const p = place(e); if (total()) smear(...last, ...p); last = p; idle = 0; });
    ['pointerup', 'pointercancel'].forEach(n => canvas.addEventListener(n, () => { last = null; }));

    let visible = false, then = 0;
    function frame(now) {
        if (!visible) return;
        const dt = Math.min(0.05, (now - then) / 1000); then = now;
        drops = drops.filter(d => {
            d.t = Math.min(1, d.t + dt / 0.28);
            wet.draw('stamp', { at: [d.x, d.y], r: d.r * (0.3 + 0.7 * d.t * (2 - d.t)), seed: d.seed, color: d.color });
            dirty = true;
            return d.t < 1;
        });
        if (auto && !drops.length) {
            const path = t => { const a = t * 6.283 * 6.5 + 0.6, r = reach * (0.49 - 0.44 * Math.cos(t * 6.283 * 3.5)); return [W / 2 + Math.cos(a) * r * 1.2, H / 2 + Math.sin(a) * r]; };
            const t0 = auto.t, t1 = Math.min(1, t0 + dt / (calm ? 0.4 : 2.6)), n = Math.ceil((t1 - t0) * 260);
            auto.t = t1;
            for (let i = 1; i <= n && auto; i++) { const u = t0 + (t1 - t0) * i / n; smear(...path(t0 + (t1 - t0) * (i - 1) / n), ...path(u), Math.max(progress, u)); }
            if (t1 >= 1) auto = null;
        } else if (progress < 1 && !last && !drops.length) { idle += dt; if (idle > 2.8) stir(); }
        if (dirty) { wet.draw('show', { ground: ground() }, true); dirty = false; }
        requestAnimationFrame(frame);
    }
    // Shows how it works once, until someone joins in
    new IntersectionObserver(([e]) => {
        const was = visible;
        visible = e.isIntersecting;
        if (visible && !was) { then = performance.now(); dirty = true; requestAnimationFrame(frame); }
        if (visible && !touched && !calm && !total()) setTimeout(() => { if (!touched && visible && !total()) teach(); }, 900);
    }, { threshold: 0.35 }).observe(canvas);
    const fit = () => { const r = canvas.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(r.width * k); canvas.height = Math.round(r.height * k); dirty = true; };
    new ResizeObserver(fit).observe(canvas);
    choose(0);
}
