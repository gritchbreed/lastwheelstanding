import * as T from "three";
import { camera, scene, sky, dressCourse, cheerFans } from "./scene";
import { backdrop } from "./paper";
import type { Race } from "./race";

const styles = ["Classic", "Cardboard", "Comic", "Sketch"] as const;
const key = "lws.art";
const frag = `
 uniform sampler2D frame;
 uniform vec2 px;
 uniform float wear,hit,panic;
 uniform int mode;
 varying vec2 uv0;
 float hash(vec2 p){
   vec3 p3=fract(vec3(p.xyx)*.1031);
   p3+=dot(p3,p3.yzx+33.33);
   return fract((p3.x+p3.y)*p3.z);
 }
 vec3 sampleAt(vec2 uv){return linearToOutputTexel(texture2D(frame,uv)).rgb;}
 float luma(vec3 c){return dot(c,vec3(.26,.62,.12));}
 void main(){
  vec2 p=gl_FragCoord.xy,uv=uv0;
  float grain=hash(floor(p))-.5;
  if(mode==3)uv+=px*(vec2(sin(p.y*.09),cos(p.x*.16))*.67+grain*.7);
  vec3 src=sampleAt(uv);
  float l=luma(src);
  vec2 d=px*(mode==1?.86:1.12);
  vec3 dx=sampleAt(uv+vec2(d.x,0.))-sampleAt(uv-vec2(d.x,0.));
  vec3 dy=sampleAt(uv+vec2(0.,d.y))-sampleAt(uv-vec2(0.,d.y));
  float edge=smoothstep(.18,.86,max(length(dx),length(dy)));
  vec3 ink=vec3(.095,.095,.145),paper=vec3(1.,.943,.788);
  vec3 col;
  if(mode==1){
    // Warm varnish, deep turquoise blacks and screen-printed shadows.
    col=mix(vec3(.06,.115,.122),src,1.02);
    col=mix(col,vec3(.015,.155,.17),.27*(1.-l));
    col=col*vec3(1.05,.99,.87)+vec3(.055,.012,.006);
    col=mix(col,ink,.34*edge)+grain*.05;
  }else if(mode==2){
    vec2 shift=px*(1.05+wear*1.9+hit*4.);
    vec3 plates=vec3(sampleAt(uv+shift).r,src.g,sampleAt(uv-shift).b);
    col=clamp((plates-.38)*1.48+.38,0.,1.);
    col=mix(col,floor(col*4.+.5)/4.,.69)*paper;
    vec2 dots=fract(mat2(.86,-.5,.5,.86)*p/(5.+wear*2.))-.5;
    float radius=.12+.27*(1.-l);
    float dotInk=1.-smoothstep(radius-.065,radius+.065,length(dots));
    col=mix(col,ink,dotInk*(.22+.45*(1.-l))+.8*edge);
    col=max(col,ink*.8)+.037*grain;
    if(hit>.6)col=mix(col,l>.53?paper:ink,(hit-.6)*2.);
  }else{
    // Notebook paper, colored pencil and two crossing graphite strokes.
    vec3 graphite=vec3(.185,.202,.24);
    float saturation=max(src.r,max(src.g,src.b))-min(src.r,min(src.g,src.b));
    float pressure=smoothstep(.18,.8,saturation);
    float pencil=.5+.5*sin(p.x*1.37+p.y*.87+2.*grain);
    float hatch=smoothstep(.62,.95,sin((p.x+p.y*.81)*1.24+grain*2.));
    float cross=smoothstep(.56,.95,cos((p.x*.81-p.y)*1.5+grain*2.));
    col=mix(paper,src,.16+.57*pressure+.16*pencil);
    col=mix(col,graphite,clamp(edge*.9+(1.-l)*(.2+.44*hatch+.24*cross)+.32*(1.-smoothstep(.08,.24,l)),0.,1.));
    vec2 grid=step(vec2(.965),fract(p/26.));
    col-=max(grid.x,grid.y)*vec3(.083,.038,0.);
    col+=grain*.076;
  }
  // Torn paper creeps in from the edges without covering the racing line.
  vec2 dist=min(uv0,1.-uv0)/px;
  float torn=min(dist.x,dist.y)-wear*(2.+hash(floor(p/13.))*7.+grain*3.);
  if(wear>0.&&torn<1.)col=mix(paper,vec3(.87,.28,.095),panic)+grain*.17;
  vec2 q=uv0-.5;
  float spoke=hash(vec2(floor(atan(q.y,q.x)*104.),1.));
  float rim=smoothstep(.32,.62,length(q));
  col=mix(col,vec3(1.,.23,.06),panic*rim*.29);
  col=mix(col,paper,step(.89,spoke)*rim*(hit+.17*panic));
  if(hit>.0 && rim>.0){
    vec2 cell=p/42.;
    vec2 splat=fract(cell)-.5;
    float speck=hash(floor(cell));
    float radius=hit*rim*speck*.44;
    if(length(splat)<radius+grain*.025)
      col=mix(col,speck>.8?vec3(.93,.19,.06):ink,hit);
  }
  gl_FragColor=vec4(col,1.);
 }`;

export function artDirection(renderer: T.WebGLRenderer) {
  const original = scene.background;
  const originalFog = scene.fog!.color.clone();
  const target = new T.WebGLRenderTarget(1, 1);
  const size = new T.Vector2();
  const quadScene = new T.Scene(),
    quadCamera = new T.Camera();
  const u = {
    frame: { value: target.texture },
    px: { value: new T.Vector2() },
    mode: { value: 0 },
    wear: { value: 0 },
    hit: { value: 0 },
    panic: { value: 0 },
  };
  const shader = new T.ShaderMaterial({
    uniforms: u,
    depthTest: false,
    depthWrite: false,
    vertexShader:
      "varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: frag,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), shader);
  quad.frustumCulled = false;
  quadScene.add(quad);
  const picker = document.querySelector<HTMLElement>("#art")!;
  let index = 1,
    landscape: T.CanvasTexture | undefined,
    aspect = 0;
  try {
    const saved = localStorage.getItem(key);
    const i = styles.findIndex((name) => name === saved);
    if (i >= 0) index = i;
  } catch {}
  const requested = new URLSearchParams(location.search)
    .get("art")
    ?.toLowerCase();
  const linked = styles.findIndex((style) => style.toLowerCase() === requested);
  if (linked >= 0) index = linked;
  function setStyle(i: number) {
    index = i;
    u.mode.value = i;
    const paper = i === 1 || i === 3;
    dressCourse(paper);
    sky.visible = !paper;
    aspect = 0;
    scene.background = original;
    scene.fog!.color.copy(originalFog);
    if (paper) scene.fog!.color.set(i === 3 ? 0xffefd1 : 0xf4d799);
    document.body.dataset.art = styles[i];
    for (const [n, btn] of buttons.entries())
      btn.setAttribute("aria-pressed", String(i === n));
  }
  const buttons = styles.map((name, i) => {
    const button = document.createElement("button");
    button.textContent = name;
    button.onclick = () => {
      setStyle(i);
      button.blur();
      try {
        localStorage.setItem(key, name);
        if (requested && location.protocol !== "file:") {
          const next = new URL(location.href);
          next.searchParams.set("art", name.toLowerCase());
          history.replaceState(null, "", next);
        }
      } catch {}
    };
    picker.append(button);
    return button;
  });
  setStyle(index);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  return function render(race: Race) {
    const stylized = index !== 0;
    document.body.classList.toggle("snapped", stylized && race.brake === 0);
    document.body.classList.toggle("stripped", stylized && race.wheelCount < 4);
    if (!stylized) {
      renderer.render(scene, camera);
      return;
    }
    if (!sky.visible && (!aspect || Math.abs(camera.aspect - aspect) > 0.08)) {
      aspect = camera.aspect;
      landscape?.dispose();
      scene.background = landscape = backdrop(aspect, index === 3);
    }
    const age = race.time - race.damageAt + race.coastTime;
    const pulse = Math.max(
      0,
      1 - (race.time - race.cheerAt + race.coastTime) / 1.7,
    );
    cheerFans(
      reduced.matches ? 0 : race.time + race.coastTime,
      race.crowd,
      reduced.matches ? 0 : pulse,
    );
    u.wear.value = 1 - race.body / 100;
    u.hit.value = reduced.matches
      ? 0
      : Math.max(0, 1 - age / 0.26) * Math.min(1, race.lastDamage / 10);
    u.panic.value = race.wheelCount <= 1 ? 1 : 0;
    renderer.getDrawingBufferSize(size);
    if (size.x && size.y) {
      target.setSize(size.x, size.y);
      u.px.value.set(1 / size.x, 1 / size.y);
    }
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(quadScene, quadCamera);
  };
}
