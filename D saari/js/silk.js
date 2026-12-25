/* One recipe for silk, used by every scene, so the whole page is lit by one lamp.
   A single hidden WebGL canvas draws the cloth and copies it into the visible canvases. */
(function () {
  const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const HEAD = `precision highp float;
uniform vec2 R;uniform float T;uniform sampler2D tex;
float hash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec3 zari(float facing,vec2 q){float l=pow(clamp(facing,0.,1.),9.);
vec3 g=mix(vec3(.40,.23,.06),vec3(1.,.80,.42),l);return g*(.92+.14*noise(q*vec2(90.,420.)));}
float ln(float x,float c,float w,float e){return smoothstep(w+e,w-e*.2,abs(x-c));}
float flower(vec2 f,float r,float n,float e){float a=atan(f.y,f.x),l=length(f);
float p=r*(.62+.38*abs(cos(a*n*.5)));float o=smoothstep(e,-e,l-p);
float gap=smoothstep(e,-e,abs(l-r*.36)-r*.07);return max(o-gap,0.);}
float drop(vec2 f,float s,float e){f/=s;e/=s;f.x-=.55*max(f.y,0.)*max(f.y,0.)*2.2;
float y=(f.y+.42)/.95;float w=y<0.||y>1.?-1.:.36*sqrt(sin(3.1416*pow(y,.62)))*(1.-.35*y);
return smoothstep(-e,e,w-abs(f.x));}
float buta(vec2 f,float s,float e){float o=drop(f,s,e),i=drop(f*1.42+vec2(0.,.02)*s,s,e*1.4),c=drop(f*2.3+vec2(0.,.05)*s,s,e*2.);return max(o-i,0.)+c;}
float motif(float id,vec2 q,float e){
if(id<.5)return 0.;
if(id<1.5){vec2 c=q*5.;float r=floor(c.y);c.x+=mod(r,2.)*.5;vec2 f=fract(c)-.5;if(mod(r,2.)>.5)f.x=-f.x;return buta(f,.62,e*5.);}
if(id<2.5){vec2 c=q*7.;vec2 f=fract(c)-.5;float l=max(ln(f.x,.0,.022,e*7.),ln(f.y,.0,.022,e*7.));l=max(l,.55*max(ln(f.x,.09,.01,e*7.),ln(f.y,.09,.01,e*7.)));vec2 g=fract(c+.5)-.5;return max(l,flower(fract(c)-.5+vec2(.5)*sign(-(fract(c)-.5)),.13,6.,e*7.));}
if(id<3.5){float f=fract(q.x*9.)-.5;return max(ln(f,0.,.07,e*9.),max(ln(f,.17,.015,e*9.),ln(f,-.17,.015,e*9.)));}
if(id<4.5){vec2 c=q*4.6;vec2 d=vec2(c.x+c.y,c.x-c.y);vec2 f=fract(d)-.5;float w=.035;
float l=max(ln(abs(f.x),.5,w,e*7.),ln(abs(f.y),.5,w,e*7.));return max(l,flower(vec2(f.x+f.y,f.x-f.y)*.6,.2,8.,e*5.));}
if(id<5.5){vec2 c=q*9.;c.x+=mod(floor(c.y),2.)*.5;vec2 f=fract(c)-.5;return smoothstep(e*9.,-e*9.,length(f)-.13);}
if(id<6.5){vec2 c=q*4.;c.x+=mod(floor(c.y),2.)*.5;vec2 f=fract(c)-.5;return max(flower(f,.27,8.,e*4.),ln(length(f),.34,.012,e*4.));}
vec2 c=q*8.;float z=abs(fract(c.x)-.5);float f=fract(c.y+z*1.2)-.5;return max(ln(f,0.,.07,e*9.),ln(f,.22,.02,e*9.));}
`;
  const CLOTH = HEAD + `
uniform vec3 A0,B0,C0,A1,B1,C1;uniform vec2 M;uniform float split,scale,fold,freq,border,open,rot,fan,useTex,rev,light,seed,quiet;
uniform vec3 P;
vec2 X(vec2 p){float as=R.x/R.y;
if(fan>0.){p.x=(p.x-as*.5)/mix(1.,mix(1.,.42,smoothstep(0.,1.,p.y)),fan)+as*.5;}
if(rot!=0.){float c=cos(rot),s=sin(rot);vec2 o=vec2(as*.5,.5);p-=o;p=vec2(c*p.x-s*p.y,s*p.x+c*p.y)+o;}
return p;}
float edge(float y){float d=y-.42;return 1.-open*(.80-.30*smoothstep(0.,.6,abs(d))*step(0.,d)-.16*smoothstep(0.,.42,-d));}
float line(float y){return split+.06*sin(y*3.+1.)+.03*sin(y*7.+T);}
float H(vec2 p){vec2 w=X(p);float k=1.;
if(open>0.){float e=edge(p.y);w.x/=max(e,.05);k=1.+open*.35;}
float ph=w.x*freq+seed+.55*sin(w.y*2.1+T*.35+seed)+.9*sin(w.x*1.7+1.+seed);
float h=sin(ph)*.6+sin(ph*1.73+1.3+T*.25+w.y*.8)*.26+sin(ph*.43-T*.2)*.36;
h*=fold*k*(1.-.28*w.y);
h+=.18*fold*sin(w.y*5.+w.x*3.+T*.5);
vec2 d=p-P.xy;h-=P.z*1.5*exp(-dot(d,d)*16.);
if(split>-5.){float r=(p.x-line(p.y))*7.;h+=2.6*exp(-r*r);}
return h*.045;}
void main(){vec2 p=gl_FragCoord.xy/R.y;float as=R.x/R.y,e=1.3/R.y;
float a=1.;if(open>0.){float ed=edge(p.y);a=smoothstep(ed+.012,ed-.004,p.x/as);if(a<=0.){gl_FragColor=vec4(0.);return;}}
float h=H(p);vec2 g=vec2(H(p+vec2(.0025,0))-h,H(p+vec2(0,.0025))-h)/.0025;
vec3 N=normalize(vec3(-g*1.35,1.));
vec2 q=X(p);if(open>0.)q.x/=max(edge(p.y),.05);
q+=g*.055;
bool nw=split>-5.&&p.x>line(p.y);
vec3 A=nw?A1:A0,B=nw?B1:B0,C=nw?C1:C0;float id=nw?M.y:M.x;
float qu=quiet>1.5?smoothstep(.74,.62,p.y):quiet>.5?smoothstep(.50,.60,p.x/as):1.;
float es=e*scale*(1.+length(g)*.8);vec2 s=q*scale;
float gold=motif(id,s,es)*mix(.16,1.,qu);
vec3 warp=A,weft=B;
if(border>0.){float v=q.y/border;float bx=q.x/border;float be=e/border*(1.+length(g));
float tri=1.+.34*(1.-abs(fract(bx*3.2)-.5)*2.);
if(v<1.36)gold*=step(1.36,v);
if(v<tri){warp=C;weft=mix(C,B,.35);gold=smoothstep(be*3.,0.,tri-v-.035)*step(.99,v);
gold=max(gold,smoothstep(be*2.,-be*2.,abs(v-(1.+(tri-1.)*.42))-.045)*step(1.,v)*step(1.14,tri));
gold=max(gold,max(ln(v,.965,.022,be),max(ln(v,.90,.012,be),max(ln(v,.10,.03,be),ln(v,.03,.018,be)))));
gold=max(gold,max(ln(v,.52,.010,be),ln(v,.17,.010,be)));
if(v>.52&&v<.90){vec2 f=vec2(fract(bx*2.6)-.5,(v-.70)*2.6);gold=max(gold,buta(f/1.,.80,be*2.6));}
if(v>.17&&v<.52){vec2 f=vec2(fract(bx*3.4)-.5,(v-.345)*3.4);gold=max(gold,flower(f,.42,8.,be*3.4));}
}}
vec3 L=normalize(vec3(-.42,.45,.78)),Hv=normalize(L+vec3(0,0,1));
float nl=max(dot(N,L),0.),nh=max(dot(N,Hv),0.);
float m=smoothstep(-.42,.42,N.x+.15*N.y);
vec3 base=mix(warp,weft,m);
float ao=smoothstep(-.055,.035,h);
float sl=noise(q*vec2(520.,16.))*.5+noise(q*vec2(14.,560.))*.5;
vec3 col=base*(.22+.95*nl*nl)*(.55+.45*ao)*(.93+.14*sl);
col+=mix(base,vec3(1.),.30)*pow(nh,26.)*.34*(.7+.6*sl)+base*pow(nh,6.)*.22;
vec3 gd=zari(nh,q)*(.45+.55*ao)*(.7+.5*nl);
col=mix(col,gd,clamp(gold,0.,1.)*.93);
if(useTex>.5){vec2 tc=vec2(q.x/as,q.y);float t=texture2D(tex,tc).a,sh=texture2D(tex,tc+vec2(-.004/as,.006)).a,up=texture2D(tex,tc+vec2(.0022/as,-.003)).a;
float rv=smoothstep(rev+.01,rev-.01,tc.x+.02*noise(tc*60.));t*=rv;sh*=rv;up*=rv;
col*=1.-.55*sh*(1.-t);
float st=.5+.5*sin((q.x*.55+q.y)*R.y*.55);
vec3 tg=mix(vec3(.80,.55,.20),vec3(1.,.90,.64),clamp(pow(nh,5.)*.8+.25*(t-up)+.18*st,0.,1.));
col=mix(col,tg*(.62+.42*nl),t);}
if(split>-5.){float r=(p.x-line(p.y));col*=1.-.45*exp(-pow((r-.13)*11.,2.));}
if(open>0.){col*=.55+.45*smoothstep(0.,.10,(edge(p.y)-p.x/as)+.05);}
col*=light;gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(.92))*a,a);}`;
  const RIBBON = HEAD + `
uniform float pos,glow,enter;uniform vec3 A0,B0;
void main(){vec2 p=gl_FragCoord.xy/R.y;float as=R.x/R.y;float X=(p.x/as-.5)*2.;float y=p.y-.5;
float h0=min(.33,as*.56);float px=(p.x-.5*as);
float hh=h0*(.42+.58*exp(-X*X*1.5));
float c=.02+.10*sin(X*2.6+T*.22)*abs(X)+.10*X*X*sign(X);
vec3 bg=mix(vec3(.050,.016,.022),vec3(.17,.035,.045),exp(-dot(vec2(X*.8,y*2.),vec2(X*.8,y*2.))*1.5));
float fl=smoothstep(-.30,-.5,y);bg=mix(bg,vec3(.10,.028,.03),fl*.6);
float dust=step(.9985,hash(floor(gl_FragCoord.xy/2.)+floor(T*.0)));bg+=dust*vec3(.35,.22,.1)*.5;
float wob=.012*sin(px*9.+pos*5.+T*.8);float v=(y-c-wob)/hh;
float u=pos+px/(2.*h0*.74)*(1.+.42*X*X);
float e=1.6/(R.y*hh);
float in1=smoothstep(1.+e,1.-e,abs(v))*step(X*.5+.5,enter+.02*sin(y*20.));
float slope=.5*cos(u*4.4+1.)*(.25+.75*smoothstep(.12,.7,abs(X)))+.35*sin(u*9.7+T*.4)*smoothstep(.2,.8,abs(X));
vec3 N=normalize(vec3(-slope,-.18*v,1.));vec3 L=normalize(vec3(-.3,.45,.8));float nl=max(dot(N,L),0.),nh=max(dot(N,normalize(L+vec3(0,0,1))),0.);
vec3 base=mix(A0,B0,smoothstep(-.4,.4,N.x));
vec3 col=base*(.2+.9*nl*nl)+base*pow(nh,8.)*.35+vec3(1.,.8,.7)*pow(nh,40.)*.14;
vec2 q=vec2(u*1.5,v);float gold=0.;float av=abs(v);
gold=max(ln(av,.965,.010,e),max(ln(av,.93,.005,e),ln(av,.80,.007,e)));
gold=max(gold,flower(vec2(fract(u*9.)-.5,(av-.865)*6.),.36,8.,e*6.)*step(.80,av)*step(av,.93));
float i=mod(floor(u),10.);float f=fract(u);vec2 pn=vec2((f-.07)/.86,(v+.76)/1.52);
if(pn.x>0.&&pn.x<1.&&pn.y>0.&&pn.y<1.){vec2 at=vec2((mod(i,5.)+clamp(pn.x,.01,.99))/5.,(1.-floor(i/5.)+clamp(pn.y,.01,.99))/2.);
vec3 im=texture2D(tex,at).rgb;float mid=exp(-pow((u-floor(pos)-.5+ (floor(pos)-floor(u)))*2.,2.)*0.)*step(abs(floor(u)-floor(pos)),.1);
col=im*(.30+.55*nl+.42*glow*mid)*(.94+.1*noise(vec2(u*300.,v*300.)));
float b=min(min(pn.x,1.-pn.x)*.8,min(pn.y,1.-pn.y)*1.1);gold=max(ln(b,.022,.006,.004),ln(b,.036,.002,.003));}
else gold=max(gold,motif(5.,vec2(u*1.3,v*.9),e)*step(av,.77)*.0);
col=mix(col,zari(nh,q*.4)*(.5+.6*nl),clamp(gold,0.,1.));
col*=.45+.55*exp(-X*X*1.1);
float sh=exp(-pow((y-c+hh+.05)*14.,2.))*.5*step(v,-1.);bg*=1.-sh;
gl_FragColor=vec4(mix(bg,pow(col,vec3(.92)),in1),1.);}`;

  const gc = document.createElement('canvas');
  let gl = null, progs = {}, texs = new Map(), maxSize = 2048;
  function build(src) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, src]]) {
      const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o));
      gl.attachShader(p, o);
    }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; }
    return { p, u };
  }
  function start() {
    try {
      gl = gc.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
      if (!gl) return;
      progs = { cloth: build(CLOTH), ribbon: build(RIBBON) }; texs = new Map();
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      maxSize = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    } catch (e) { console.warn('Silk falls back to plain colour:', e.message); gl = null; }
  }
  gc.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; });
  gc.addEventListener('webglcontextrestored', start);
  start();

  const hex = {}, rgb = h => hex[h] || (hex[h] = [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 1.25)));
  function bindTex(src) {
    let t = texs.get(src);
    gl.activeTexture(gl.TEXTURE0);
    if (!t) {
      t = gl.createTexture(); texs.set(src, t); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    } else gl.bindTexture(gl.TEXTURE_2D, t);
  }
  function run(name, ctx, w, h, vals, tex, dx, dy) {
    w = Math.max(2, Math.min(maxSize, Math.round(w))); h = Math.max(2, Math.min(maxSize, Math.round(h)));
    if (gc.width < w) gc.width = w; if (gc.height < h) gc.height = h;
    const { p, u } = progs[name]; gl.useProgram(p); gl.viewport(0, 0, w, h);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    vals.R = [w, h];
    for (const k in u) { const v = vals[k], [l, t] = u[k]; if (v === undefined) continue;
      if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); }
    if (tex) bindTex(tex);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.drawImage(gc, 0, gc.height - h, w, h, dx || 0, dy || 0, w, h);
  }
  D.silk = {
    get live() { return !!gl; },
    /* o: s (silk), s2, split, t, fold, freq, scale, border, ptr, open, rot, fan, tex, rev, light */
    draw(ctx, w, h, o) {
      const s = o.s, n = o.s2 || s;
      if (!gl) {
        const g = ctx.createLinearGradient(0, 0, w, 0), op = o.open ? 1 - o.open * .75 : 1;
        for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, i % 2 ? s.a : s.b);
        ctx.fillStyle = g; ctx.fillRect(0, 0, w * op, h);
        if (o.border) { ctx.fillStyle = s.c; ctx.fillRect(0, h * (1 - o.border), w * op, h * o.border); ctx.fillStyle = '#d6a64a'; ctx.fillRect(0, h * (1 - o.border), w * op, 3); }
        if (o.tex) ctx.drawImage(o.tex, 0, 0, w, h);
        return;
      }
      run('cloth', ctx, w, h, {
        T: o.t || 0, A0: rgb(s.a), B0: rgb(s.b), C0: rgb(s.c), A1: rgb(n.a), B1: rgb(n.b), C1: rgb(n.c), M: [s.m, n.m],
        split: o.split === undefined ? -9 : o.split, scale: o.scale || 1, fold: o.fold === undefined ? 1 : o.fold, freq: o.freq || 12,
        border: o.border || 0, open: o.open || 0, rot: o.rot || 0, fan: o.fan || 0, useTex: o.tex ? 1 : 0, rev: o.rev === undefined ? 2 : o.rev,
        light: o.light || 1.12, seed: o.seed || 0, quiet: o.quiet || 0, P: o.ptr || [0, 0, 0]
      }, o.tex);
    },
    ribbon(ctx, w, h, o) {
      if (!gl) return false;
      run('ribbon', ctx, w, h, { T: o.t, pos: o.pos, glow: o.glow, enter: o.enter, A0: rgb(o.s.a), B0: rgb(o.s.b) }, o.tex);
      return true;
    },
    forget(src) { const t = texs.get(src); if (t && gl) gl.deleteTexture(t); texs.delete(src); },
    /* a still piece of cloth as its own canvas */
    piece(w, h, o) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); this.draw(c.getContext('2d'), c.width, c.height, o); return c; },
    thumb(s) { return s._th || (s._th = this.piece(120, 150, { s, freq: 9, fold: .7, scale: 1, border: .26 }).toDataURL('image/jpeg', .85)); }
  };
})();
