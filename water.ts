import * as T from "three";
import { center, elevation, grade, heading, water, waterBounds } from "./race";
import { course } from "./courses";

// Capture the view down each straight once. The moving camera and ripples
// change the reflection without another scene render on every frame.
export function installWater(renderer: T.WebGLRenderer, scene: T.Scene) {
  const group = new T.Group();
  const clock = { value: 0 };
  const lens = new T.PerspectiveCamera(100, 2, 0.2, 180);
  const shadows = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false;
  for (const zone of water) {
    const mid = (zone.start + zone.end) / 2;
    const slope = grade(mid);
    const view = new T.WebGLRenderTarget(384, 192);
    lens.position.set(center(mid), elevation(mid) + 0.85, -mid);
    lens.lookAt(
      center(mid) + heading(mid),
      lens.position.y - slope + 0.25,
      -mid - 1,
    );
    renderer.setRenderTarget(view);
    renderer.render(scene, lens);
    const projection = new T.Matrix4().multiplyMatrices(
      lens.projectionMatrix,
      lens.matrixWorldInverse,
    );
    const pos: number[] = [],
      uv: number[] = [],
      indices: number[] = [];
    const n = (zone.end - zone.start) * 4;
    for (let i = 0; i <= n; i++) {
      const s = zone.start + i / 4;
      for (const [j, x] of waterBounds(zone, s).entries()) {
        pos.push(center(s) + x, elevation(s) + 0.055, -s);
        uv.push(j, i / n);
      }
      const k = i * 2;
      if (i < n) indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    const night = course.theme === "neon";
    const material = new T.ShaderMaterial({
      uniforms: {
        clock,
        reflection: { value: view.texture },
        projection: { value: projection },
        normalUp: { value: new T.Vector3(0, 1, -slope).normalize() },
        deep: { value: new T.Color(night ? 0x153795 : 0x007fbc) },
        glint: { value: new T.Color(night ? 0xff54dd : 0xc2ffff) },
      },
      vertexShader: `
        varying vec3 world;
        varying vec2 st;
        void main(){
          st=uv;
          world=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec3 world;
        varying vec2 st;
        uniform mat4 projection;
        uniform sampler2D reflection;
        uniform float clock;
        uniform vec3 normalUp,deep,glint;
        void main(){
          float a=world.x*2.4+world.z*9.+clock*3.;
          float b=world.x*3.7-world.z*17.+clock*2.;
          float swell=sin(world.z*2.1+sin(world.x*1.9+clock))+sin(world.x*.8-clock);
          float wave=sin(a+sin(b*.4)+swell*2.)*.6+sin(b+swell*3.)*.4;
          vec3 dir=reflect(normalize(world-cameraPosition),normalUp);
          vec4 q=projection*vec4(dir,0.);
          vec2 p=q.xy/max(.01,q.w)*.5+.5+vec2(.018*sin(b),.042*wave);
          vec3 sky=texture2D(reflection,clamp(p,.001,.999)).rgb;
          vec2 edge=min(st,1.-st);
          float foam=1.-smoothstep(.004,.018,min(edge.x,edge.y)+.006*wave);
          vec3 color=mix(deep,sky,.47+.16*wave);
          color+=glint*(.16+.48*smoothstep(.68,.98,wave));
          gl_FragColor=vec4(mix(color,vec3(.69,1.,1.),foam),1.);
          #include <colorspace_fragment>
        }`,
    });
    group.add(new T.Mesh(geometry, material));
  }
  renderer.setRenderTarget(null);
  renderer.shadowMap.autoUpdate = shadows;
  scene.add(group);
  return (time: number) => {
    clock.value = time;
  };
}
