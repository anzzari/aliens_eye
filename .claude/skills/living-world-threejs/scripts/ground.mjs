// Земля с колеёй (parallax occlusion mapping): геометрия плоская, а борозды, комья и лужи настоящие на вид - луч идёт по карте высот.
import * as THREE from 'three'; import {noiseMap} from './terrain.mjs';
export function mudMaterial({tile = 6, depth = .22, wet = .45, track = null, color = '#5b4330', dark = '#2a1d14', fade = [18, 45], sky = [.25, .30, .33]} = {}) {
  // Карта высот: R - высота; колеи по track(x, z) -> 0..1 (глубина), иначе две прямые борозды вдоль z
  const N = 512, d = new Uint8Array(N * N * 4), n = noiseMap().image.data, s = (x, y, k) => n[(((y | 0) & 255) * 256 + ((x | 0) & 255)) * 4 + k] / 255, bi = (x, y, k) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; return (s(i, j, k) * (1 - f) + s(i + 1, j, k) * f) * (1 - g) + (s(i, j + 1, k) * (1 - f) + s(i + 1, j + 1, k) * f) * g; };
  const T = track || ((x, z) => { let r = 0; for (const c of [.27, .73]) { const q = Math.abs(x - c - .025 * Math.sin(z * 6.283)); r = Math.max(r, 1 - Math.min(1, q / .085) ** 3); } return r; });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N, a = bi(u * 256, v * 256, 0), b = bi(u * 1024, v * 1024, 1), c = bi(u * 2048, v * 2048, 0), k = T(u, v), rim = Math.max(0, 1 - Math.abs(k - .28) * 4); let h = .52 + (a - .5) * .95 + (b - .5) * .55 + (c - .5) * .22; h = h * (1 - k) + (h * .42 + .02) * k + rim * .20 * (.4 + b); const o = (y * N + x) * 4; d[o] = Math.max(0, Math.min(1, h)) * 255; d[o + 1] = b * 255; d[o + 2] = c * 255; d[o + 3] = 255; }
  const H = new THREE.DataTexture(d, N, N); H.wrapS = H.wrapT = THREE.RepeatWrapping; H.magFilter = THREE.LinearFilter; H.minFilter = THREE.LinearMipmapLinearFilter; H.generateMipmaps = true; H.anisotropy = 8; H.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({roughness: .95}), U = {tP: {value: H}, uP: {value: new THREE.Vector4(1 / tile, depth, wet, 0)}, uF: {value: new THREE.Vector2(...fade)}, cA: {value: new THREE.Color(color)}, cB: {value: new THREE.Color(dark)}, uSun: {value: new THREE.Vector3(0, 1, 0)}, uSk: {value: new THREE.Color().setRGB(...sky)}};
  m.userData = {uniforms: U, height: H};
  m.onBeforeCompile = q => { Object.assign(q.uniforms, U); q.vertexShader = 'varying vec3 vWp;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;');
    q.fragmentShader = 'varying vec3 vWp;uniform sampler2D tP;uniform vec4 uP;uniform vec2 uF;uniform vec3 cA,cB,uSun,uSk;float ph(vec2 u){return texture2D(tP,u).r;}\n' + q.fragmentShader
      .replace('#include <map_fragment>', `vec3 V_=normalize(cameraPosition-vWp);float D_=distance(cameraPosition,vWp),fk=1.-smoothstep(uF.x,uF.y,D_);vec2 uv0=vWp.xz*uP.x,u_=uv0;float lay=1.;vec2 dx=dFdx(uv0),dy=dFdy(uv0);
        {float ns=mix(40.,12.,clamp(V_.y,0.,1.));vec2 st=-V_.xz/max(V_.y,.12)*uP.y*uP.x*fk/ns;float h=textureGrad(tP,u_,dx,dy).r,p=h;for(int i=0;i<40;i++){if(lay<=h)break;p=h;u_+=st;lay-=1./ns;h=textureGrad(tP,u_,dx,dy).r;}float a=h-lay,b=p-(lay+1./ns);u_-=st*clamp(a/(a-b+1e-5),0.,1.);}
        vec4 pm=textureGrad(tP,u_,dx,dy);float ph_=pm.r,pud=smoothstep(uP.z*.62,uP.z*.40,ph_);
        float sh_=1.;{vec3 L=normalize(uSun);vec2 st=L.xz/max(L.y,.1)*uP.y*uP.x*fk/10.;float l=ph_;for(int i=1;i<9;i++){l+=.1;sh_=min(sh_,1.-smoothstep(.0,.16,textureGrad(tP,u_+st*float(i),dx,dy).r-l)*.75);}} // тень от комьев
        diffuseColor.rgb=mix(cB,cA,smoothstep(.12,.85,ph_))*(.65+.6*pm.g)*mix(.55,1.,sh_);diffuseColor.rgb*=mix(1.,.30,pud);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.55,.95,smoothstep(.15,.6,ph_)),.06,pud);')
      .replace('#include <normal_fragment_maps>', `{float e=1.5/512.;vec2 g=vec2(textureGrad(tP,u_+vec2(e,0.),dx,dy).r-textureGrad(tP,u_-vec2(e,0.),dx,dy).r,textureGrad(tP,u_+vec2(0.,e),dx,dy).r-textureGrad(tP,u_-vec2(0.,e),dx,dy).r)/(2.*e)*uP.y*uP.x;normal=normalize(mat3(viewMatrix)*normalize(vec3(-g.x,1.,-g.y)*vec3(1.-pud,1.,1.-pud)));}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uSk*pud*(.02+.98*pow(1.-max(V_.y,0.),5.))*.55;'); }; return m;
}
