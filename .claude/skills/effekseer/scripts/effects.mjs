// Effekseer поверх three.js WebGLRenderer. Глобальный effekseer приходит из <script src="effekseer.min.js">.
import * as THREE from 'three';

export async function createEffects(renderer, wasmUrl, effekseer = globalThis.effekseer) {
  await new Promise((ok, no) => effekseer.initRuntime(wasmUrl, ok, () => no(new Error('не загрузился ' + wasmUrl))));
  const ctx = effekseer.createContext();
  ctx.init(renderer.getContext());
  ctx.setRestorationOfStatesFlag(false);     // состояние WebGL возвращает renderer.resetState() в hook, так быстрее
  const kept = new Map();
  // Рисовать после render() нельзя: сглаженную цель (samples > 0) three.js к тому времени уже свёл, и эффект пропадёт.
  // Поэтому рисует пустой объект, который стоит в очереди последним.
  const hook = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));   // colorWrite: false погасил бы и сам эффект
  hook.frustumCulled = false;
  hook.renderOrder = 1e9;
  hook.onAfterRender = (r, scene, camera) => {
    const target = r.getRenderTarget();
    ctx.setProjectionMatrix(camera.projectionMatrix.elements);
    ctx.setCameraMatrix(camera.matrixWorldInverse.elements);
    ctx.draw();
    r.resetState();                          // сбрасывает и текущую цель, поэтому её надо вернуть
    r.setRenderTarget(target);
  };
  return {
    ctx,
    async load(name, url, scale = 1) {
      // Сам loadEffect при ответе 404 на файл эффекта не зовёт ни onload, ни onerror: ждать пришлось бы вечно.
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return new Promise((ok, no) => {
        const fx = ctx.loadEffect(url, scale, () => { kept.set(name, fx); ok(fx); }, (m, u) => no(new Error(`${m} ${u}`)));
      });
    },
    // Вернёт handle: setLocation, setRotation (радианы), setScale, setSpeed, stop, exists.
    play(name, { x, y, z }, { scale = 1, speed = 1 } = {}) {
      const fx = kept.get(name);
      if (!fx) return null;                  // ещё не загружен: лучше без искр, чем падение игры
      const h = ctx.play(fx, x, y, z);
      if (h) { h.setScale(scale, scale, scale); h.setSpeed(speed); }
      return h;
    },
    update(dt) { ctx.update(Math.min(dt, .1) * 60); },   // Effekseer считает в кадрах по 1/60 с
    // Один раз на сцену. Эффекты рисуются внутри renderer.render(), последними в кадре.
    attach(scene) { scene.add(hook); },
    stopAll() { ctx.stopAll(); },
    destroy() { for (const fx of kept.values()) ctx.releaseEffect(fx); kept.clear(); hook.removeFromParent(); hook.geometry.dispose(); hook.material.dispose(); effekseer.releaseContext(ctx); },
  };
}
