// Full-featured avatar maker (human-like) — Three.js r128
// Features: orbit controls, zoom buttons, hair styles, expressions,
// skin/shirt/pants color selectors, export PNG/gltf/glb, randomize/reset.

const canvas = document.getElementById('avatar-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(canvas.clientWidth || 800, canvas.clientHeight || 600, false);
renderer.outputEncoding = THREE.sRGBEncoding;

// Scene & Camera
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xeaf2ff);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
camera.position.set(0, 1.6, 4);

// Lights
const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.9);
hemi.position.set(0, 1, 0);
scene.add(hemi);

const dir = new THREE.DirectionalLight(0xffffff, 0.8);
dir.position.set(3, 5, 2);
scene.add(dir);

// Ground (subtle)
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 30),
  new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -1.4;
scene.add(ground);

// Avatar group
const avatar = new THREE.Group();
scene.add(avatar);

// Materials that we will update
const materials = {
  skin: new THREE.MeshStandardMaterial({ color: 0xffe0bd, roughness: 0.6 }),
  hair: new THREE.MeshStandardMaterial({ color: 0x2f2f2f, roughness: 0.6 }),
  shirt: new THREE.MeshStandardMaterial({ color: 0x2196f3, roughness: 0.7 }),
  pants: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 }),
  eye: new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.2 }),
  mouth: new THREE.MeshStandardMaterial({ color: 0x5b342e, roughness: 0.9 })
};

// --- Build avatar geometry (human-like) ---

// Torso (slightly tapered)
const torsoGeo = new THREE.CylinderGeometry(0.6, 0.8, 1.7, 32);
const torso = new THREE.Mesh(torsoGeo, materials.shirt);
torso.position.y = 0.2;
avatar.add(torso);

// Neck
const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18,0.22,0.28,16), materials.skin);
neck.position.set(0, 1.05, 0);
avatar.add(neck);

// Head
const headGeo = new THREE.SphereGeometry(0.62, 48, 32);
const head = new THREE.Mesh(headGeo, materials.skin);
head.position.set(0, 1.6, 0);
avatar.add(head);

// Eyes
const eyeGeo = new THREE.SphereGeometry(0.07, 16, 12);
const leftEye = new THREE.Mesh(eyeGeo, materials.eye);
const rightEye = leftEye.clone();
leftEye.position.set(-0.18, 1.65, 0.55);
rightEye.position.set(0.18, 1.65, 0.55);
avatar.add(leftEye, rightEye);

// Nose
const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.28, 16), materials.skin);
nose.position.set(0, 1.5, 0.55);
nose.rotation.x = Math.PI / 2;
avatar.add(nose);

// Mouth: create a simple geometry we can morph for expressions
const mouthNeutral = new THREE.Mesh(
  new THREE.PlaneGeometry(0.36, 0.12, 8, 1),
  materials.mouth
);
mouthNeutral.position.set(0, 1.42, 0.56);
mouthNeutral.rotation.x = -0.05;
avatar.add(mouthNeutral);

// Arms (upper-lower combined by single cylinders for simplicity)
const armGeo = new THREE.CylinderGeometry(0.22, 0.22, 1.4, 16);
const leftArm = new THREE.Mesh(armGeo, materials.skin);
leftArm.position.set(-0.95, 0.65, 0);
leftArm.rotation.z = 0.12;
const rightArm = leftArm.clone();
rightArm.position.x = 0.95;
rightArm.rotation.z = -0.12;
avatar.add(leftArm, rightArm);

// Shoulders (small sphere caps)
const shoulderGeo = new THREE.SphereGeometry(0.28, 16, 12);
const leftShoulder = new THREE.Mesh(shoulderGeo, materials.shirt);
leftShoulder.position.set(-0.95, 0.9, 0);
const rightShoulder = leftShoulder.clone();
rightShoulder.position.x = 0.95;
avatar.add(leftShoulder, rightShoulder);

// Legs
const legGeo = new THREE.CylinderGeometry(0.28, 0.32, 1.9, 16);
const leftLeg = new THREE.Mesh(legGeo, materials.pants);
leftLeg.position.set(-0.28, -1.0, 0);
const rightLeg = leftLeg.clone();
rightLeg.position.x = 0.28;
avatar.add(leftLeg, rightLeg);

// Hair: create multiple hair styles and toggle visibility
// Short hair (cap)
const hairShort = new THREE.Mesh(new THREE.SphereGeometry(0.66, 32, 16, 0, Math.PI*2, 0, Math.PI*0.9), materials.hair);
hairShort.position.set(0, 1.75, -0.03);
avatar.add(hairShort);

// Long hair (back skirt)
const hairLong = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 0.6, 6,6,6), materials.hair);
hairLong.position.set(0, 1.35, -0.35);
hairLong.visible = false;
avatar.add(hairLong);

// Bun (top bun + back)
const bun = new THREE.Group();
const bunBall = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 16), materials.hair);
bunBall.position.set(0, 1.95, -0.05);
const bunBack = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.4), materials.hair);
bunBack.position.set(0, 1.55, -0.25);
bun.add(bunBack, bunBall);
bun.visible = false;
avatar.add(bun);

// Initial hair style
let currentHair = 'short';

// Track user interaction for idle rotation (OrbitControls events)
let userInteracting = false;

// Orbit Controls
const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 2.2;
controls.maxDistance = 8;
controls.target.set(0, 0.9, 0);

controls.addEventListener('start', () => { userInteracting = true; });
controls.addEventListener('end', () => { setTimeout(()=> userInteracting = false, 350); });

// Responsive canvas helper
function fitCanvas() {
  const wrap = document.getElementById('canvas-wrap');
  const rect = wrap.getBoundingClientRect();
  canvas.style.width = rect.width + 'px';
  canvas.style.height = rect.height + 'px';
  renderer.setSize(Math.max(300, Math.floor(rect.width * devicePixelRatio)), Math.max(240, Math.floor(rect.height * devicePixelRatio)), false);
  camera.aspect = rect.width / rect.height;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', fitCanvas, {passive:true});
window.addEventListener('load', fitCanvas);
fitCanvas();

// Idle animation
let lastTime = 0;
function animate(time){
  requestAnimationFrame(animate);
  const delta = (time - lastTime) / 1000 || 0;
  lastTime = time;

  if (!userInteracting) {
    let isRotating = true;

  }

  controls.update();
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);

// ---------- UI interaction logic ----------

// Helper to set hair style
function setHairStyle(style){
  currentHair = style;
  hairShort.visible = (style === 'short');
  hairLong.visible = (style === 'long');
  bun.visible = (style === 'bun');
  // small positional adjustments for head/hair if needed
}

// Skin / clothing color updates
function setSkinColor(hex){
  materials.skin.color.set(hex);
}
function setShirtColor(hex){
  materials.shirt.color.set(hex);
}
function setPantsColor(hex){
  materials.pants.color.set(hex);
}
function setHairColor(hex){
  materials.hair.color.set(hex);
}
function setExpression(expr){
  // We'll modify mouth geometry scale/rotation to fake expressions
  mouthNeutral.scale.set(1,1,1);
  mouthNeutral.position.y = 1.42;
  mouthNeutral.rotation.x = -0.05;
  mouthNeutral.geometry.dispose();

  if (expr === 'neutral'){
    mouthNeutral.geometry = new THREE.PlaneGeometry(0.36, 0.12);
    mouthNeutral.material.color.set(0x5b342e);
    mouthNeutral.rotation.x = -0.05;
    mouthNeutral.position.y = 1.42;
  } else if (expr === 'happy'){
    // arched smile: use a curved geometry constructed from shape -> extrude small thickness
    const smileShape = new THREE.Shape();
    smileShape.moveTo(-0.18, 0);
    smileShape.quadraticCurveTo(0, 0.12, 0.18, 0);
    const pts = smileShape.getPoints(20);
    const smileGeo = new THREE.BufferGeometry().setFromPoints(pts);
    // convert to line-ish mesh by extruding small plane along points (simple approach: use TubeGeometry)
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p.x, p.y, 0)));
    mouthNeutral.geometry = new THREE.TubeGeometry(curve, 64, 0.02, 8, false);
    mouthNeutral.material.color.set(0x5b342e);
    mouthNeutral.rotation.x = -Math.PI/2 + 0.08;
    mouthNeutral.position.set(0, 1.36, 0.56);
  } else if (expr === 'sad'){
    const sadShape = new THREE.Shape();
    sadShape.moveTo(-0.18, 0.06);
    sadShape.quadraticCurveTo(0, -0.06, 0.18, 0.06);
    const pts = sadShape.getPoints(20);
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p.x, p.y, 0)));
    mouthNeutral.geometry = new THREE.TubeGeometry(curve, 64, 0.02, 8, false);
    mouthNeutral.material.color.set(0x5b342e);
    mouthNeutral.rotation.x = -Math.PI/2 + 0.22;
    mouthNeutral.position.set(0, 1.36, 0.56);
  }
}

// wire up UI elements
document.querySelectorAll('.skin').forEach(btn=>{
  btn.addEventListener('click', ()=> setSkinColor(btn.dataset.color));
});
document.querySelectorAll('.clothes').forEach(btn=>{
  btn.addEventListener('click', ()=> setShirtColor(btn.dataset.color));
});
document.querySelectorAll('.pants').forEach(btn=>{
  btn.addEventListener('click', ()=> setPantsColor(btn.dataset.color));
});
document.querySelectorAll('.hair-color').forEach(btn=>{
  btn.addEventListener('click', ()=> setHairColor(btn.dataset.color));
});
document.querySelectorAll('.hair-btn').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    document.querySelectorAll('.hair-btn').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    setHairStyle(btn.dataset.style);
  });
});
// default active hair button
document.querySelector('.hair-btn[data-style="short"]').classList.add('active');

document.querySelectorAll('.expr').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    document.querySelectorAll('.expr').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    setExpression(btn.dataset.expr);
  });
});
// default expression neutral
document.querySelector('.expr[data-expr="neutral"]').classList.add('active');
setExpression('neutral');

// Zoom buttons
document.getElementById('zoom-in').addEventListener('click', ()=>{
  camera.position.z = Math.max(camera.position.z - 0.5, 2.2);
});
document.getElementById('zoom-out').addEventListener('click', ()=>{
  camera.position.z = Math.min(camera.position.z + 0.5, 8);
});
document.getElementById('reset-view').addEventListener('click', resetView);

function resetView(){
  camera.position.set(0, 1.6, 4);
  controls.target.set(0, 0.9, 0);
  controls.update();
}

// Randomize
function randomColorFrom(palette){
  return palette[Math.floor(Math.random()*palette.length)];
}
document.getElementById('randomize').addEventListener('click', ()=>{
  const skins = ['#ffe0bd','#ffd1a4','#e0ac69','#c68642'];
  const hairs = ['#2f2f2f','#6b4c3b','#d9a066'];
  const shirts = ['#2196f3','#10b981','#ef4444','#7c3aed'];
  const pants = ['#111827','#4b5563','#6b7280','#374151'];
  setSkinColor(randomColorFrom(skins));
  setHairColor(randomColorFrom(hairs));
  setShirtColor(randomColorFrom(shirts));
  setPantsColor(randomColorFrom(pants));
  // random expression and hair style
  const exprs = ['neutral','happy','sad'];
  const hairsStyles = ['short','long','bun'];
  setExpression(randomColorFrom(exprs) ? exprs[Math.floor(Math.random()*exprs.length)] : 'neutral');
  setHairStyle(hairsStyles[Math.floor(Math.random()*hairsStyles.length)]);
});

// Reset all to defaults
document.getElementById('reset-all').addEventListener('click', ()=>{
  setSkinColor('#ffe0bd');
  setHairColor('#2f2f2f');
  setShirtColor('#2196f3');
  setPantsColor('#111827');
  setHairStyle('short');
  setExpression('neutral');
  document.querySelectorAll('.hair-btn').forEach(b=>b.classList.remove('active'));
  document.querySelector('.hair-btn[data-style="short"]').classList.add('active');
  document.querySelectorAll('.expr').forEach(b=>b.classList.remove('active'));
  document.querySelector('.expr[data-expr="neutral"]').classList.add('active');
  resetView();
});

// Export PNG
document.getElementById('export-png').addEventListener('click', ()=>{
  renderer.render(scene, camera);
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = 'avatar.png';
  link.click();
});

// Export glTF (.gltf JSON)
document.getElementById('export-gltf').addEventListener('click', ()=>{
  const exporter = new THREE.GLTFExporter();
  exporter.parse(avatar, function(result){
    if (result instanceof ArrayBuffer) {
      // binary case (shouldn't happen here)
      saveArrayBuffer(result, 'avatar.glb');
    } else {
      const output = JSON.stringify(result, null, 2);
      saveString(output, 'avatar.gltf');
    }
  }, {binary: false, trs: false, onlyVisible: true});
});

// Export binary glb (.glb)
document.getElementById('export-glb').addEventListener('click', ()=>{
  const exporter = new THREE.GLTFExporter();
  exporter.parse(avatar, function(result){
    if (result instanceof ArrayBuffer) {
      saveArrayBuffer(result, 'avatar.glb');
    } else {
      // Some versions return JSON; request binary true
      console.warn('GLTFExporter returned JSON; attempting binary export fallback.');
      saveString(JSON.stringify(result), 'avatar.gltf');
    }
  }, {binary: true, trs:false, onlyVisible: true});
});

// helpers for saving
function saveString(text, filename){
  const blob = new Blob([text], {type: 'text/plain'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}
function saveArrayBuffer(buffer, filename){
  const blob = new Blob([buffer], {type: 'application/octet-stream'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

// Fit canvas to container on start & resize
function fitCanvasOnStart(){
  const wrap = document.getElementById('canvas-wrap');
  const rect = wrap.getBoundingClientRect();
  canvas.style.width = rect.width + 'px';
  canvas.style.height = rect.height + 'px';
  renderer.setSize(Math.max(300, Math.floor(rect.width * devicePixelRatio)), Math.max(240, Math.floor(rect.height * devicePixelRatio)), false);
  camera.aspect = rect.width / rect.height;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', fitCanvasOnStart);
window.addEventListener('load', fitCanvasOnStart);
fitCanvasOnStart();

// Prevent text selection (UX nicety)
document.addEventListener('selectstart', e=>{ if (e.target.tagName === 'CANVAS') e.preventDefault(); });

// set defaults cleanly
setSkinColor('#ffe0bd');
setHairColor('#2f2f2f');
setShirtColor('#2196f3');
setPantsColor('#111827');
setHairStyle('short');
setExpression('neutral');

