// Пружинные кости: хвост, уши, грива, верёвка доделывают движение сами. Поверх готовой анимации.
// Порядок в кадре: mixer.update(dt) -> springs.update(dt) -> renderer.render.
import * as THREE from 'three';
const q = new THREE.Quaternion(), qi = new THREE.Quaternion(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), w = new THREE.Vector3();
// chain - кости от корня к кончику. stiff - тянет к позе из анимации, drag 0..1 - вязкость, gravity - вниз, м/с2.
export function springChain(chain, {stiff = 60, drag = .12, gravity = 4, limit = 1.2, wind = null, end = null, collide = null} = {}) {
  const J = chain.map((bone, i) => {
    const local = chain[i + 1] ? chain[i + 1].position.clone() : (end || bone.position).clone(); // куда смотрит кость
    return {bone, local, len: 0, now: new THREE.Vector3(), old: new THREE.Vector3(), ready: false};
  });
  let rest = 0;
  const step = h => {
    for (const j of J) {
      const B = j.bone; B.parent.updateWorldMatrix(true, false); B.updateMatrix(); B.matrixWorld.multiplyMatrices(B.parent.matrixWorld, B.matrix);
      a.setFromMatrixPosition(B.matrixWorld); b.copy(j.local).applyMatrix4(B.matrixWorld);           // корень и кончик по анимации
      j.len = a.distanceTo(b);
      if (!j.ready) { j.now.copy(b); j.old.copy(b); j.ready = true; }
      c.copy(j.now).sub(j.old).multiplyScalar(Math.pow(1 - drag, h * 60)); j.old.copy(j.now);
      j.now.add(c).addScaledVector(w.copy(b).sub(j.now), Math.min(1, stiff * h * h)); j.now.y -= gravity * h * h;
      if (wind) j.now.addScaledVector(wind(a), h * h);
      if (collide) collide(j.now);                                                                    // например, не ниже земли
      const from = b.sub(a).normalize(), to = c.copy(j.now).sub(a).normalize();                        // длина не меняется
      const an = from.angleTo(to); if (an > limit) to.lerp(from, 1 - limit / an).normalize();
      j.now.copy(a).addScaledVector(to, j.len);
      q.setFromUnitVectors(from, to); B.parent.getWorldQuaternion(qi);                                 // мир -> поворот кости
      B.quaternion.premultiply(qi).premultiply(q).premultiply(qi.invert());
      B.updateMatrix(); B.matrixWorld.multiplyMatrices(B.parent.matrixWorld, B.matrix);
    }
  };
  const base = chain.map(b => b.quaternion.clone());
  return {
    joints: J, reset() { for (const j of J) j.ready = false; },
    // animated = false: у этих костей нет дорожек в анимации, тогда каждый кадр начинаем от позы покоя
    update(dt, animated = false) {
      const pose = animated ? chain.map(b => b.quaternion.clone()) : base; rest = Math.min(rest + dt, .1);
      while (rest >= 1 / 120) { chain.forEach((b, i) => b.quaternion.copy(pose[i])); step(1 / 120); rest -= 1 / 120; }
    }
  };
}
