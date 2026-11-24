const MODEL_URL = "assets/spiderman-variant.glb";

export async function createSpiderManScene(container, options) {
  const settings = options || {};
  const stage = settings.stage || container.parentElement;
  const reduceMotion = Boolean(settings.reduceMotion);

  const THREE = await import("https://esm.sh/three@0.160.0");
  const { GLTFLoader } = await import("https://esm.sh/three@0.160.0/examples/jsm/loaders/GLTFLoader.js");

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setSize(container.clientWidth || 1, container.clientHeight || 1, false);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0.2, 4.2);

  scene.add(new THREE.AmbientLight(0x9fbcff, 0.75));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
  keyLight.position.set(2.5, 3, 4);
  scene.add(keyLight);
  const rimLight = new THREE.PointLight(0x4c7df0, 1.6, 12);
  rimLight.position.set(-2.5, 1.5, 2);
  scene.add(rimLight);

  const character = new THREE.Group();
  scene.add(character);

  const webGeometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 1.04, 0),
    new THREE.Vector3(0, 2.4, 0)
  ]);
  const webMaterial = new THREE.LineBasicMaterial({ color: 0x9fbcff, transparent: true, opacity: 0.5 });
  const web = new THREE.Line(webGeometry, webMaterial);
  scene.add(web);

  const pointer = { x: 0, y: 0 };
  let frame = 0;
  let visible = true;
  let disposed = false;
  let clock = null;

  function onPointerMove(event) {
    if (reduceMotion) return;
    const rect = container.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  }
  function onPointerLeave() {
    pointer.x = 0;
    pointer.y = 0;
  }
  function onVisibilityChange() {
    visible = !document.hidden;
    if (!visible && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    if (visible && !reduceMotion && !frame && clock) frame = requestAnimationFrame(render);
  }
  function resize() {
    const width = container.clientWidth || 1;
    const height = container.clientHeight || 1;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    camera.lookAt(0, 0, 0);
    renderer.setSize(width, height, false);
    if (reduceMotion) renderer.render(scene, camera);
  }
  function render() {
    if (disposed || !visible) {
      frame = 0;
      return;
    }
    frame = requestAnimationFrame(render);
    const elapsed = clock.getElapsedTime();

    character.rotation.z = Math.sin(elapsed * 0.8) * 0.04 + pointer.x * 0.03;
    character.rotation.y = Math.sin(elapsed * 0.45) * 0.1 + pointer.x * 0.18;
    character.rotation.x = pointer.y * 0.07;
    character.position.y = Math.sin(elapsed * 1.1) * 0.06;
    web.rotation.z = character.rotation.z * 0.7;

    camera.position.x += (pointer.x * 0.35 - camera.position.x) * 0.04;
    camera.position.y += (0.2 + pointer.y * 0.18 - camera.position.y) * 0.04;
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    if (frame) cancelAnimationFrame(frame);
    if (resizeObserver) resizeObserver.disconnect();
    else window.removeEventListener("resize", resize);
    container.removeEventListener("pointermove", onPointerMove);
    container.removeEventListener("pointerleave", onPointerLeave);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    scene.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (!object.material) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => {
        Object.keys(material).forEach((key) => {
          const value = material[key];
          if (value && value.isTexture) value.dispose();
        });
        material.dispose();
      });
    });
    renderer.dispose();
    if (renderer.forceContextLoss) renderer.forceContextLoss();
    if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    stage.classList.remove("is-ready");
  }

  const resizeObserver = "ResizeObserver" in window ? new ResizeObserver(resize) : null;
  if (resizeObserver) resizeObserver.observe(container);
  else window.addEventListener("resize", resize);
  container.addEventListener("pointermove", onPointerMove, { passive: true });
  container.addEventListener("pointerleave", onPointerLeave);
  document.addEventListener("visibilitychange", onVisibilityChange);
  resize();

  const loader = new GLTFLoader();
  try {
    const gltf = await new Promise((resolve, reject) => {
      loader.load(MODEL_URL, resolve, undefined, reject);
    });
    if (disposed) return dispose;

    const model = gltf.scene;
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const scale = size.y > 0 ? 2.1 / size.y : 1;
    model.scale.setScalar(scale);
    model.position.copy(center).multiplyScalar(-scale);
    character.add(model);

    stage.classList.add("is-ready");
    clock = new THREE.Clock();
    if (reduceMotion) renderer.render(scene, camera);
    else if (visible && !frame) frame = requestAnimationFrame(render);
  } catch (error) {
    dispose();
    throw error;
  }

  return dispose;
}
