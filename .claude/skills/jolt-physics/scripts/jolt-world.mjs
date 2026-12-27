// Минимальный мир Jolt: рельеф из карты высот, падающие тела, персонаж-капсула.
// createWorld(Jolt) — Jolt уже загружен: const Jolt = await initJolt()
const STILL = 0, MOVING = 1;

export function createWorld(Jolt) {
  const pairs = new Jolt.ObjectLayerPairFilterTable(2);
  pairs.EnableCollision(STILL, MOVING);
  pairs.EnableCollision(MOVING, MOVING);
  const bpStill = new Jolt.BroadPhaseLayer(0), bpMoving = new Jolt.BroadPhaseLayer(1);
  const bp = new Jolt.BroadPhaseLayerInterfaceTable(2, 2);
  bp.MapObjectToBroadPhaseLayer(STILL, bpStill);
  bp.MapObjectToBroadPhaseLayer(MOVING, bpMoving);
  Jolt.destroy(bpStill); Jolt.destroy(bpMoving);
  const settings = new Jolt.JoltSettings();
  settings.mObjectLayerPairFilter = pairs;
  settings.mBroadPhaseLayerInterface = bp;
  settings.mObjectVsBroadPhaseLayerFilter = new Jolt.ObjectVsBroadPhaseLayerFilterTable(bp, 2, pairs, 2);
  const jolt = new Jolt.JoltInterface(settings);
  Jolt.destroy(settings);
  const system = jolt.GetPhysicsSystem(), bodies = system.GetBodyInterface();
  const STEP = 1 / 60;
  let rest = 0;

  function add(shape, [x, y, z], moving, tune) {
    const p = new Jolt.RVec3(x, y, z), q = new Jolt.Quat(0, 0, 0, 1);
    const cs = new Jolt.BodyCreationSettings(shape, p, q,
      moving ? Jolt.EMotionType_Dynamic : Jolt.EMotionType_Static, moving ? MOVING : STILL);
    tune?.(cs);
    const body = bodies.CreateBody(cs);
    Jolt.destroy(p); Jolt.destroy(q); Jolt.destroy(cs);
    bodies.AddBody(body.GetID(), moving ? Jolt.EActivation_Activate : Jolt.EActivation_DontActivate);
    return body;
  }

  return {
    Jolt, jolt, system, bodies,
    // heights: Float32Array n*n, строка = z, столбец = x; cell — шаг сетки в метрах; origin — угол с наименьшими x и z.
    terrain(heights, n, cell, origin = [0, 0, 0]) {
      if (heights.length !== n * n) throw new Error(`нужно ${n * n} высот, а дано ${heights.length}`);
      const s = new Jolt.HeightFieldShapeSettings();
      s.mOffset.Set(0, 0, 0);
      s.mScale.Set(cell, 1, cell);
      s.mSampleCount = n;
      s.mBlockSize = 2;                      // n должно делиться на mBlockSize
      s.mHeightSamples.resize(n * n);
      // Окно в память WASM живёт до следующего выделения: заполнить сразу и не хранить.
      new Float32Array(Jolt.HEAPF32.buffer, Jolt.getPointer(s.mHeightSamples.data()), n * n).set(heights);
      const r = s.Create();
      if (r.HasError()) throw new Error('рельеф: ' + r.GetError().c_str());
      const body = add(r.Get(), origin, false);
      r.Clear(); Jolt.destroy(s);
      return body;
    },
    ball(radius, at, { friction = .6, bounce = .2 } = {}) {
      return add(new Jolt.SphereShape(radius), at, true, c => { c.mFriction = friction; c.mRestitution = bounce; });
    },
    box([hx, hy, hz], at) {                  // половины размеров
      const h = new Jolt.Vec3(hx, hy, hz), shape = new Jolt.BoxShape(h, Math.min(.05, hx, hy, hz));
      Jolt.destroy(h);
      return add(shape, at, true);
    },
    // Шаг постоянный, остаток копится: на 30 и на 144 кадрах физика одинаковая.
    update(dt) {
      rest = Math.min(rest + dt, .1);
      while (rest >= STEP) { jolt.Step(STEP, 1); rest -= STEP; }
    },
    // Перенос положения в объект three.js.
    sync(body, mesh) {
      const p = body.GetPosition(), q = body.GetRotation();
      mesh.position.set(p.GetX(), p.GetY(), p.GetZ());
      mesh.quaternion.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW());
    },
    remove(body) { const id = body.GetID(); bodies.RemoveBody(id); bodies.DestroyBody(id); },
    destroy() { Jolt.destroy(jolt); },
  };
}
