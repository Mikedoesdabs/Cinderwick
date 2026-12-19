import * as THREE from 'three';
import { MaterialLibrary } from './textures';
import { CharacterId, MonsterVariant, TablePropKind } from './types';

export interface ProtagonistRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  lighterGroup: THREE.Group;
  flameMesh: THREE.Group;
  flameHalo: THREE.Mesh;
  lighterLight: THREE.PointLight;
  contactShadow: THREE.Mesh;
}

export interface MonsterRig {
  root: THREE.Group;
  torsoPivot: THREE.Group;
  headGroup: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  lanternPivot: THREE.Group;
  lanternFlame: THREE.Group;
}

let _flameOuterGeo: THREE.LatheGeometry | null = null;
let _flameCoreGeo: THREE.LatheGeometry | null = null;
let _flameHaloGeo: THREE.SphereGeometry | null = null;
const _flameMatCache = new Map<
  string,
  {
    outerMat: THREE.MeshBasicMaterial;
    coreMat: THREE.MeshBasicMaterial;
    haloMat: THREE.MeshBasicMaterial;
  }
>();

function getSharedFlameResources(outerHex: number, coreHex: number) {
  if (!_flameOuterGeo) {
    _flameOuterGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.036, 0.018),
        new THREE.Vector2(0.044, 0.052),
        new THREE.Vector2(0.028, 0.095),
        new THREE.Vector2(0.008, 0.135),
        new THREE.Vector2(0.0, 0.155),
      ],
      10
    );
  }
  if (!_flameCoreGeo) {
    _flameCoreGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.006),
        new THREE.Vector2(0.02, 0.022),
        new THREE.Vector2(0.022, 0.048),
        new THREE.Vector2(0.01, 0.08),
        new THREE.Vector2(0.0, 0.102),
      ],
      8
    );
  }
  if (!_flameHaloGeo) {
    _flameHaloGeo = new THREE.SphereGeometry(0.095, 8, 8);
  }

  const key = `${outerHex}_${coreHex}`;
  let cached = _flameMatCache.get(key);
  if (!cached) {
    const outerMat = new THREE.MeshBasicMaterial({
      color: outerHex,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    outerMat.color.multiplyScalar(1.02);

    const coreMat = new THREE.MeshBasicMaterial({ color: coreHex });
    coreMat.color.multiplyScalar(1.18);

    const haloMat = new THREE.MeshBasicMaterial({
      color: outerHex,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    cached = { outerMat, coreMat, haloMat };
    _flameMatCache.set(key, cached);
  }
  return {
    outerGeo: _flameOuterGeo,
    coreGeo: _flameCoreGeo,
    haloGeo: _flameHaloGeo,
    ...cached,
  };
}

export function createFlameCluster(
  scale = 1.0,
  outerHex = 0xff7b22,
  coreHex = 0xfff0be
): {
  group: THREE.Group;
  halo: THREE.Mesh;
} {
  const res = getSharedFlameResources(outerHex, coreHex);
  const group = new THREE.Group();
  group.scale.setScalar(scale);

  const outerMesh = new THREE.Mesh(res.outerGeo, res.outerMat);
  const coreMesh = new THREE.Mesh(res.coreGeo, res.coreMat);
  const halo = new THREE.Mesh(res.haloGeo, res.haloMat);
  halo.position.y = 0.055;
  group.add(outerMesh, coreMesh, halo);

  return { group, halo };
}

export function createProtagonist(mats: MaterialLibrary, characterId: CharacterId = 'mote'): ProtagonistRig {
  const root = new THREE.Group();

  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), mats.contactShadow);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.015;
  root.add(contactShadow);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const palette =
    characterId === 'vesper'
      ? {
          boot: 0x15181c,
          trouser: 0x1f242c,
          skin: 0xe3cfc0,
          sweater: 0xc98b1c,
          rib: 0x996410,
          cap: 0xd99e24,
          capTrim: 0xa67013,
          accent: 0x9e2b25,
          useRaincoatMap: true,
        }
      : characterId === 'clive'
        ? {
            boot: 0x241610,
            trouser: 0x232024,
            skin: 0xdcc4b4,
            sweater: 0x5c1f28,
            rib: 0x3b1318,
            cap: 0x3e352d,
            capTrim: 0x26201b,
            accent: 0xcfa142,
            useRaincoatMap: false,
          }
        : characterId === 'ash'
          ? {
              boot: 0x1a1715,
              trouser: 0x31382e,
              skin: 0xd8c3b4,
              sweater: 0x2c4257,
              rib: 0x1b2b3b,
              cap: 0x3b3533,
              capTrim: 0x24201f,
              accent: 0xe08d36,
              useRaincoatMap: false,
            }
          : {
              boot: 0x1b130f,
              trouser: 0x26232c,
              skin: 0xe2d0c2,
              sweater: 0x16171d,
              rib: 0x0f1015,
              cap: 0x0c0d11,
              capTrim: 0x1a1c24,
              accent: 0x8b6730,
              useRaincoatMap: false,
            };

  const bootMat = new THREE.MeshStandardMaterial({
    color: palette.boot,
    normalMap: mats.raincoat.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: characterId === 'vesper' ? 0.34 : 0.48,
    metalness: 0.08,
  });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x0b0807, roughness: 0.94, metalness: 0.04 });
  const trouserMat = new THREE.MeshStandardMaterial({
    map: mats.residentCoatAlbedo,
    color: palette.trouser,
    normalMap: mats.raincoat.normalMap,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.88,
    metalness: 0.03,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    map: mats.fleshAlbedo,
    color: palette.skin,
    normalMap: mats.fleshNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.62,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x141013, roughness: 0.84, metalness: 0.04 });
  const coatTrimMat = new THREE.MeshStandardMaterial({
    map: mats.raincoat.map,
    color: palette.accent,
    normalMap: mats.raincoat.normalMap,
    normalScale: new THREE.Vector2(0.48, 0.48),
    roughness: 0.58,
    metalness: 0.05,
  });
  const hoodInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x09070a,
    roughness: 0.96,
    side: THREE.BackSide,
  });

  // Articulated Legs (Hip -> Trouser Thigh -> Knee -> Shin + Sculpted Ankle Boot)
  const makeLeg = (zOffset: number) => {
    const hip = new THREE.Group();
    hip.position.set(0, 0.44, zOffset);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.14, 5, 10), trouserMat);
    thigh.position.set(0, -0.1, 0);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.21, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.14, 5, 10), skinMat);
    shin.position.set(0, -0.1, 0);
    knee.add(shin);

    // Sculpted Ankle Boot (cuff + rounded toe vamp + heel + treaded sole)
    const bootGroup = new THREE.Group();
    bootGroup.position.set(0, -0.18, 0);

    const bootAnkle = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.085, 8), bootMat);
    bootAnkle.position.set(0, 0.015, 0);
    bootGroup.add(bootAnkle);

    const bootCuff = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.012, 5, 10), bootMat);
    bootCuff.rotation.x = Math.PI / 2;
    bootCuff.position.set(0, 0.056, 0);
    bootGroup.add(bootCuff);

    const bootVamp = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.085, 5, 8), bootMat);
    bootVamp.rotation.z = Math.PI / 2;
    bootVamp.position.set(0.04, -0.015, 0);
    bootVamp.scale.set(0.85, 1.0, 1.04);
    bootVamp.castShadow = true;
    bootGroup.add(bootVamp);

    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.022, 0.096), soleMat);
    bootSole.position.set(0.036, -0.048, 0);
    bootGroup.add(bootSole);

    const bootWelt = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.008, 6, 12), coatTrimMat);
    bootWelt.rotation.x = Math.PI / 2;
    bootWelt.scale.set(1.25, 0.72, 1);
    bootWelt.position.set(0.036, -0.036, 0);
    bootGroup.add(bootWelt);

    for (let e = 0; e < 2; e++) {
      const eyelet = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), mats.brass);
      eyelet.position.set(0.036 + e * 0.022, 0.005 - e * 0.01, 0.028);
      const eyeletR = eyelet.clone();
      eyeletR.position.z = -0.028;
      bootGroup.add(eyelet, eyeletR);
    }

    const bootHeel = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.026, 0.092), soleMat);
    bootHeel.position.set(-0.015, -0.052, 0);
    bootGroup.add(bootHeel);

    knee.add(bootGroup);

    bodyPivot.add(hip);
    return { hip, knee };
  };

  const legL = makeLeg(0.09);
  const legR = makeLeg(-0.09);

  const sweaterMat = new THREE.MeshStandardMaterial({
    map: palette.useRaincoatMap ? mats.raincoat.map : mats.residentCoatAlbedo,
    color: palette.sweater,
    normalMap: mats.raincoat.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: palette.useRaincoatMap ? 0.54 : 0.9,
    metalness: 0.04,
  });
  const sweaterRibMat = new THREE.MeshStandardMaterial({
    color: palette.rib,
    normalMap: mats.raincoat.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.92,
    metalness: 0.03,
  });
  const hatFeltMat = new THREE.MeshStandardMaterial({
    color: palette.cap,
    normalMap: mats.raincoat.normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.88,
    metalness: 0.04,
  });
  const faceShadowMat = new THREE.MeshBasicMaterial({ color: 0x030305 });
  const hatBandMat = new THREE.MeshStandardMaterial({
    color: palette.accent,
    roughness: 0.5,
    metalness: 0.38,
  });

  // Upper Torso — Distinct silhouette per selectable character
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.42, 0);
  bodyPivot.add(torsoGroup);

  const sweaterProfile =
    characterId === 'vesper'
      ? [
          new THREE.Vector2(0.28, -0.06),
          new THREE.Vector2(0.245, 0.08),
          new THREE.Vector2(0.21, 0.24),
          new THREE.Vector2(0.195, 0.38),
          new THREE.Vector2(0.188, 0.49),
          new THREE.Vector2(0.145, 0.55),
          new THREE.Vector2(0.115, 0.57),
        ]
      : characterId === 'ash'
        ? [
            new THREE.Vector2(0.24, -0.03),
            new THREE.Vector2(0.215, 0.1),
            new THREE.Vector2(0.188, 0.24),
            new THREE.Vector2(0.21, 0.38),
            new THREE.Vector2(0.22, 0.48),
            new THREE.Vector2(0.16, 0.55),
            new THREE.Vector2(0.118, 0.57),
          ]
        : characterId === 'clive'
          ? [
              new THREE.Vector2(0.215, -0.02),
              new THREE.Vector2(0.205, 0.1),
              new THREE.Vector2(0.188, 0.25),
              new THREE.Vector2(0.205, 0.38),
              new THREE.Vector2(0.20, 0.49),
              new THREE.Vector2(0.15, 0.55),
              new THREE.Vector2(0.116, 0.57),
            ]
          : [
              new THREE.Vector2(0.185, 0.0),
              new THREE.Vector2(0.19, 0.08),
              new THREE.Vector2(0.175, 0.22),
              new THREE.Vector2(0.192, 0.36),
              new THREE.Vector2(0.188, 0.48),
              new THREE.Vector2(0.145, 0.55),
              new THREE.Vector2(0.112, 0.57),
            ];
  const sweaterGeo = new THREE.LatheGeometry(sweaterProfile, 24);
  const sweater = new THREE.Mesh(sweaterGeo, sweaterMat);
  sweater.castShadow = true;
  sweater.receiveShadow = true;
  torsoGroup.add(sweater);

  // Ribbed Bottom Hem & Collar
  const hemRadius = characterId === 'vesper' ? 0.265 : characterId === 'ash' ? 0.232 : characterId === 'clive' ? 0.212 : 0.182;
  const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(hemRadius, 0.022, 8, 24), sweaterRibMat);
  hemTrim.rotation.x = Math.PI / 2;
  hemTrim.position.y = characterId === 'vesper' ? -0.03 : 0.02;
  torsoGroup.add(hemTrim);

  // Vertical knit seam detail along sweater front & sides
  [-0.085, 0, 0.085].forEach((sz) => {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.48, 0.012), sweaterRibMat);
    seam.position.set(0.176 - Math.abs(sz) * 0.22, 0.28, sz);
    torsoGroup.add(seam);
  });

  // Character-specific torso accessories
  if (characterId === 'vesper') {
    // Raincoat brass toggle buttons & trailing crimson scarf
    for (let i = 0; i < 4; i++) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.018, 8), mats.brass);
      btn.rotation.z = Math.PI / 2;
      btn.position.set(0.2 - i * 0.01 + (i === 3 ? 0.035 : 0), 0.44 - i * 0.115, 0);
      torsoGroup.add(btn);
    }
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0x9e2b25, roughness: 0.9 });
    const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.036, 8, 20), scarfMat);
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.set(0, 0.54, 0);
    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.075), scarfMat);
    scarfTail.position.set(-0.18, 0.42, 0.06);
    scarfTail.rotation.z = -0.35;
    torsoGroup.add(scarfRing, scarfTail);
  } else if (characterId === 'clive') {
    // Double-breasted brass buttons, leather satchel & watch fob
    for (let row = 0; row < 3; row++) {
      [-0.048, 0.048].forEach((bz) => {
        const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.018, 8), mats.brass);
        btn.rotation.z = Math.PI / 2;
        btn.position.set(0.194, 0.4 - row * 0.11, bz);
        torsoGroup.add(btn);
      });
    }
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x2c1b12, roughness: 0.62 });
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.018, 6, 18), strapMat);
    strap.position.set(0.01, 0.29, 0);
    strap.rotation.y = Math.PI / 2;
    strap.rotation.x = 0.55;
    const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.16), strapMat);
    satchel.position.set(-0.04, 0.14, -0.2);
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.03), mats.brass);
    clasp.position.set(-0.04, 0.16, -0.285);
    torsoGroup.add(strap, satchel, clasp);
  } else if (characterId === 'ash') {
    // Flared cloak capelet & leather utility belt with pouches
    const capelet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.28, 0.22, 18),
      new THREE.MeshStandardMaterial({ color: 0x213142, roughness: 0.9 })
    );
    capelet.position.set(-0.01, 0.45, 0);
    capelet.castShadow = true;
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.65 });
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.198, 0.02, 8, 22), beltMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.set(0, 0.18, 0);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.045, 0.055), mats.brass);
    buckle.position.set(0.205, 0.18, 0);
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.085, 0.065), beltMat);
    pouch.position.set(0.02, 0.16, -0.21);
    torsoGroup.add(capelet, belt, buckle, pouch);
  }

  const shoulderCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, characterId === 'vesper' ? 0.21 : 0.2, 0.14, 20),
    sweaterMat
  );
  shoulderCap.position.set(0, 0.485, 0);
  shoulderCap.castShadow = true;
  torsoGroup.add(shoulderCap);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.036, 10, 20), sweaterRibMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.545, 0);
  torsoGroup.add(collar);

  // Sculpted Head with Expressive Visible Face beneath the Black Cap
  const headGroup = new THREE.Group();
  headGroup.position.set(0.01, 0.655, 0);
  torsoGroup.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.11, 12), skinMat);
  neck.position.set(0, -0.075, 0);
  headGroup.add(neck);

  // Full sculpted head sphere & soft jaw
  const faceSphere = new THREE.Mesh(new THREE.SphereGeometry(0.128, 22, 18), skinMat);
  faceSphere.position.set(0.01, 0.0, 0);
  faceSphere.scale.set(1.0, 1.06, 0.94);
  faceSphere.castShadow = true;
  faceSphere.receiveShadow = true;
  headGroup.add(faceSphere);

  const jawShade = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), skinMat);
  jawShade.position.set(0.036, -0.044, 0);
  jawShade.scale.set(0.92, 0.72, 0.8);
  headGroup.add(jawShade);

  // Ears on both sides of the head
  [-0.116, 0.116].forEach((ez) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), skinMat);
    ear.position.set(-0.004, -0.008, ez);
    ear.scale.set(0.68, 1.05, 0.55);
    headGroup.add(ear);
  });

  // Subtle nose bridge facing +X
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), skinMat);
  nose.position.set(0.136, -0.014, 0);
  nose.scale.set(1.25, 0.88, 0.78);
  headGroup.add(nose);

  // Expressive eyes, sclera, dark pupils, tiny catchlights, and soft brows
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.25 });
  const eyePupilMat = new THREE.MeshStandardMaterial({ color: 0x101116, roughness: 0.15 });
  const eyeCatchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x201918, roughness: 0.85 });

  [-0.042, 0.042].forEach((ez) => {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), eyeWhiteMat);
    sclera.position.set(0.114, 0.012, ez);
    sclera.scale.set(0.55, 1.08, 0.92);
    headGroup.add(sclera);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 10, 10), eyePupilMat);
    pupil.position.set(0.123, 0.011, ez * 0.98);
    pupil.scale.set(0.55, 1.08, 0.95);
    headGroup.add(pupil);

    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.0046, 6, 6), eyeCatchMat);
    catchlight.position.set(0.13, 0.018, ez - 0.005);
    headGroup.add(catchlight);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.009, 0.036), browMat);
    brow.position.set(0.12, 0.04, ez);
    brow.rotation.x = ez > 0 ? 0.1 : -0.1;
    headGroup.add(brow);
  });

  // Subtle closed mouth line
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.01, 0.007, 0.036),
    new THREE.MeshStandardMaterial({ color: 0x6e4a44, roughness: 0.78 })
  );
  mouth.position.set(0.122, -0.052, 0);
  headGroup.add(mouth);

  // Distinct headwear per character
  const capMat = new THREE.MeshStandardMaterial({
    color: palette.cap,
    roughness: characterId === 'vesper' ? 0.52 : 0.78,
    metalness: 0.08,
  });
  const capTrimMat = new THREE.MeshStandardMaterial({
    color: palette.capTrim,
    roughness: 0.65,
    metalness: 0.14,
  });

  const hatPivot = new THREE.Group();
  hatPivot.position.set(0.0, 0.058, 0);
  hatPivot.rotation.z = -0.05;
  headGroup.add(hatPivot);

  if (characterId === 'vesper') {
    // Deep iconic yellow rain hood framing the face
    const hoodShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.165, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.64),
      capMat
    );
    hoodShell.position.set(-0.02, -0.04, 0);
    hoodShell.scale.set(1.12, 1.15, 1.06);
    hoodShell.rotation.z = 0.22;
    hoodShell.castShadow = true;
    const hoodPeak = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.22, 10),
      capMat
    );
    hoodPeak.position.set(-0.14, 0.06, 0);
    hoodPeak.rotation.z = 1.1;
    const hoodRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.15, 0.022, 8, 22, Math.PI * 1.18),
      capTrimMat
    );
    hoodRim.rotation.y = Math.PI / 2;
    hoodRim.rotation.x = -0.45;
    hoodRim.position.set(0.078, -0.015, 0);
    hatPivot.add(hoodShell, hoodPeak, hoodRim);
  } else if (characterId === 'clive') {
    // Classic tweed flat cap with slanted crown & short stitched brim
    const flatCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      capMat
    );
    flatCrown.scale.set(1.18, 0.56, 1.02);
    flatCrown.position.set(0.015, -0.005, 0);
    flatCrown.rotation.z = -0.08;
    flatCrown.castShadow = true;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.16, 0.018, 16, 1, false, -Math.PI * 0.42, Math.PI * 0.84), capTrimMat);
    brim.position.set(0.085, -0.014, 0);
    brim.rotation.y = Math.PI * 0.5;
    brim.scale.set(1.0, 1.0, 0.72);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.142, 0.032, 20), hatBandMat);
    band.position.set(-0.004, -0.004, 0);
    hatPivot.add(flatCrown, brim, band);
  } else if (characterId === 'ash') {
    // Knitted watchman beanie + brass welding goggles with glowing amber lenses
    const beanie = new THREE.Mesh(
      new THREE.SphereGeometry(0.146, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      capMat
    );
    beanie.scale.set(1.04, 1.08, 0.99);
    beanie.position.set(-0.008, -0.006, 0);
    beanie.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.026, 8, 22), capTrimMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(-0.005, 0.002, 0);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), capTrimMat);
    pom.position.set(-0.03, 0.155, 0);
    hatPivot.add(beanie, cuff, pom);

    // Brass goggles strap + twin lenses resting on forehead
    const gStrap = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.014, 6, 22), new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.75 }));
    gStrap.rotation.x = Math.PI / 2;
    gStrap.position.set(-0.005, 0.028, 0);
    hatPivot.add(gStrap);
    const lensMat = new THREE.MeshStandardMaterial({ color: 0xffc668, emissive: 0xc26e16, emissiveIntensity: 0.45, roughness: 0.12, metalness: 0.25 });
    [-0.048, 0.048].forEach((gz) => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.039, 0.036, 14), mats.brass);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(0.136, 0.028, gz);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.028, 12), lensMat);
      lens.rotation.y = Math.PI / 2;
      lens.position.set(0.155, 0.028, gz);
      hatPivot.add(cup, lens);
    });
  } else {
    // Classic Mote black cap
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.142, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      capMat
    );
    capDome.scale.set(1.06, 0.92, 0.98);
    capDome.position.set(-0.008, -0.006, 0);
    capDome.castShadow = true;
    capDome.receiveShadow = true;
    hatPivot.add(capDome);

    [0, Math.PI / 3, -Math.PI / 3].forEach((ry) => {
      const seam = new THREE.Mesh(
        new THREE.TorusGeometry(0.141, 0.005, 5, 16, Math.PI * 0.95),
        capTrimMat
      );
      seam.rotation.y = ry;
      seam.position.set(-0.008, -0.006, 0);
      seam.scale.set(1.04, 0.92, 0.97);
      hatPivot.add(seam);
    });
    const topButton = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), capTrimMat);
    topButton.position.set(-0.008, 0.125, 0);
    hatPivot.add(topButton);

    const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.136, 0.14, 0.036, 22), capTrimMat);
    capBand.position.set(-0.006, 0.004, 0);
    capBand.scale.set(1.05, 1, 0.97);
    hatPivot.add(capBand);

    const backStrap = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.022, 0.08), capMat);
    backStrap.position.set(-0.142, 0.002, 0);
    const backBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.026, 0.022), mats.brass);
    backBuckle.position.set(-0.15, 0.002, 0);
    hatPivot.add(backStrap, backBuckle);

    const visorGeo = new THREE.CylinderGeometry(0.16, 0.19, 0.022, 18, 1, false, -Math.PI * 0.42, Math.PI * 0.84);
    const visor = new THREE.Mesh(visorGeo, capMat);
    visor.position.set(0.092, -0.008, 0);
    visor.rotation.y = Math.PI * 0.5;
    visor.rotation.z = -0.14;
    visor.scale.set(1.08, 1.0, 0.82);
    visor.castShadow = true;
    visor.receiveShadow = true;
    hatPivot.add(visor);
  }

  void faceShadowMat;
  void hatFeltMat;
  void hatBandMat;
  void coatTrimMat;
  void hoodInteriorMat;

  // Articulated 2-Segment Arms (Shoulder -> Elbow -> Forearm + Cuff + Hand with Fingers)
  const makeHand = (parent: THREE.Group, mirrorZ: number) => {
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), skinMat);
    palm.scale.set(0.95, 1.15, 0.76);
    palm.position.set(0.008, -0.156, 0);
    parent.add(palm);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.018, 4, 6), skinMat);
    thumb.position.set(0.022, -0.154, mirrorZ * 0.024);
    thumb.rotation.x = mirrorZ * 0.45;
    thumb.rotation.z = 0.25;
    parent.add(thumb);

    for (let f = -1.5; f <= 1.5; f += 1) {
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0075, 0.026, 4, 6), skinMat);
      finger.position.set(0.016, -0.184, f * 0.01);
      finger.rotation.z = 0.22;
      parent.add(finger);
    }
  };

  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(0, 0.47, -0.185);
  torsoGroup.add(leftShoulder);

  const lUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.1, 6, 12), sweaterMat);
  lUpper.position.set(0, -0.075, 0);
  lUpper.castShadow = true;
  leftShoulder.add(lUpper);

  const leftElbow = new THREE.Group();
  leftElbow.position.set(0, -0.145, 0);
  leftShoulder.add(leftElbow);

  const lFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.095, 6, 12), sweaterMat);
  lFore.position.set(0, -0.062, 0);
  lFore.castShadow = true;
  leftElbow.add(lFore);

  const lCuff = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.013, 6, 12), sweaterRibMat);
  lCuff.rotation.x = Math.PI / 2;
  lCuff.position.set(0, -0.122, 0);
  leftElbow.add(lCuff);
  makeHand(leftElbow, 1);

  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(0.02, 0.47, 0.185);
  torsoGroup.add(rightShoulder);

  const rUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.1, 6, 12), sweaterMat);
  rUpper.position.set(0, -0.075, 0);
  rUpper.castShadow = true;
  rightShoulder.add(rUpper);

  const rightElbow = new THREE.Group();
  rightElbow.position.set(0, -0.145, 0);
  rightShoulder.add(rightElbow);

  const rFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.095, 6, 12), sweaterMat);
  rFore.position.set(0, -0.062, 0);
  rFore.castShadow = true;
  rightElbow.add(rFore);

  const rCuff = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.013, 6, 12), sweaterRibMat);
  rCuff.rotation.x = Math.PI / 2;
  rCuff.position.set(0, -0.122, 0);
  rightElbow.add(rCuff);
  makeHand(rightElbow, -1);

  // Detailed Hinged Brass Oil Lighter held in Right Hand (stows when climbing)
  const lighterGroup = new THREE.Group();
  lighterGroup.position.set(0.028, -0.165, 0);
  lighterGroup.rotation.z = -1.18;
  rightElbow.add(lighterGroup);

  const lighterBody = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.088, 0.042), mats.brass);
  lighterGroup.add(lighterBody);

  const lighterLid = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.044, 0.042), mats.brass);
  lighterLid.position.set(-0.04, 0.05, 0);
  lighterLid.rotation.z = 0.72;
  lighterGroup.add(lighterLid);

  const sparkWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.022, 10), mats.iron);
  sparkWheel.rotation.x = Math.PI / 2;
  sparkWheel.position.set(0.018, 0.044, 0);
  lighterGroup.add(sparkWheel);

  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.02, 6), hairMat);
  wick.position.set(0, 0.052, 0);
  lighterGroup.add(wick);

  const flameBuilt = createFlameCluster(0.92, 0xff8524, 0xfff3c8);
  const flameMesh = flameBuilt.group;
  flameMesh.position.set(0, 0.058, 0);
  lighterGroup.add(flameMesh);

  const flameHalo = flameBuilt.halo;

  const lighterLight = new THREE.PointLight(0xff9436, 2.6, 8.2, 1.65);
  lighterLight.position.set(0.24, -0.02, 0.08);
  rightShoulder.add(lighterLight);

  return {
    root,
    bodyPivot,
    torsoGroup,
    headGroup,
    leftHip: legL.hip,
    leftKnee: legL.knee,
    rightHip: legR.hip,
    rightKnee: legR.knee,
    leftShoulder,
    leftElbow,
    rightShoulder,
    rightElbow,
    lighterGroup,
    flameMesh,
    flameHalo,
    lighterLight,
    contactShadow,
  };
}

type MonsterHeadgear =
  | 'chef_toque'
  | 'flat_cap'
  | 'bowler'
  | 'bell_helm'
  | 'stoker_cap'
  | 'top_hat'
  | 'archivist_cap'
  | 'matron_bun'
  | 'bridal_veil'
  | 'nurse_cap'
  | 'widow_bonnet'
  | 'balding_wisps';

type MonsterFaceDetail = 'stitches' | 'mustache' | 'spectacles' | 'monocle' | 'bandage' | 'whiskers';
type MonsterOutfitProp = 'apron_cleaver' | 'bell_collar' | 'shawl' | 'suspenders' | 'tool_belt' | 'key_ring';
type MonsterBodyShape =
  | 'hulking_apron'
  | 'hunched_spindle'
  | 'bell_cloak'
  | 'layered_tweed'
  | 'bridal_gown'
  | 'stoker_tank';
type MonsterHeadShape =
  | 'bulbous_chef'
  | 'clockwork_mask'
  | 'tall_porcelain'
  | 'sack_hood'
  | 'gas_mask'
  | 'crowned_spire';
type MonsterHandProp =
  | 'cleaver'
  | 'wrench'
  | 'tuning_fork'
  | 'shears'
  | 'bell_clapper'
  | 'book_tome'
  | 'boat_hook'
  | 'none';

interface MonsterPersona {
  coatColor: number;
  fleshColor: number;
  bruiseColor: number;
  apronColor: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  bodyShape: MonsterBodyShape;
  headShape: MonsterHeadShape;
  headgear: MonsterHeadgear;
  faceDetail: MonsterFaceDetail;
  outfitProp: MonsterOutfitProp;
  handProp: MonsterHandProp;
  glintColor: number;
  lanternColor: number;
}

const MONSTER_PERSONAS: Record<string, MonsterPersona> = {
  // Act I — Dining Hall & Kitchens
  brute_1: {
    coatColor: 0x453733, fleshColor: 0xb79d8c, bruiseColor: 0x5c3631, apronColor: 0x7c6d5c,
    scaleX: 1.14, scaleY: 0.96, scaleZ: 1.14,
    bodyShape: 'hulking_apron', headShape: 'bulbous_chef', headgear: 'chef_toque',
    faceDetail: 'stitches', outfitProp: 'apron_cleaver', handProp: 'cleaver',
    glintColor: 0xebb052, lanternColor: 0xff9b38,
  },
  brute_2: {
    coatColor: 0x3b2828, fleshColor: 0xa6897a, bruiseColor: 0x662928, apronColor: 0x573b36,
    scaleX: 1.08, scaleY: 1.05, scaleZ: 1.08,
    bodyShape: 'layered_tweed', headShape: 'bulbous_chef', headgear: 'flat_cap',
    faceDetail: 'mustache', outfitProp: 'apron_cleaver', handProp: 'cleaver',
    glintColor: 0xe69c45, lanternColor: 0xff8a30,
  },
  brute_3: {
    coatColor: 0x373c33, fleshColor: 0xc2ab96, bruiseColor: 0x603835, apronColor: 0x7a6b5c,
    scaleX: 0.96, scaleY: 0.97, scaleZ: 0.98,
    bodyShape: 'hunched_spindle', headShape: 'sack_hood', headgear: 'balding_wisps',
    faceDetail: 'bandage', outfitProp: 'suspenders', handProp: 'wrench',
    glintColor: 0xebb85d, lanternColor: 0xffa042,
  },
  keeper_ash: {
    coatColor: 0x243140, fleshColor: 0xa99b8e, bruiseColor: 0x523939, apronColor: 0x4a4238,
    scaleX: 0.90, scaleY: 1.12, scaleZ: 0.90,
    bodyShape: 'hunched_spindle', headShape: 'sack_hood', headgear: 'bell_helm',
    faceDetail: 'spectacles', outfitProp: 'key_ring', handProp: 'bell_clapper',
    glintColor: 0xf2c26b, lanternColor: 0xffad4a,
  },
  // Act II — Sunken Scullery & Boilers
  s_brute_1: {
    coatColor: 0x4a3b2e, fleshColor: 0xb99a85, bruiseColor: 0x61312c, apronColor: 0x615346,
    scaleX: 1.06, scaleY: 0.98, scaleZ: 1.08,
    bodyShape: 'hulking_apron', headShape: 'bulbous_chef', headgear: 'chef_toque',
    faceDetail: 'mustache', outfitProp: 'apron_cleaver', handProp: 'cleaver',
    glintColor: 0xf0a848, lanternColor: 0xff9232,
  },
  s_brute_2: {
    coatColor: 0x2f2523, fleshColor: 0x9b867b, bruiseColor: 0x542c29, apronColor: 0x5c4236,
    scaleX: 1.12, scaleY: 1.04, scaleZ: 1.10,
    bodyShape: 'stoker_tank', headShape: 'gas_mask', headgear: 'balding_wisps',
    faceDetail: 'stitches', outfitProp: 'tool_belt', handProp: 'wrench',
    glintColor: 0xf58438, lanternColor: 0xff7020,
  },
  s_keeper_1: {
    coatColor: 0x23282e, fleshColor: 0x8f827a, bruiseColor: 0x4a2f2e, apronColor: 0x3b3530,
    scaleX: 1.0, scaleY: 1.07, scaleZ: 0.97,
    bodyShape: 'stoker_tank', headShape: 'clockwork_mask', headgear: 'stoker_cap',
    faceDetail: 'whiskers', outfitProp: 'tool_belt', handProp: 'wrench',
    glintColor: 0xf7b04d, lanternColor: 0xff9636,
  },
  s_brute_3: {
    coatColor: 0x3c402c, fleshColor: 0xb49f89, bruiseColor: 0x5c3a32, apronColor: 0x6b6650,
    scaleX: 1.06, scaleY: 0.93, scaleZ: 1.08,
    bodyShape: 'layered_tweed', headShape: 'sack_hood', headgear: 'flat_cap',
    faceDetail: 'whiskers', outfitProp: 'suspenders', handProp: 'cleaver',
    glintColor: 0xebb052, lanternColor: 0xff9b38,
  },
  // Act III — Clockwork Belfry
  b_keeper_1: {
    coatColor: 0x212c3c, fleshColor: 0xb2a398, bruiseColor: 0x593a38, apronColor: 0x46484e,
    scaleX: 0.98, scaleY: 1.08, scaleZ: 0.98,
    bodyShape: 'bell_cloak', headShape: 'clockwork_mask', headgear: 'bell_helm',
    faceDetail: 'monocle', outfitProp: 'bell_collar', handProp: 'tuning_fork',
    glintColor: 0xf0be5c, lanternColor: 0xffa642,
  },
  b_keeper_2: {
    coatColor: 0x312e3d, fleshColor: 0xa6948a, bruiseColor: 0x543436, apronColor: 0x44404a,
    scaleX: 0.94, scaleY: 1.08, scaleZ: 0.94,
    bodyShape: 'hunched_spindle', headShape: 'clockwork_mask', headgear: 'bowler',
    faceDetail: 'spectacles', outfitProp: 'key_ring', handProp: 'tuning_fork',
    glintColor: 0xe6ad53, lanternColor: 0xff9d3c,
  },
  b_brute_1: {
    coatColor: 0x473827, fleshColor: 0xa48d7e, bruiseColor: 0x57332c, apronColor: 0x5e4d3a,
    scaleX: 1.16, scaleY: 1.02, scaleZ: 1.12,
    bodyShape: 'stoker_tank', headShape: 'bulbous_chef', headgear: 'stoker_cap',
    faceDetail: 'mustache', outfitProp: 'tool_belt', handProp: 'bell_clapper',
    glintColor: 0xeba749, lanternColor: 0xff902e,
  },
  b_matron_1: {
    coatColor: 0x3e2a45, fleshColor: 0xe2dad0, bruiseColor: 0x742228, apronColor: 0x4a3d52,
    scaleX: 0.88, scaleY: 1.14, scaleZ: 0.88,
    bodyShape: 'bridal_gown', headShape: 'tall_porcelain', headgear: 'matron_bun',
    faceDetail: 'bandage', outfitProp: 'shawl', handProp: 'tuning_fork',
    glintColor: 0xe04838, lanternColor: 0xff6242,
  },
  // Act IV — Dollmaker's Archive
  a_matron_1: {
    coatColor: 0x34243e, fleshColor: 0xd8cfc2, bruiseColor: 0x6f232b, apronColor: 0x493b52,
    scaleX: 0.90, scaleY: 1.13, scaleZ: 0.90,
    bodyShape: 'bell_cloak', headShape: 'crowned_spire', headgear: 'widow_bonnet',
    faceDetail: 'monocle', outfitProp: 'shawl', handProp: 'shears',
    glintColor: 0xe04838, lanternColor: 0xff6848,
  },
  a_keeper_1: {
    coatColor: 0x26333d, fleshColor: 0xb0a094, bruiseColor: 0x543838, apronColor: 0x42444d,
    scaleX: 0.86, scaleY: 1.16, scaleZ: 0.88,
    bodyShape: 'hunched_spindle', headShape: 'tall_porcelain', headgear: 'archivist_cap',
    faceDetail: 'spectacles', outfitProp: 'key_ring', handProp: 'book_tome',
    glintColor: 0xedc266, lanternColor: 0xffab4d,
  },
  a_matron_2: {
    coatColor: 0x2f2f3d, fleshColor: 0xc9c0b8, bruiseColor: 0x5e2836, apronColor: 0x40404f,
    scaleX: 0.93, scaleY: 1.09, scaleZ: 0.92,
    bodyShape: 'bell_cloak', headShape: 'tall_porcelain', headgear: 'widow_bonnet',
    faceDetail: 'spectacles', outfitProp: 'key_ring', handProp: 'book_tome',
    glintColor: 0xe85a48, lanternColor: 0xff7452,
  },
  a_matron_3: {
    coatColor: 0x4c444b, fleshColor: 0xe8e2d9, bruiseColor: 0x7c2931, apronColor: 0x78706c,
    scaleX: 0.89, scaleY: 1.06, scaleZ: 0.90,
    bodyShape: 'bridal_gown', headShape: 'sack_hood', headgear: 'bridal_veil',
    faceDetail: 'stitches', outfitProp: 'shawl', handProp: 'none',
    glintColor: 0xe84d3c, lanternColor: 0xff6a4a,
  },
  // Act V — Pale Conservatory
  c_matron_1: {
    coatColor: 0x213d37, fleshColor: 0xd0c9be, bruiseColor: 0x5c2930, apronColor: 0x3b4d48,
    scaleX: 0.94, scaleY: 1.05, scaleZ: 0.94,
    bodyShape: 'layered_tweed', headShape: 'gas_mask', headgear: 'nurse_cap',
    faceDetail: 'bandage', outfitProp: 'shawl', handProp: 'shears',
    glintColor: 0x6ce89c, lanternColor: 0x98ffaa,
  },
  c_matron_2: {
    coatColor: 0x38283e, fleshColor: 0xc6beb6, bruiseColor: 0x612734, apronColor: 0x493f54,
    scaleX: 0.93, scaleY: 1.15, scaleZ: 0.92,
    bodyShape: 'hunched_spindle', headShape: 'clockwork_mask', headgear: 'top_hat',
    faceDetail: 'monocle', outfitProp: 'suspenders', handProp: 'tuning_fork',
    glintColor: 0xe66445, lanternColor: 0xff7d58,
  },
  c_keeper_1: {
    coatColor: 0x263532, fleshColor: 0xa69b8d, bruiseColor: 0x4e3932, apronColor: 0x3d4d47,
    scaleX: 1.0, scaleY: 1.03, scaleZ: 0.98,
    bodyShape: 'layered_tweed', headShape: 'bulbous_chef', headgear: 'bowler',
    faceDetail: 'whiskers', outfitProp: 'tool_belt', handProp: 'shears',
    glintColor: 0xebba5b, lanternColor: 0xffaa44,
  },
  c_matron_3: {
    coatColor: 0x283a44, fleshColor: 0xd9d4cb, bruiseColor: 0x642d37, apronColor: 0x47535c,
    scaleX: 0.96, scaleY: 1.03, scaleZ: 0.96,
    bodyShape: 'bell_cloak', headShape: 'tall_porcelain', headgear: 'bowler',
    faceDetail: 'bandage', outfitProp: 'key_ring', handProp: 'shears',
    glintColor: 0xe2503e, lanternColor: 0xff6b48,
  },
  // Act VI — Grand Spire & Moonlit Pier
  f_brute_1: {
    coatColor: 0x4c2424, fleshColor: 0xb19484, bruiseColor: 0x612b28, apronColor: 0x5c433c,
    scaleX: 1.18, scaleY: 1.06, scaleZ: 1.15,
    bodyShape: 'hulking_apron', headShape: 'crowned_spire', headgear: 'top_hat',
    faceDetail: 'stitches', outfitProp: 'apron_cleaver', handProp: 'cleaver',
    glintColor: 0xf0a642, lanternColor: 0xff8b2e,
  },
  f_keeper_1: {
    coatColor: 0x222c3b, fleshColor: 0xaa9c90, bruiseColor: 0x503435, apronColor: 0x3d4552,
    scaleX: 1.05, scaleY: 1.14, scaleZ: 1.04,
    bodyShape: 'stoker_tank', headShape: 'clockwork_mask', headgear: 'bell_helm',
    faceDetail: 'mustache', outfitProp: 'bell_collar', handProp: 'bell_clapper',
    glintColor: 0xf5c462, lanternColor: 0xffb347,
  },
  f_matron_1: {
    coatColor: 0x3a2638, fleshColor: 0xdad0c5, bruiseColor: 0x721e28, apronColor: 0x4f384c,
    scaleX: 0.92, scaleY: 1.08, scaleZ: 0.91,
    bodyShape: 'bridal_gown', headShape: 'crowned_spire', headgear: 'matron_bun',
    faceDetail: 'bandage', outfitProp: 'shawl', handProp: 'shears',
    glintColor: 0xe84232, lanternColor: 0xff5a3c,
  },
  f_matron_2: {
    coatColor: 0x1e2c3e, fleshColor: 0xcbc2b7, bruiseColor: 0x5a2834, apronColor: 0x3e4859,
    scaleX: 0.98, scaleY: 1.08, scaleZ: 0.98,
    bodyShape: 'layered_tweed', headShape: 'sack_hood', headgear: 'archivist_cap',
    faceDetail: 'monocle', outfitProp: 'key_ring', handProp: 'boat_hook',
    glintColor: 0x7ee0ff, lanternColor: 0x8ad6ff,
  },
};

function resolveMonsterPersona(variant: MonsterVariant, monsterId: string): MonsterPersona {
  if (monsterId && MONSTER_PERSONAS[monsterId]) {
    return MONSTER_PERSONAS[monsterId];
  }
  return {
    coatColor: variant === 'scullery_brute' ? 0x453733 : variant === 'bell_keeper' ? 0x2b3441 : 0x392e41,
    fleshColor: variant === 'pale_matron' ? 0xdcd4c8 : 0xb79d8c,
    bruiseColor: variant === 'pale_matron' ? 0x742228 : 0x5c3631,
    apronColor: 0x6e5f52,
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
    bodyShape: variant === 'scullery_brute' ? 'hulking_apron' : variant === 'bell_keeper' ? 'hunched_spindle' : 'bell_cloak',
    headShape: variant === 'scullery_brute' ? 'bulbous_chef' : variant === 'bell_keeper' ? 'clockwork_mask' : 'tall_porcelain',
    headgear: variant === 'bell_keeper' ? 'bell_helm' : variant === 'pale_matron' ? 'matron_bun' : 'chef_toque',
    faceDetail: variant === 'scullery_brute' ? 'stitches' : 'spectacles',
    outfitProp: variant === 'scullery_brute' ? 'apron_cleaver' : variant === 'bell_keeper' ? 'bell_collar' : 'shawl',
    handProp: variant === 'scullery_brute' ? 'cleaver' : variant === 'bell_keeper' ? 'bell_clapper' : 'none',
    glintColor: variant === 'pale_matron' ? 0xe04838 : 0xebb052,
    lanternColor: variant === 'pale_matron' ? 0xff6242 : 0xff9b38,
  };
}

export function createMonster(
  variant: MonsterVariant,
  mats: MaterialLibrary,
  _castSpotShadows: boolean,
  monsterId = ''
): MonsterRig {
  const persona = resolveMonsterPersona(variant, monsterId);
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.9), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  const torsoPivot = new THREE.Group();
  torsoPivot.scale.set(persona.scaleX, persona.scaleY, persona.scaleZ);
  root.add(torsoPivot);

  const coatMat = new THREE.MeshStandardMaterial({
    map: mats.residentCoatAlbedo,
    color: persona.coatColor,
    normalMap: mats.raincoat.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.88,
    metalness: 0.04,
  });

  const fleshMat =
    variant === 'pale_matron'
      ? new THREE.MeshStandardMaterial({
          map: mats.crackedPorcelain,
          normalMap: mats.fleshNormal,
          normalScale: new THREE.Vector2(0.55, 0.55),
          color: persona.fleshColor,
          roughness: 0.24,
          metalness: 0.04,
        })
      : new THREE.MeshStandardMaterial({
          map: mats.fleshAlbedo,
          color: persona.fleshColor,
          normalMap: mats.fleshNormal,
          normalScale: new THREE.Vector2(1.38, 1.38),
          roughness: 0.62,
          metalness: 0.03,
        });

  const bruisedFleshMat = new THREE.MeshStandardMaterial({
    map: mats.fleshAlbedo,
    color: persona.bruiseColor,
    normalMap: mats.fleshNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.58,
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x191310,
    normalMap: mats.raincoat.normalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.54,
    metalness: 0.12,
  });
  const accentRedMat = new THREE.MeshStandardMaterial({ color: 0x7b2323, roughness: 0.78 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x0b0807, roughness: 0.94 });

  // Articulated Heavy Stomping Legs with Sculpted Leather Boots
  const makeMonsterLeg = (zOffset: number) => {
    const hip = new THREE.Group();
    hip.position.set(0, 1.08, zOffset);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.195, 0.38, 8, 12), coatMat);
    thigh.position.set(0, -0.28, 0);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.54, 0);
    hip.add(knee);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.125, 0.42, 12), mats.skinShadow);
    calf.position.set(0, -0.22, 0);
    calf.castShadow = true;
    knee.add(calf);

    // Sculpted heavy leather boot
    const bootGroup = new THREE.Group();
    bootGroup.position.set(0, -0.43, 0);

    const bootAnkle = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.145, 0.16, 12), leatherMat);
    bootAnkle.position.set(0, 0.03, 0);
    bootAnkle.castShadow = true;
    bootGroup.add(bootAnkle);

    const bootToe = new THREE.Mesh(new THREE.CapsuleGeometry(0.132, 0.22, 8, 12), leatherMat);
    bootToe.rotation.z = Math.PI / 2;
    bootToe.position.set(0.12, -0.025, 0);
    bootToe.scale.set(0.75, 1.0, 1.08);
    bootToe.castShadow = true;
    bootGroup.add(bootToe);

    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.055, 0.28), soleMat);
    bootSole.position.set(0.1, -0.1, 0);
    bootSole.castShadow = true;
    bootGroup.add(bootSole);

    const bootHeel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.065, 0.27), soleMat);
    bootHeel.position.set(-0.04, -0.11, 0);
    bootGroup.add(bootHeel);

    knee.add(bootGroup);

    torsoPivot.add(hip);
    return { hip, knee };
  };

  const legL = makeMonsterLeg(0.28);
  const legR = makeMonsterLeg(-0.28);

  // Sculpted Silhouette-Differentiated Coat Torso
  const coatProfile =
    persona.bodyShape === 'bell_cloak'
      ? [
          new THREE.Vector2(0.92, 0.0),
          new THREE.Vector2(0.78, 0.42),
          new THREE.Vector2(0.62, 0.85),
          new THREE.Vector2(0.46, 1.25),
          new THREE.Vector2(0.36, 1.56),
          new THREE.Vector2(0.28, 1.72),
        ]
      : persona.bodyShape === 'bridal_gown'
        ? [
            new THREE.Vector2(0.86, 0.0),
            new THREE.Vector2(0.68, 0.35),
            new THREE.Vector2(0.44, 0.78),
            new THREE.Vector2(0.34, 1.12),
            new THREE.Vector2(0.38, 1.46),
            new THREE.Vector2(0.25, 1.66),
          ]
        : persona.bodyShape === 'hunched_spindle'
          ? [
              new THREE.Vector2(0.46, 0.0),
              new THREE.Vector2(0.42, 0.45),
              new THREE.Vector2(0.38, 0.88),
              new THREE.Vector2(0.41, 1.24),
              new THREE.Vector2(0.36, 1.56),
              new THREE.Vector2(0.24, 1.72),
            ]
          : persona.bodyShape === 'hulking_apron'
            ? [
                new THREE.Vector2(0.76, 0.0),
                new THREE.Vector2(0.74, 0.38),
                new THREE.Vector2(0.72, 0.82),
                new THREE.Vector2(0.68, 1.22),
                new THREE.Vector2(0.58, 1.52),
                new THREE.Vector2(0.36, 1.68),
              ]
            : [
                new THREE.Vector2(0.70, 0.0),
                new THREE.Vector2(0.65, 0.35),
                new THREE.Vector2(0.58, 0.8),
                new THREE.Vector2(0.54, 1.15),
                new THREE.Vector2(0.48, 1.48),
                new THREE.Vector2(0.31, 1.66),
              ];
  const coatMesh = new THREE.Mesh(new THREE.LatheGeometry(coatProfile, 22), coatMat);
  coatMesh.position.set(0, 0.92, 0);
  coatMesh.rotation.z = persona.bodyShape === 'hunched_spindle' ? -0.22 : -0.13;
  coatMesh.castShadow = true;
  coatMesh.receiveShadow = true;
  torsoPivot.add(coatMesh);

  // Coat Lapels & Front Brass Buttons
  [-0.14, 0.14].forEach((lz) => {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.12), coatMat);
    lapel.position.set(0.42, 2.15, lz);
    lapel.rotation.z = -0.22;
    lapel.rotation.x = lz > 0 ? -0.25 : 0.25;
    torsoPivot.add(lapel);
  });
  for (let b = 0; b < 4; b++) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 8), mats.brass);
    btn.rotation.z = Math.PI / 2;
    btn.position.set(0.48 + b * 0.04, 2.34 - b * 0.22, 0);
    torsoPivot.add(btn);
  }

  // Body-Shape Signature Torso Details (Shoulder Pauldrons / Spine Ridges / Boiler Back Tanks)
  if (persona.bodyShape === 'stoker_tank') {
    const copperTankMat = new THREE.MeshStandardMaterial({
      color: 0x7e482c,
      roughness: 0.44,
      metalness: 0.62,
    });
    [-0.22, 0.22].forEach((tz) => {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.92, 14), copperTankMat);
      tank.position.set(-0.46, 2.02, tz);
      tank.rotation.z = -0.18;
      tank.castShadow = true;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), mats.brass);
      dome.position.set(-0.54, 2.46, tz);
      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.34, 8), mats.iron);
      chimney.position.set(-0.58, 2.7, tz);
      torsoPivot.add(tank, dome, chimney);
    });
    const strapCross = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.045, 8, 16), leatherMat);
    strapCross.rotation.y = Math.PI / 2;
    strapCross.position.set(-0.08, 2.05, 0);
    torsoPivot.add(strapCross);
  } else if (persona.bodyShape === 'hunched_spindle') {
    for (let v = 0; v < 5; v++) {
      const spine = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.28, 6), mats.iron);
      spine.position.set(-0.34 - v * 0.02, 1.72 + v * 0.18, 0);
      spine.rotation.z = 1.15;
      torsoPivot.add(spine);
    }
  } else if (persona.bodyShape === 'layered_tweed') {
    [-0.54, 0.54].forEach((pz) => {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), leatherMat);
      pauldron.scale.set(1.1, 0.65, 1.0);
      pauldron.position.set(0.08, 2.44, pz);
      torsoPivot.add(pauldron);
    });
  } else if (persona.bodyShape === 'bell_cloak') {
    const collarFan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.28, 0.34, 14, 1, true, Math.PI * 0.55, Math.PI * 0.9),
      coatMat
    );
    collarFan.position.set(0.06, 2.62, 0);
    torsoPivot.add(collarFan);
  } else if (persona.bodyShape === 'bridal_gown') {
    for (let r = 0; r < 6; r++) {
      const ang = (r / 6) * Math.PI * 2;
      const bustle = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.58, 7), coatMat);
      bustle.position.set(Math.cos(ang) * 0.68, 0.98, Math.sin(ang) * 0.68);
      bustle.rotation.z = (Math.cos(ang) < 0 ? 1 : -1) * 0.25;
      torsoPivot.add(bustle);
    }
  } else {
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.58, 16, 14), coatMat);
    hump.position.set(-0.14, 2.38, 0);
    hump.scale.set(1.18, 0.9, 1.28);
    hump.castShadow = true;
    torsoPivot.add(hump);
  }

  const belt = new THREE.Mesh(new THREE.TorusGeometry(persona.bodyShape === 'hunched_spindle' ? 0.42 : 0.55, 0.06, 10, 22), leatherMat);
  belt.rotation.x = Math.PI / 2;
  belt.rotation.y = -0.14;
  belt.position.set(0.08, 1.56, 0);
  torsoPivot.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 0.22), mats.brass);
  buckle.position.set(persona.bodyShape === 'hunched_spindle' ? 0.48 : 0.6, 1.56, 0);
  torsoPivot.add(buckle);

  const beltPouch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.14), leatherMat);
  beltPouch.position.set(0.25, 1.48, -0.52);
  torsoPivot.add(beltPouch);

  if (persona.outfitProp === 'apron_cleaver') {
    const apronMat = new THREE.MeshPhysicalMaterial({
      map: mats.residentCoatAlbedo,
      color: persona.apronColor,
      normalMap: mats.raincoat.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.9,
      side: THREE.DoubleSide,
      sheen: 0.25,
    });
    const apron = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.64, 1.42, 16, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
      apronMat
    );
    apron.position.set(0.18, 1.48, 0);
    apron.rotation.y = Math.PI / 2;
    apron.rotation.x = -0.12;
    apron.castShadow = true;
    torsoPivot.add(apron);

    const cleaverBlade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.38, 0.025), mats.iron);
    cleaverBlade.position.set(0.42, 1.38, 0.44);
    cleaverBlade.rotation.z = 0.25;
    const cleaverHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.2, 8), mats.woodDark);
    cleaverHandle.position.set(0.36, 1.66, 0.44);
    cleaverHandle.rotation.z = 0.25;
    torsoPivot.add(cleaverBlade, cleaverHandle);
  } else if (persona.outfitProp === 'bell_collar') {
    const bellCollar = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.11, 12, 22), mats.brass);
    bellCollar.rotation.x = Math.PI / 2;
    bellCollar.position.set(0.12, 2.52, 0);
    torsoPivot.add(bellCollar);
    for (let c = -2; c <= 2; c++) {
      const chainLink = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.016, 6, 10), mats.iron);
      chainLink.position.set(0.36 + Math.abs(c) * 0.02, 2.34 - Math.abs(c) * 0.04, c * 0.16);
      chainLink.rotation.y = (c % 2) * (Math.PI / 2);
      torsoPivot.add(chainLink);
    }
  } else if (persona.outfitProp === 'suspenders') {
    [-0.18, 0.18].forEach((sz) => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.94, 0.08), leatherMat);
      strap.position.set(0.42, 2.02, sz);
      strap.rotation.z = -0.18;
      torsoPivot.add(strap);
    });
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.22), accentRedMat);
    bow.position.set(0.36, 2.46, 0);
    torsoPivot.add(bow);
  } else if (persona.outfitProp === 'tool_belt') {
    for (let t = -1; t <= 1; t += 2) {
      const wrench = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.44, 8), mats.iron);
      wrench.position.set(0.28, 1.4, t * 0.5);
      wrench.rotation.z = t * 0.22;
      torsoPivot.add(wrench);
    }
    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.54), leatherMat);
    bib.position.set(0.39, 1.98, 0);
    bib.rotation.z = -0.14;
    torsoPivot.add(bib);
  } else if (persona.outfitProp === 'key_ring') {
    const keyRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 14), mats.brass);
    keyRing.position.set(0.32, 1.44, 0.52);
    torsoPivot.add(keyRing);
    for (let k = 0; k < 3; k++) {
      const keyPin = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 6), mats.brass);
      keyPin.position.set(0.32 + (k - 1) * 0.04, 1.24, 0.53);
      keyPin.rotation.z = (k - 1) * 0.15;
      torsoPivot.add(keyPin);
    }
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.72, 14, 1, true, -Math.PI * 0.3, Math.PI * 0.6), mats.woodDark);
    vest.position.set(0.16, 2.04, 0);
    vest.rotation.y = Math.PI / 2;
    torsoPivot.add(vest);
  } else {
    const shawl = new THREE.Mesh(new THREE.ConeGeometry(0.74, 0.86, 18), coatMat);
    shawl.position.set(0.04, 2.24, 0);
    torsoPivot.add(shawl);
    const highCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.34, 0.24, 14, 1, true), coatMat);
    highCollar.position.set(0.18, 2.56, 0);
    torsoPivot.add(highCollar);
  }

  // Thick Wrinkled Neck & Sculpted Grotesque Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.34, 14), fleshMat);
  neck.position.set(0.24, 2.52, 0);
  neck.rotation.z = -0.24;
  neck.castShadow = true;
  torsoPivot.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0.34, 2.74, 0);
  torsoPivot.add(headGroup);

  const eyeBallMat = new THREE.MeshPhysicalMaterial({
    color: 0x161214,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const glintMat = new THREE.MeshBasicMaterial({
    color: persona.glintColor,
  });
  const socketMat = new THREE.MeshBasicMaterial({ color: 0x050406 });

  if (persona.headShape === 'clockwork_mask') {
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 16), fleshMat);
    cranium.scale.set(0.98, 1.12, 0.94);
    cranium.castShadow = true;
    headGroup.add(cranium);

    const brassFaceplate = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.29, 0.12, 20), mats.brass);
    brassFaceplate.rotation.z = Math.PI / 2;
    brassFaceplate.position.set(0.27, 0.0, 0);
    brassFaceplate.castShadow = true;
    const gearHalo = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.032, 8, 20), mats.brass);
    gearHalo.rotation.y = Math.PI / 2;
    gearHalo.position.set(0.2, 0.02, 0);
    headGroup.add(brassFaceplate, gearHalo);

    for (let t = 0; t < 12; t++) {
      const ang = (t / 12) * Math.PI * 2;
      const cog = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, 0.055), mats.iron);
      cog.position.set(0.2, 0.02 + Math.cos(ang) * 0.4, Math.sin(ang) * 0.4);
      headGroup.add(cog);
    }

    [-0.12, 0.12].forEach((ez) => {
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.11), socketMat);
      slit.position.set(0.33, 0.05, ez);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), glintMat);
      glint.position.set(0.352, 0.05, ez);
      headGroup.add(slit, glint);
    });
    const ventMouth = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 0.16), mats.iron);
    ventMouth.position.set(0.32, -0.14, 0);
    headGroup.add(ventMouth);
  } else if (persona.headShape === 'gas_mask') {
    const hoodHead = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 16), leatherMat);
    hoodHead.scale.set(1.06, 1.15, 0.96);
    hoodHead.castShadow = true;
    headGroup.add(hoodHead);

    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.28, 14), mats.iron);
    snout.rotation.z = Math.PI / 2 - 0.25;
    snout.position.set(0.34, -0.12, 0);
    const filterCan = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.13, 14), mats.brass);
    filterCan.rotation.z = Math.PI / 2 - 0.25;
    filterCan.position.set(0.46, -0.15, 0);
    headGroup.add(snout, filterCan);

    [-0.125, 0.125].forEach((ez) => {
      const goggleRim = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.092, 0.09, 14), mats.brass);
      goggleRim.rotation.z = Math.PI / 2;
      goggleRim.position.set(0.32, 0.05, ez);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.1, 12), glintMat);
      lens.rotation.z = Math.PI / 2;
      lens.position.set(0.325, 0.05, ez);
      headGroup.add(goggleRim, lens);
    });
  } else if (persona.headShape === 'sack_hood') {
    const sackMat = new THREE.MeshStandardMaterial({
      map: mats.residentCoatAlbedo,
      color: 0x6b5c49,
      roughness: 0.95,
    });
    const bag = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 16), sackMat);
    bag.scale.set(1.04, 1.32, 0.96);
    bag.castShadow = true;
    const bagKnot = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.28, 10), sackMat);
    bagKnot.position.set(-0.08, 0.46, 0);
    bagKnot.rotation.z = 0.32;
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.038, 8, 16), leatherMat);
    rope.rotation.x = Math.PI / 2;
    rope.position.set(-0.06, -0.26, 0);
    headGroup.add(bag, bagKnot, rope);

    [-0.12, 0.13].forEach((ez, idx) => {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(idx === 0 ? 0.072 : 0.052, idx === 0 ? 0.072 : 0.052, 0.03, 12), leatherMat);
      btn.rotation.z = Math.PI / 2;
      btn.position.set(0.34, idx === 0 ? 0.06 : 0.01, ez);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), glintMat);
      glint.position.set(0.36, idx === 0 ? 0.06 : 0.01, ez);
      headGroup.add(btn, glint);
    });
  } else if (persona.headShape === 'tall_porcelain') {
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 16), fleshMat);
    cranium.scale.set(0.95, 1.48, 0.88);
    cranium.castShadow = true;
    headGroup.add(cranium);

    const chin = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.28, 14), fleshMat);
    chin.rotation.x = Math.PI;
    chin.position.set(0.08, -0.34, 0);
    headGroup.add(chin);

    [-0.115, 0.115].forEach((ez) => {
      const hollow = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), socketMat);
      hollow.scale.set(0.7, 1.25, 0.9);
      hollow.position.set(0.24, 0.06, ez);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), glintMat);
      glint.position.set(0.285, 0.06, ez);
      headGroup.add(hollow, glint);
    });
    const slitMouth = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.14), socketMat);
    slitMouth.position.set(0.27, -0.22, 0);
    headGroup.add(slitMouth);
  } else if (persona.headShape === 'crowned_spire') {
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.31, 18, 16), fleshMat);
    cranium.scale.set(1.02, 1.32, 0.9);
    cranium.castShadow = true;
    headGroup.add(cranium);

    const ironBand = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.31, 0.12, 14), mats.iron);
    ironBand.position.set(0, 0.26, 0);
    headGroup.add(ironBand);
    for (let sp = 0; sp < 7; sp++) {
      const ang = (sp / 7) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.32, 6), mats.iron);
      spike.position.set(Math.cos(ang) * 0.3, 0.44, Math.sin(ang) * 0.3);
      headGroup.add(spike);
    }
    [-0.12, 0.12].forEach((ez) => {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), socketMat);
      socket.position.set(0.27, 0.04, ez);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), glintMat);
      glint.position.set(0.32, 0.04, ez);
      headGroup.add(socket, glint);
    });
    const mouthCavity = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), socketMat);
    mouthCavity.scale.set(0.5, 0.55, 1.25);
    mouthCavity.position.set(0.29, -0.22, 0);
    headGroup.add(mouthCavity);
  } else {
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 18), fleshMat);
    cranium.scale.set(1.08, 1.22, 0.98);
    cranium.castShadow = true;
    headGroup.add(cranium);

    [-0.12, 0.12].forEach((bz) => {
      const browLobe = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.11, 6, 10), fleshMat);
      browLobe.rotation.x = Math.PI / 2 + (bz > 0 ? 0.22 : -0.22);
      browLobe.rotation.z = -0.15;
      browLobe.position.set(0.27, 0.12, bz);
      headGroup.add(browLobe);
    });

    [-0.16, 0.16].forEach((jz) => {
      const jowl = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), fleshMat);
      jowl.position.set(0.16, -0.16, jz);
      jowl.scale.set(1.05, 1.15, 0.85);
      headGroup.add(jowl);
    });

    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), fleshMat);
    jaw.position.set(0.11, -0.23, 0);
    jaw.scale.set(1.06, 0.8, 0.9);
    headGroup.add(jaw);

    const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.11, 6, 8), fleshMat);
    noseBridge.position.set(0.335, 0.01, 0);
    noseBridge.rotation.z = -0.42;
    const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), bruisedFleshMat);
    noseTip.position.set(0.378, -0.045, 0);
    noseTip.scale.set(1.12, 0.92, 1.0);
    headGroup.add(noseBridge, noseTip);

    const mouthCavity = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), socketMat);
    mouthCavity.scale.set(0.55, 0.48, 1.28);
    mouthCavity.position.set(0.302, -0.21, 0);
    headGroup.add(mouthCavity);

    const mouthCrease = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.024, 6, 12, Math.PI * 0.74), bruisedFleshMat);
    mouthCrease.rotation.y = Math.PI / 2;
    mouthCrease.rotation.x = Math.PI * 0.64;
    mouthCrease.position.set(0.296, -0.205, 0);
    headGroup.add(mouthCrease);

    [-0.125, 0.125].forEach((ez) => {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), socketMat);
      socket.position.set(0.285, 0.04, ez);
      const eyelidTop = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), fleshMat);
      eyelidTop.position.set(0.305, 0.052, ez);
      eyelidTop.rotation.z = -0.3;
      const eyeBag = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.052, 5, 8), bruisedFleshMat);
      eyeBag.rotation.x = Math.PI / 2;
      eyeBag.position.set(0.296, -0.024, ez);
      const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(0.043, 10, 10), eyeBallMat);
      eyeBall.position.set(0.318, 0.035, ez);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), glintMat);
      glint.position.set(0.352, 0.036, ez);
      headGroup.add(socket, eyelidTop, eyeBag, eyeBall, glint);
    });
  }

  if (persona.faceDetail === 'stitches') {
    const toothMat = new THREE.MeshStandardMaterial({ color: 0xbcb092, roughness: 0.45 });
    for (let t = -2; t <= 2; t++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.036, 6), toothMat);
      tooth.position.set(0.336, -0.188 - Math.abs(t) * 0.005, t * 0.028);
      tooth.rotation.x = Math.PI;
      tooth.rotation.z = t * 0.08;
      headGroup.add(tooth);
    }
    for (let s = -2; s <= 2; s++) {
      const stitch = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.062, 0.012), leatherMat);
      stitch.position.set(0.34, -0.175, s * 0.038);
      headGroup.add(stitch);
    }
  } else if (persona.faceDetail === 'mustache') {
    const stacheMat = new THREE.MeshStandardMaterial({ color: 0x1d1714, roughness: 0.78 });
    [-0.085, 0.085].forEach((mz) => {
      const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.11, 6, 8), stacheMat);
      stache.position.set(0.35, -0.125, mz);
      stache.rotation.x = mz > 0 ? 0.55 : -0.55;
      stache.rotation.z = -0.35;
      headGroup.add(stache);
    });
  } else if (persona.faceDetail === 'whiskers') {
    const hairMatW = new THREE.MeshStandardMaterial({ color: 0x26201c, roughness: 0.8 });
    [-0.25, 0.25].forEach((wz) => {
      const chop = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.16, 6, 8), hairMatW);
      chop.position.set(0.14, -0.14, wz);
      chop.rotation.z = 0.28;
      headGroup.add(chop);
    });
  } else if (persona.faceDetail === 'bandage') {
    const linenMat = new THREE.MeshStandardMaterial({ color: 0xb5aa96, roughness: 0.88 });
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.345, 0.335, 0.16, 16), linenMat);
    wrap.position.set(0.01, -0.14, 0);
    wrap.rotation.z = 0.18;
    headGroup.add(wrap);
  }

  // Drooping Ears
  [-0.31, 0.31].forEach((ez) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.078, 8, 8), fleshMat);
    ear.scale.set(0.55, 1.4, 0.45);
    ear.position.set(-0.02, -0.02, ez);
    headGroup.add(ear);
  });

  if (persona.faceDetail === 'spectacles') {
    [-0.125, 0.125].forEach((gz) => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.012, 8, 16), mats.brass);
      rim.rotation.y = Math.PI / 2;
      rim.position.set(0.375, 0.04, gz);
      headGroup.add(rim);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.016, 0.11), mats.brass);
    bridge.position.set(0.378, 0.048, 0);
    headGroup.add(bridge);
  } else if (persona.faceDetail === 'monocle') {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.014, 8, 16), mats.brass);
    rim.rotation.y = Math.PI / 2;
    rim.position.set(0.376, 0.04, 0.125);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28, 6), mats.brass);
    chain.position.set(0.34, -0.1, 0.18);
    chain.rotation.z = 0.22;
    headGroup.add(rim, chain);
  }

  // Distinct Human Headwear / Hairstyles
  const greaseHairMat = new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.68 });
  if (persona.headgear === 'bell_helm') {
    const bellHelmProfile = [
      new THREE.Vector2(0.44, 0.0),
      new THREE.Vector2(0.41, 0.14),
      new THREE.Vector2(0.36, 0.4),
      new THREE.Vector2(0.24, 0.62),
      new THREE.Vector2(0.06, 0.72),
    ];
    const helm = new THREE.Mesh(new THREE.LatheGeometry(bellHelmProfile, 18), mats.brass);
    helm.position.set(-0.01, 0.02, 0);
    helm.castShadow = true;
    headGroup.add(helm);

    const visorBand = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.44, 0.12, 18), mats.iron);
    visorBand.position.set(0, 0.06, 0);
    headGroup.add(visorBand);
  } else if (persona.headgear === 'matron_bun') {
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), greaseHairMat);
    hairCap.position.set(-0.04, 0.14, 0);
    hairCap.rotation.z = 0.24;
    const hairBun = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), greaseHairMat);
    hairBun.position.set(-0.26, 0.34, 0);
    const pin1 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.56, 6), mats.brass);
    pin1.position.set(-0.26, 0.36, 0);
    pin1.rotation.x = 0.65;
    const pin2 = pin1.clone();
    pin2.rotation.x = -0.65;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.24, 8), mats.iron);
    crown.position.set(-0.02, 0.42, 0);
    headGroup.add(hairCap, hairBun, pin1, pin2, crown);
  } else if (persona.headgear === 'flat_cap') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), leatherMat);
    cap.position.set(-0.02, 0.22, 0);
    cap.scale.set(1.22, 0.65, 1.05);
    cap.rotation.z = -0.14;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.52), leatherMat);
    brim.position.set(0.32, 0.2, 0);
    brim.rotation.z = -0.18;
    headGroup.add(cap, brim);
  } else if (persona.headgear === 'bowler') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 18), leatherMat);
    brim.position.set(0, 0.24, 0);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.31, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), leatherMat);
    dome.position.set(0, 0.26, 0);
    dome.scale.y = 1.25;
    headGroup.add(brim, dome);
  } else if (persona.headgear === 'top_hat') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.04, 18), leatherMat);
    brim.position.set(0, 0.25, 0);
    const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.28, 0.56, 16), leatherMat);
    cylinder.position.set(-0.02, 0.53, 0);
    cylinder.rotation.z = 0.08;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.295, 0.09, 16), mats.brass);
    band.position.set(-0.01, 0.31, 0);
    headGroup.add(brim, cylinder, band);
  } else if (persona.headgear === 'stoker_cap') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54), mats.iron);
    dome.position.set(-0.01, 0.16, 0);
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12), mats.brass);
    badge.rotation.z = Math.PI / 2;
    badge.position.set(0.33, 0.26, 0);
    headGroup.add(dome, badge);
  } else if (persona.headgear === 'archivist_cap') {
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.46, 12), coatMat);
    hood.position.set(-0.04, 0.42, 0);
    hood.rotation.z = 0.18;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.35, 0.1, 14), mats.brass);
    band.position.set(-0.02, 0.24, 0);
    headGroup.add(hood, band);
  } else if (persona.headgear === 'bridal_veil') {
    const tiara = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.024, 8, 16, Math.PI * 1.4), mats.brass);
    tiara.rotation.x = Math.PI / 2;
    tiara.position.set(0.04, 0.32, 0);
    const veilMat = new THREE.MeshStandardMaterial({ color: 0xc9c2b8, roughness: 0.92, transparent: true, opacity: 0.65, side: THREE.DoubleSide });
    const veil = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.56, 0.72, 16, 1, true, Math.PI * 0.4, Math.PI * 1.2), veilMat);
    veil.position.set(-0.14, 0.04, 0);
    headGroup.add(tiara, veil);
  } else if (persona.headgear === 'nurse_cap') {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.48), mats.porcelain);
    cap.position.set(-0.06, 0.34, 0);
    cap.rotation.z = 0.22;
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.036), accentRedMat);
    crossV.position.set(0.08, 0.36, 0);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.036, 0.12), accentRedMat);
    crossH.position.set(0.08, 0.36, 0);
    headGroup.add(cap, crossV, crossH);
  } else if (persona.headgear === 'widow_bonnet') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.52, 0.06, 18), leatherMat);
    brim.position.set(-0.03, 0.24, 0);
    brim.rotation.z = 0.12;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.32, 0.2, 16), leatherMat);
    crown.position.set(-0.04, 0.35, 0);
    headGroup.add(brim, crown);
  } else if (persona.headgear === 'balding_wisps') {
    [-0.29, 0.29].forEach((hz) => {
      for (let s = 0; s < 4; s++) {
        const wisp = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.16, 4, 6), greaseHairMat);
        wisp.position.set(0.08 - s * 0.1, 0.12 - s * 0.03, hz);
        wisp.rotation.x = hz > 0 ? 0.32 : -0.32;
        wisp.rotation.z = -0.3;
        headGroup.add(wisp);
      }
    });
  } else {
    [-0.28, 0.28].forEach((hz) => {
      for (let s = 0; s < 3; s++) {
        const wisp = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.12, 4, 6), greaseHairMat);
        wisp.position.set(0.06 - s * 0.08, 0.14 - s * 0.04, hz);
        wisp.rotation.x = hz > 0 ? 0.25 : -0.25;
        wisp.rotation.z = -0.22;
        headGroup.add(wisp);
      }
    });
    const toqueBand = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.33, 0.18, 16), mats.porcelain);
    toqueBand.position.set(-0.04, 0.3, 0);
    const toqueCrown = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.31, 0.0),
          new THREE.Vector2(0.38, 0.12),
          new THREE.Vector2(0.41, 0.24),
          new THREE.Vector2(0.29, 0.34),
          new THREE.Vector2(0.0, 0.36),
        ],
        16
      ),
      mats.porcelain
    );
    toqueCrown.position.set(-0.06, 0.36, 0);
    toqueCrown.rotation.z = 0.14;
    toqueCrown.castShadow = true;
    headGroup.add(toqueBand, toqueCrown);
  }

  // Sculpted Oversized 5-Fingered Hands with Anatomically Aligned Knuckles & Grip
  const makeHand = (parent: THREE.Group, side: 'left' | 'right') => {
    const inwardDir = side === 'left' ? 1 : -1; // left arm at -Z curls inward toward +Z; right arm at +Z curls toward -Z
    const wristJoint = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 10), fleshMat);
    wristJoint.position.set(0, 0.01, 0);
    parent.add(wristJoint);

    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), fleshMat);
    palm.scale.set(1.05, 1.15, 0.72);
    palm.position.set(0, -0.075, 0);
    palm.castShadow = true;
    parent.add(palm);

    // Thumb sits on the front (+X) edge of the palm and opposes inward
    const thumbBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.062, 4, 8), fleshMat);
    thumbBase.position.set(0.076, -0.065, inwardDir * 0.022);
    thumbBase.rotation.set(-inwardDir * 0.34, 0, 0.42);
    const thumbTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.052, 4, 6), bruisedFleshMat);
    thumbTip.position.set(0.106, -0.112, inwardDir * 0.048);
    thumbTip.rotation.set(-inwardDir * 0.72, 0, 0.16);
    parent.add(thumbBase, thumbTip);

    const curlBase = side === 'right' ? 0.56 : 0.28;
    const curlTip = side === 'right' ? 1.12 : 0.56;
    for (let f = -1.5; f <= 1.5; f += 1) {
      const fx = -f * 0.042;
      const baseLen = 0.095;
      const tipLen = 0.072;
      const startY = -0.115;

      const baseCenterY = startY - (baseLen * 0.5) * Math.cos(curlBase);
      const baseCenterZ = inwardDir * (baseLen * 0.5) * Math.sin(curlBase);
      const fingerBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, baseLen, 5, 8), fleshMat);
      fingerBase.position.set(fx, baseCenterY, baseCenterZ);
      fingerBase.rotation.x = -inwardDir * curlBase;

      const knuckleY = startY - baseLen * Math.cos(curlBase);
      const knuckleZ = inwardDir * baseLen * Math.sin(curlBase);
      const tipCenterY = knuckleY - (tipLen * 0.5) * Math.cos(curlTip);
      const tipCenterZ = knuckleZ + inwardDir * (tipLen * 0.5) * Math.sin(curlTip);
      const fingerTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, tipLen, 4, 6), bruisedFleshMat);
      fingerTip.position.set(fx, tipCenterY, tipCenterZ);
      fingerTip.rotation.x = -inwardDir * curlTip;
      parent.add(fingerBase, fingerTip);
    }
  };

  // Left reaching arm (Shoulder -> Upper Arm -> Elbow -> Forearm -> Wrist -> Giant 5-Fingered Hand)
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(0.08, 2.31, -0.56);
  torsoPivot.add(leftShoulder);

  const lUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.62, 6, 12), coatMat);
  lUpper.position.set(0, -0.34, 0);
  lUpper.castShadow = true;
  leftShoulder.add(lUpper);

  const lCuff = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.03, 6, 14), coatMat);
  lCuff.rotation.x = Math.PI / 2;
  lCuff.position.set(0, -0.66, 0);
  leftShoulder.add(lCuff);

  const leftElbow = new THREE.Group();
  leftElbow.position.set(0, -0.66, 0);
  leftShoulder.add(leftElbow);

  const lFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.56, 6, 12), fleshMat);
  lFore.position.set(0.05, -0.275, 0);
  lFore.rotation.z = 0.18;
  lFore.castShadow = true;
  leftElbow.add(lFore);

  const leftWrist = new THREE.Group();
  leftWrist.position.set(0.104, -0.568, 0);
  leftWrist.rotation.z = 0.18;
  leftElbow.add(leftWrist);
  makeHand(leftWrist, 'left');

  // Distinct Held Left-Hand Prop / Weapon per Monster Persona
  if (persona.handProp === 'cleaver') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.28, 8), mats.woodDark);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0.14, -0.14, 0.04);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.025), mats.iron);
    blade.position.set(0.42, -0.18, 0.04);
    blade.castShadow = true;
    leftWrist.add(handle, blade);
  } else if (persona.handProp === 'wrench') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.62, 8), mats.iron);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.set(0.24, -0.14, 0.03);
    const jawTop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.09), mats.iron);
    jawTop.position.set(0.56, -0.09, 0.03);
    const jawBot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.09), mats.iron);
    jawBot.position.set(0.56, -0.19, 0.03);
    leftWrist.add(shaft, jawTop, jawBot);
  } else if (persona.handProp === 'tuning_fork') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.34, 8), mats.brass);
    stem.rotation.z = Math.PI / 2;
    stem.position.set(0.12, -0.14, 0.03);
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.22), mats.brass);
    yoke.position.set(0.3, -0.14, 0.03);
    [-0.08, 0.08].forEach((tz) => {
      const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.016, 0.42, 8), mats.brass);
      prong.rotation.z = Math.PI / 2;
      prong.position.set(0.52, -0.14, 0.03 + tz);
      leftWrist.add(prong);
    });
    leftWrist.add(stem, yoke);
  } else if (persona.handProp === 'shears') {
    [-0.12, 0.12].forEach((ang, idx) => {
      const shearBlade = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.055, 0.018), mats.iron);
      shearBlade.position.set(0.32, -0.14 + (idx === 0 ? 0.025 : -0.025), 0.03);
      shearBlade.rotation.z = ang;
      leftWrist.add(shearBlade);
    });
    const pivotBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.05, 8), mats.brass);
    pivotBolt.rotation.x = Math.PI / 2;
    pivotBolt.position.set(0.18, -0.14, 0.03);
    leftWrist.add(pivotBolt);
  } else if (persona.handProp === 'bell_clapper') {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.68, 8), mats.woodDark);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0.24, -0.14, 0.03);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), mats.brass);
    ball.position.set(0.6, -0.14, 0.03);
    leftWrist.add(rod, ball);
  } else if (persona.handProp === 'book_tome') {
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.1), leatherMat);
    cover.position.set(0.12, -0.16, 0.08);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.39, 0.075), mats.porcelain);
    pages.position.set(0.14, -0.16, 0.08);
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.11), mats.brass);
    clasp.position.set(0.28, -0.16, 0.08);
    leftWrist.add(cover, pages, clasp);
  } else if (persona.handProp === 'boat_hook') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.92, 8), mats.wood);
    pole.rotation.z = Math.PI / 2;
    pole.position.set(0.32, -0.14, 0.03);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.024, 6, 12, Math.PI * 1.35), mats.iron);
    hook.position.set(0.8, -0.06, 0.03);
    hook.rotation.z = 0.6;
    leftWrist.add(pole, hook);
  }

  // Right lantern-bearing arm (Shoulder -> Elbow -> Forearm -> Wrist -> Hand gripping Lantern)
  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(0.2, 2.3, 0.56);
  torsoPivot.add(rightShoulder);

  const rUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.6, 6, 12), coatMat);
  rUpper.position.set(0.165, -0.25, 0);
  rUpper.rotation.z = 0.58;
  rUpper.castShadow = true;
  rightShoulder.add(rUpper);

  const rCuff = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.03, 6, 14), coatMat);
  rCuff.rotation.set(Math.PI / 2, 0, 0.58);
  rCuff.position.set(0.329, -0.501, 0);
  rightShoulder.add(rCuff);

  const rightElbow = new THREE.Group();
  rightElbow.position.set(0.329, -0.501, 0);
  rightShoulder.add(rightElbow);

  const rFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.52, 6, 12), fleshMat);
  rFore.position.set(0.092, -0.244, 0);
  rFore.rotation.z = 0.36;
  rFore.castShadow = true;
  rightElbow.add(rFore);

  const rightWrist = new THREE.Group();
  rightWrist.position.set(0.188, -0.5, 0);
  rightWrist.rotation.z = 0.36;
  rightElbow.add(rightWrist);
  makeHand(rightWrist, 'right');

  // Open-Bar Pivoting Brass Lantern held directly inside Right Hand grip
  const lanternPivot = new THREE.Group();
  lanternPivot.position.set(0.0, -0.145, -0.045);
  rightWrist.add(lanternPivot);

  const handleRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 6, 12), mats.iron);
  handleRing.rotation.y = Math.PI / 2;
  handleRing.position.y = -0.02;
  lanternPivot.add(handleRing);

  const lanternTopCap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.11, 8), mats.brass);
  lanternTopCap.position.y = -0.12;
  lanternPivot.add(lanternTopCap);

  const lanternBottomCap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.07, 8), mats.brass);
  lanternBottomCap.position.y = -0.45;
  lanternPivot.add(lanternBottomCap);

  const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.1, 0.28, 12), mats.glass);
  lanternGlass.position.y = -0.285;
  lanternPivot.add(lanternGlass);

  // 4 thin vertical brass/iron cage struts so the core flame glows visibly inside
  for (let s = 0; s < 4; s++) {
    const ang = (s / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.32, 6), mats.iron);
    strut.position.set(Math.cos(ang) * 0.145, -0.285, Math.sin(ang) * 0.145);
    lanternPivot.add(strut);
  }

  const lanternFlameBuilt = createFlameCluster(1.2, persona.lanternColor, 0xfff3c8);
  const lanternFlame = lanternFlameBuilt.group;
  lanternFlame.position.y = -0.34;
  lanternPivot.add(lanternFlame);

  return {
    root,
    torsoPivot,
    headGroup,
    leftHip: legL.hip,
    leftKnee: legL.knee,
    rightHip: legR.hip,
    rightKnee: legR.knee,
    leftShoulder,
    leftElbow,
    rightShoulder,
    rightElbow,
    lanternPivot,
    lanternFlame,
  };
}

export function createCheckpointLantern(mats: MaterialLibrary): {
  group: THREE.Group;
  flame: THREE.Group;
} {
  const group = new THREE.Group();

  // Molded cast-iron plinth base sitting flush on the ground
  const plinthBot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.12, 8), mats.stone);
  plinthBot.position.y = 0.06;
  const plinthCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.135, 0.18, 10), mats.iron);
  plinthCollar.position.y = 0.2;
  plinthCollar.castShadow = true;
  group.add(plinthBot, plinthCollar);

  // Tapered cast-iron shaft with decorative mid-ring
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.068, 1.02, 12), mats.iron);
  post.position.y = 0.72;
  post.castShadow = true;
  const midRing = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.015, 6, 12), mats.brass);
  midRing.rotation.x = Math.PI / 2;
  midRing.position.y = 0.72;
  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.14, 8), mats.brass);
  finial.position.y = 1.3;
  group.add(post, midRing, finial);

  // Forged iron scroll bracket arm
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 1.18, 0),
    new THREE.Vector3(0.16, 1.24, 0),
    new THREE.Vector3(0.28, 1.14, 0),
  ]);
  const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 10, 0.018, 6, false), mats.iron);
  const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), mats.iron);
  brace.position.set(0.1, 1.08, 0);
  brace.rotation.z = -0.75;
  group.add(arm, brace);

  // Hexagonal brass & glass lantern cage
  const hangHook = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.008, 5, 10), mats.brass);
  hangHook.position.set(0.28, 1.11, 0);
  const topRoof = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.11, 6), mats.iron);
  topRoof.position.set(0.28, 1.04, 0);
  const topCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.125, 0.04, 6), mats.brass);
  topCollar.position.set(0.28, 0.985, 0);

  const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.085, 0.055, 6), mats.brass);
  botCap.position.set(0.28, 0.785, 0);
  const dropFinial = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 6), mats.brass);
  dropFinial.rotation.x = Math.PI;
  dropFinial.position.set(0.28, 0.73, 0);

  const glassSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.19, 6), mats.glass);
  glassSleeve.position.set(0.28, 0.89, 0);
  group.add(hangHook, topRoof, topCollar, botCap, dropFinial, glassSleeve);

  for (let s = 0; s < 6; s++) {
    const ang = (s / 6) * Math.PI * 2;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.21, 5), mats.iron);
    strut.position.set(0.28 + Math.cos(ang) * 0.112, 0.89, Math.sin(ang) * 0.112);
    group.add(strut);
  }

  const flameBuilt = createFlameCluster(1.08, 0xff8d2b, 0xfff3c4);
  const flame = flameBuilt.group;
  flame.position.set(0.28, 0.84, 0);
  flame.visible = false;
  group.add(flame);

  return { group, flame };
}

export function createHideawayMesh(
  w: number,
  h: number,
  d: number,
  kind: 'table' | 'cabinet' | 'planter',
  mats: MaterialLibrary
): THREE.Group {
  const group = new THREE.Group();

  if (kind === 'table') {
    const topThickness = 0.24;
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, topThickness, d), mats.wood);
    top.position.set(0, h + topThickness * 0.5, 0);
    top.castShadow = true;
    top.receiveShadow = true;
    group.add(top);

    const legGeo = new THREE.BoxGeometry(0.26, h, 0.26);
    const offsets = [
      [-w / 2 + 0.22, d / 2 - 0.22],
      [w / 2 - 0.22, d / 2 - 0.22],
      [-w / 2 + 0.22, -d / 2 + 0.22],
      [w / 2 - 0.22, -d / 2 + 0.22],
    ];
    offsets.forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, mats.woodDark);
      leg.position.set(lx, h / 2, lz);
      leg.castShadow = true;
      leg.receiveShadow = true;
      group.add(leg);
    });

    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.72, h * 0.45, 0.06),
      new THREE.MeshPhysicalMaterial({ color: 0x3b3330, roughness: 0.94, sheen: 0.4 })
    );
    cloth.position.set(0, h - h * 0.22, -d / 2 + 0.08);
    group.add(cloth);
  } else if (kind === 'cabinet') {
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h + 1.5, 0.25), mats.woodDark);
    back.position.set(0, (h + 1.5) / 2, -d / 2 + 0.12);
    back.castShadow = true;
    group.add(back);

    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.24, h + 1.5, d), mats.wood);
    sideL.position.set(-w / 2 + 0.12, (h + 1.5) / 2, 0);
    sideL.castShadow = true;
    const sideR = sideL.clone();
    sideR.position.x = w / 2 - 0.12;
    group.add(sideL, sideR);

    const shelf = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, d), mats.wood);
    shelf.position.set(0, h + 0.1, 0);
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    group.add(shelf);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.26, d + 0.18), mats.woodDark);
    roof.position.set(0, h + 1.55, 0);
    roof.castShadow = true;
    group.add(roof);
  } else {
    const arch = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), mats.stone);
    arch.position.set(0, h + 0.18, 0);
    arch.castShadow = true;
    arch.receiveShadow = true;
    group.add(arch);

    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.32, h, d - 0.12), mats.stone);
    pillarL.position.set(-w / 2 + 0.16, h / 2, 0);
    pillarL.castShadow = true;
    const pillarR = pillarL.clone();
    pillarR.position.x = w / 2 - 0.16;
    group.add(pillarL, pillarR);

    const fernMat = new THREE.MeshStandardMaterial({ color: 0x1b3426, roughness: 0.9 });
    for (let i = -2; i <= 2; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.8, 5), fernMat);
      leaf.position.set(i * (w * 0.18), h + 0.65, (i % 2) * 0.25);
      leaf.rotation.z = i * 0.22;
      group.add(leaf);
    }
  }

  return group;
}

export function createCrateMesh(
  size: number,
  kind: 'crate' | 'cart',
  mats: MaterialLibrary
): { group: THREE.Group; wheels: THREE.Object3D[] } {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const body = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mats.wood);
  body.position.y = size / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const brace = new THREE.Mesh(
    new THREE.BoxGeometry(size * 1.15, size * 0.14, size + 0.04),
    mats.woodDark
  );
  brace.position.y = size / 2;
  brace.rotation.z = Math.PI / 4;
  group.add(brace);

  const rim = new THREE.Mesh(new THREE.BoxGeometry(size + 0.05, 0.1, size + 0.05), mats.iron);
  rim.position.y = size - 0.06;
  group.add(rim);

  if (kind === 'cart') {
    const wheelGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.1, 12);
    wheelGeo.rotateX(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(0.28, 0.035, 0.12);
    [-size * 0.35, size * 0.35].forEach((wx) => {
      [size * 0.52, -size * 0.52].forEach((wz) => {
        const wheelWrap = new THREE.Group();
        wheelWrap.position.set(wx, 0.16, wz);
        const wDisk = new THREE.Mesh(wheelGeo, mats.iron);
        const spoke = new THREE.Mesh(spokeGeo, mats.brass);
        wheelWrap.add(wDisk, spoke);
        group.add(wheelWrap);
        wheels.push(wheelWrap);
      });
    });
  }

  return { group, wheels };
}

export function createLeverMesh(mats: MaterialLibrary): {
  group: THREE.Group;
  armPivot: THREE.Group;
  cog: THREE.Group;
  indicator: THREE.Mesh;
} {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.54), mats.iron);
  base.position.y = 0.09;
  base.castShadow = true;
  group.add(base);

  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.32, 12), mats.brass);
  housing.rotation.x = Math.PI / 2;
  housing.position.y = 0.24;
  group.add(housing);

  const cog = new THREE.Group();
  cog.position.set(0, 0.24, 0.18);
  const cogRim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 12), mats.iron);
  cogRim.rotation.x = Math.PI / 2;
  cog.add(cogRim);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.05), mats.brass);
    tooth.rotation.z = a;
    cog.add(tooth);
  }
  group.add(cog);

  const armPivot = new THREE.Group();
  armPivot.position.set(0, 0.24, 0);
  armPivot.rotation.z = 0.52;
  group.add(armPivot);

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.95, 8), mats.iron);
  rod.position.y = 0.45;
  armPivot.add(rod);

  const handle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), mats.brass);
  handle.position.y = 0.92;
  armPivot.add(handle);

  const indicator = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xb53c2e })
  );
  indicator.position.set(0, 0.5, 0.24);
  group.add(indicator);

  return { group, armPivot, cog, indicator };
}

export function createPressurePlateMesh(
  w: number,
  d: number,
  mats: MaterialLibrary
): {
  group: THREE.Group;
  plateTop: THREE.Group;
  indicator: THREE.Mesh;
} {
  const group = new THREE.Group();

  // Heavy recessed iron pit collar on floor
  const frameOuter = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, 0.08, d + 0.28), mats.iron);
  frameOuter.position.y = 0.04;
  frameOuter.receiveShadow = true;
  group.add(frameOuter);

  // 4 brass corner compression springs
  [
    [-w * 0.36, -d * 0.34],
    [w * 0.36, -d * 0.34],
    [-w * 0.36, d * 0.34],
    [w * 0.36, d * 0.34],
  ].forEach(([sx, sz]) => {
    const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.14, 10), mats.brass);
    spring.position.set(sx, 0.08, sz);
    group.add(spring);
  });

  // Moving brass tread plate
  const plateTop = new THREE.Group();
  plateTop.position.y = 0.08;
  const tread = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), mats.brass);
  tread.position.y = 0.05;
  tread.castShadow = true;
  tread.receiveShadow = true;
  plateTop.add(tread);

  // Ribbed tread bars & pressure indicator strip
  for (let r = -2; r <= 2; r++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.025, 0.09), mats.iron);
    rib.position.set(0, 0.105, r * (d * 0.17));
    plateTop.add(rib);
  }

  const indicator = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.26, 0.035, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xb53c2e })
  );
  indicator.position.set(0, 0.108, d * 0.46);
  plateTop.add(indicator);
  group.add(plateTop);

  return { group, plateTop, indicator };
}

export function createGateAssembly(
  w: number,
  h: number,
  mats: MaterialLibrary,
  reqCount: number,
  hasKey: boolean
): {
  group: THREE.Group;
  portcullis: THREE.Group;
  pulleyL: THREE.Group;
  pulleyR: THREE.Group;
  chainL: THREE.Mesh;
  chainR: THREE.Mesh;
  counterweight: THREE.Group;
  lockCylinder: THREE.Group | null;
  indicators: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const zSpan = 10.6;
  const zCenter = 0.85;
  const zBackJamb = zCenter - zSpan * 0.5;
  const zFrontJamb = zCenter + zSpan * 0.5;
  const ceilingTopY = 8.45;
  const upperWallH = Math.max(2.2, ceilingTopY - (h + 0.06));

  // Full-height stone doorway jamb pillars anchored cleanly at floor borders up to the ceiling
  const jambGeo = new THREE.BoxGeometry(w + 0.48, ceilingTopY, 0.78);
  const jambBack = new THREE.Mesh(jambGeo, mats.stone);
  jambBack.position.set(0, ceilingTopY * 0.5, zBackJamb - 0.12);
  jambBack.castShadow = true;
  jambBack.receiveShadow = true;

  const jambFront = new THREE.Mesh(jambGeo, mats.stone);
  jambFront.position.set(0, ceilingTopY * 0.5, zFrontJamb + 0.12);
  jambFront.castShadow = true;
  jambFront.receiveShadow = true;
  group.add(jambBack, jambFront);

  // Iron U-channel guide tracks running vertically up both jambs
  const trackGeo = new THREE.BoxGeometry(w + 0.16, h + 3.4, 0.18);
  const trackBack = new THREE.Mesh(trackGeo, mats.iron);
  trackBack.position.set(0, (h + 3.4) / 2, zBackJamb + 0.34);
  const trackFront = new THREE.Mesh(trackGeo, mats.iron);
  trackFront.position.set(0, (h + 3.4) / 2, zFrontJamb - 0.34);
  group.add(trackBack, trackFront);

  // Solid double-walled stone gatehouse bulkhead above the doorway arch up to the ceiling
  // (leaves a clean central slot for the portcullis bars to retract into, with zero open hole above the gate!)
  const wallFaceGeo = new THREE.BoxGeometry(0.22, upperWallH, zSpan + 0.36);
  [-0.21, 0.21].forEach((wx) => {
    const wallFace = new THREE.Mesh(wallFaceGeo, mats.stone);
    wallFace.position.set(wx, h + 0.06 + upperWallH * 0.5, zCenter);
    wallFace.castShadow = true;
    wallFace.receiveShadow = true;
    group.add(wallFace);
  });

  // Solid top capstone wall closing the upper portcullis slot up into the ceiling beams
  const slotCapBottom = Math.min(ceilingTopY - 0.6, h * 2 + 0.05);
  const slotCapH = Math.max(0.6, ceilingTopY - slotCapBottom);
  const slotCap = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.56, slotCapH, zSpan + 0.42),
    mats.stone
  );
  slotCap.position.set(0, slotCapBottom + slotCapH * 0.5, zCenter);
  slotCap.castShadow = true;
  slotCap.receiveShadow = true;
  group.add(slotCap);

  // Heavy wrought-iron doorway arch lintel plates & cornice moulding framing the gate opening
  const lintelTrimGeo = new THREE.BoxGeometry(0.24, 0.24, zSpan + 0.38);
  [-0.22, 0.22].forEach((lx) => {
    const lintelTrim = new THREE.Mesh(lintelTrimGeo, mats.iron);
    lintelTrim.position.set(lx, h + 0.12, zCenter);
    group.add(lintelTrim);
  });

  const lintelCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.72, 0.42, zSpan + 0.42), mats.stone);
  lintelCap.position.set(0, h + 2.86, zCenter);
  lintelCap.castShadow = true;
  lintelCap.receiveShadow = true;
  group.add(lintelCap);

  // Riveted iron portcullis grille spanning the full widened corridor width
  const portcullis = new THREE.Group();
  const beamSpanZ = zSpan - 1.05;
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, beamSpanZ), mats.iron);
  topBeam.position.set(0, h - 0.11, zCenter);
  topBeam.castShadow = true;
  const midBeam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, beamSpanZ), mats.iron);
  midBeam.position.set(0, h * 0.52, zCenter);
  const botBeam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, beamSpanZ), mats.iron);
  botBeam.position.set(0, 0.2, zCenter);
  portcullis.add(topBeam, midBeam, botBeam);

  const barCount = 17;
  const barZStart = zCenter - (beamSpanZ - 0.45) * 0.5;
  const barZSpan = beamSpanZ - 0.45;
  for (let b = 0; b < barCount; b++) {
    const bz = barZStart + (b / (barCount - 1)) * barZSpan;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, h - 0.18, 8), mats.iron);
    bar.position.set(0, h * 0.5 + 0.05, bz);
    bar.castShadow = true;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.22, 8), mats.iron);
    spike.position.set(0, 0.06, bz);
    spike.rotation.x = Math.PI;
    portcullis.add(bar, spike);
  }
  group.add(portcullis);

  // Twin overhead brass pulley wheels + brackets mounted cleanly on the approach face of the stone wall
  const makePulley = (pz: number) => {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.22), mats.iron);
    bracket.position.set(-0.34, h + 0.52, pz);
    group.add(bracket);

    const pGroup = new THREE.Group();
    pGroup.position.set(-0.38, h + 0.52, pz);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.06, 8, 18), mats.brass);
    rim.rotation.y = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.22, 10), mats.iron);
    hub.rotation.z = Math.PI / 2;
    pGroup.add(rim, hub);
    for (let s = 0; s < 3; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.06), mats.brass);
      spoke.rotation.x = (s / 3) * Math.PI;
      pGroup.add(spoke);
    }
    group.add(pGroup);
    return pGroup;
  };
  const pulleyZBack = zCenter - 3.3;
  const pulleyZFront = zCenter + 3.3;
  const pulleyL = makePulley(pulleyZBack);
  const pulleyR = makePulley(pulleyZFront);

  // Twin hoist chains connecting portcullis level to overhead pulley axles
  const chainGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 8);
  const chainL = new THREE.Mesh(chainGeo, mats.iron);
  chainL.position.set(-0.38, h + 0.26, pulleyZBack);
  const chainR = new THREE.Mesh(chainGeo, mats.iron);
  chainR.position.set(-0.38, h + 0.26, pulleyZFront);
  group.add(chainL, chainR);

  // Heavy cast-iron counterweight riding along back jamb (descends as portcullis rises!)
  const counterweight = new THREE.Group();
  counterweight.position.set(-0.52, h + 0.15, zBackJamb + 0.45);
  const cwBlock = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.44), mats.iron);
  cwBlock.castShadow = true;
  const cwBand = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.48), mats.brass);
  counterweight.add(cwBlock, cwBand);
  group.add(counterweight);

  // Brass status lock indicator lamps mounted on the front doorway jamb
  const indicators: THREE.Mesh[] = [];
  const lampCount = Math.max(1, reqCount);
  const lampZ = zFrontJamb - 0.58;
  const lampPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.24 + lampCount * 0.26, 0.34),
    mats.iron
  );
  lampPanel.position.set(-0.34, 1.55, lampZ);
  group.add(lampPanel);

  for (let i = 0; i < lampCount; i++) {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.08, 10), mats.brass);
    bezel.rotation.z = Math.PI / 2;
    const ly = 1.55 + (i - (lampCount - 1) * 0.5) * 0.25;
    bezel.position.set(-0.5, ly, lampZ);
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xb53c2e })
    );
    lamp.position.set(-0.54, ly, lampZ);
    group.add(bezel, lamp);
    indicators.push(lamp);
  }

  // Heavy brass padlock & keyhole attached directly to the rising portcullis grille so it never floats
  let lockCylinder: THREE.Group | null = null;
  if (hasKey) {
    const padlockPivot = new THREE.Group();
    padlockPivot.position.set(-0.22, h * 0.44, zCenter + 2.4);
    portcullis.add(padlockPivot);

    const haspPlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.42), mats.iron);
    haspPlate.position.set(0.08, 0.12, 0);
    padlockPivot.add(haspPlate);

    const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.036, 8, 16, Math.PI), mats.iron);
    shackle.rotation.y = Math.PI / 2;
    shackle.position.set(-0.04, 0.08, 0);
    padlockPivot.add(shackle);

    const lockBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.34), mats.brass);
    lockBox.position.set(-0.04, -0.1, 0);
    lockBox.castShadow = true;
    padlockPivot.add(lockBox);

    lockCylinder = new THREE.Group();
    lockCylinder.position.set(-0.19, -0.1, 0);
    const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 12), mats.iron);
    plug.rotation.z = Math.PI / 2;
    const slot = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.11, 0.028),
      new THREE.MeshBasicMaterial({ color: 0x050406 })
    );
    slot.position.x = -0.035;
    lockCylinder.add(plug, slot);
    padlockPivot.add(lockCylinder);
  }

  return {
    group,
    portcullis,
    pulleyL,
    pulleyR,
    chainL,
    chainR,
    counterweight,
    lockCylinder,
    indicators,
  };
}

export function createKeyMesh(mats: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const flat = new THREE.Group();
  flat.rotation.x = Math.PI / 2;
  flat.position.y = 0.045;

  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.04, 10, 18), mats.brass);
  bow.position.y = 0.21;
  flat.add(bow);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.34, 8), mats.brass);
  shaft.position.y = -0.06;
  flat.add(shaft);

  const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.036), mats.brass);
  tooth1.position.set(0.055, -0.18, 0);
  const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.036), mats.brass);
  tooth2.position.set(0.042, -0.09, 0);
  flat.add(tooth1, tooth2);

  flat.rotation.z = 0.42;
  group.add(flat);
  return group;
}

export function createExitDoorMesh(mats: MaterialLibrary): {
  group: THREE.Group;
  doorLeaf: THREE.Mesh;
} {
  const group = new THREE.Group();

  const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.8, 0.56), mats.iron);
  frameL.position.set(-0.92, 1.4, 0);
  const frameR = frameL.clone();
  frameR.position.x = 0.92;
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.38, 0.64), mats.iron);
  lintel.position.set(0, 2.82, 0);
  const stoneThreshold = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 0.78), mats.stone);
  stoneThreshold.position.set(0, 0.07, 0.08);
  group.add(frameL, frameR, lintel, stoneThreshold);

  // Door leaf with hinge pivot at right jamb
  const doorGeo = new THREE.BoxGeometry(1.56, 2.58, 0.24);
  doorGeo.translate(-0.78, 0, 0);
  const doorLeaf = new THREE.Mesh(doorGeo, mats.woodDark);
  doorLeaf.position.set(0.78, 1.32, -0.02);
  doorLeaf.castShadow = true;

  // Iron cross-straps and brass latch directly on the door leaf
  const strapTop = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.27), mats.iron);
  strapTop.position.set(-0.78, 0.74, 0);
  const strapBot = strapTop.clone();
  strapBot.position.y = -0.68;
  const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.3), mats.brass);
  lockPlate.position.set(-1.32, -0.1, 0.02);
  const handleRing = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 6, 12), mats.brass);
  handleRing.position.set(-1.32, -0.18, 0.17);
  doorLeaf.add(strapTop, strapBot, lockPlate, handleRing);
  group.add(doorLeaf);

  const lanternAbove = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffd07a })
  );
  lanternAbove.position.set(0, 3.16, 0.32);
  const lanternBracket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.34), mats.iron);
  lanternBracket.position.set(0, 3.04, 0.18);
  group.add(lanternAbove, lanternBracket);

  return { group, doorLeaf };
}

const _gearGeoCache = new Map<string, { body: THREE.ExtrudeGeometry; web: THREE.ExtrudeGeometry }>();

function getMachinedGearGeometries(radius: number, teethCount: number, spokeCount: number) {
  const rKey = `${radius.toFixed(2)}_${teethCount}_${spokeCount}`;
  const cached = _gearGeoCache.get(rKey);
  if (cached) return cached;

  // Involute-inspired gear tooth profile (root -> rising flank -> rounded crest -> falling flank -> root)
  const addendum = Math.max(0.09, Math.min(0.26, radius * 0.14));
  const dedendum = addendum * 1.15;
  const pitchR = radius;
  const outerR = pitchR + addendum;
  const rootR = Math.max(0.22, pitchR - dedendum);
  const rimInnerR = Math.max(0.18, rootR - Math.max(0.1, radius * 0.16));
  const hubOuterR = Math.max(0.14, radius * 0.3);
  const boreR = Math.max(0.055, radius * 0.11);

  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teethCount;
  for (let i = 0; i < teethCount; i++) {
    const a = i * step;
    const a0 = a;
    const a1 = a + step * 0.16;
    const a2 = a + step * 0.28;
    const a3 = a + step * 0.44;
    const a4 = a + step * 0.56;
    const a5 = a + step * 0.72;
    const a6 = a + step * 0.84;

    if (i === 0) shape.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    else shape.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    // Root fillet -> involute flank -> chamfered tip -> opposite flank -> next root
    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * (pitchR + addendum * 0.12), Math.sin(a2) * (pitchR + addendum * 0.12));
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * outerR, Math.sin(a4) * outerR);
    shape.lineTo(Math.cos(a5) * (pitchR + addendum * 0.12), Math.sin(a5) * (pitchR + addendum * 0.12));
    shape.lineTo(Math.cos(a6) * rootR, Math.sin(a6) * rootR);
  }
  shape.closePath();

  // Central axle bore hole
  const borePath = new THREE.Path();
  borePath.absarc(0, 0, boreR, 0, Math.PI * 2, true);
  shape.holes.push(borePath);

  // Curved spoked sector cutouts (real open light-passing horology gear!)
  if (radius >= 0.45 && spokeCount >= 4 && rimInnerR > hubOuterR + 0.08) {
    const holeInner = hubOuterR + radius * 0.035;
    const holeOuter = rimInnerR;
    const sector = (Math.PI * 2) / spokeCount;
    const pad = sector * 0.16;
    const segs = 10;
    for (let s = 0; s < spokeCount; s++) {
      const startA = s * sector + pad;
      const endA = (s + 1) * sector - pad;
      if (endA <= startA + 0.08) continue;
      const hPath = new THREE.Path();
      hPath.moveTo(Math.cos(startA) * holeInner, Math.sin(startA) * holeInner);
      for (let k = 0; k <= segs; k++) {
        const ang = startA + (endA - startA) * (k / segs);
        hPath.lineTo(Math.cos(ang) * holeOuter, Math.sin(ang) * holeOuter);
      }
      for (let k = segs; k >= 0; k--) {
        const ang = startA + (endA - startA) * (k / segs);
        hPath.lineTo(Math.cos(ang) * holeInner, Math.sin(ang) * holeInner);
      }
      hPath.closePath();
      shape.holes.push(hPath);
    }
  }

  const body = new THREE.ExtrudeGeometry(shape, {
    depth: 1.78,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: Math.min(0.035, addendum * 0.18),
    bevelSegments: 2,
    curveSegments: 8,
  });
  body.translate(0, 0, -0.89);
  body.computeVertexNormals();

  // Slightly recessed stepped steel rim collar ring for realistic two-tone depth
  const webShape = new THREE.Shape();
  webShape.absarc(0, 0, rootR * 0.96, 0, Math.PI * 2, false);
  const webHole = new THREE.Path();
  webHole.absarc(0, 0, rimInnerR * 0.96, 0, Math.PI * 2, true);
  webShape.holes.push(webHole);
  const web = new THREE.ExtrudeGeometry(webShape, {
    depth: 2.06,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.02,
    bevelSegments: 1,
    curveSegments: 24,
  });
  web.translate(0, 0, -1.03);
  web.computeVertexNormals();

  const res = { body, web };
  _gearGeoCache.set(rKey, res);
  return res;
}

export function createGearWheelMesh(radius: number, mats: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const teethCount = Math.max(12, Math.min(28, Math.round(radius * 10)));
  const spokeCount = radius >= 1.5 ? 6 : 5;
  const geos = getMachinedGearGeometries(radius, teethCount, spokeCount);

  const gearBody = new THREE.Mesh(geos.body, mats.brass);
  gearBody.castShadow = true;
  gearBody.receiveShadow = true;
  group.add(gearBody);

  // Dark forged iron rim band framing the machined brass teeth
  const rimBand = new THREE.Mesh(geos.web, mats.iron);
  rimBand.castShadow = true;
  rimBand.receiveShadow = true;
  group.add(rimBand);

  // Stepped central hub boss & bearing flange
  const hubOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.3, radius * 0.32, 2.26, 20),
    mats.iron
  );
  hubOuter.rotation.x = Math.PI / 2;
  hubOuter.castShadow = true;
  const hubInner = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.17, radius * 0.17, 2.52, 16),
    mats.brass
  );
  hubInner.rotation.x = Math.PI / 2;
  const hexNut = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.125, radius * 0.125, 2.68, 6),
    mats.iron
  );
  hexNut.rotation.x = Math.PI / 2;
  group.add(hubOuter, hubInner, hexNut);

  // Radial rivet bolts along the outer rim flange
  const boltCount = spokeCount * 2;
  const boltR = radius * 0.72;
  const boltGeo = new THREE.CylinderGeometry(
    Math.max(0.025, radius * 0.032),
    Math.max(0.025, radius * 0.032),
    2.22,
    6
  );
  boltGeo.rotateX(Math.PI / 2);
  for (let b = 0; b < boltCount; b++) {
    const ba = (b / boltCount) * Math.PI * 2;
    const bolt = new THREE.Mesh(boltGeo, mats.brass);
    bolt.position.set(Math.cos(ba) * boltR, Math.sin(ba) * boltR, 0);
    group.add(bolt);
  }

  return group;
}

export function createChandelierMesh(mats: MaterialLibrary): {
  group: THREE.Group;
  flames: THREE.Group[];
} {
  const group = new THREE.Group();
  const flames: THREE.Group[] = [];

  // Linked wrought-iron suspension chain (alternating forged ovals)
  const linkGeo = new THREE.TorusGeometry(0.075, 0.018, 6, 10);
  for (let c = 0; c < 18; c++) {
    const link = new THREE.Mesh(linkGeo, mats.iron);
    link.position.y = 0.25 + c * 0.28;
    link.rotation.y = c % 2 === 0 ? 0 : Math.PI / 2;
    group.add(link);
  }

  // Turned central brass & iron urn column
  const hub = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.06, -0.35),
        new THREE.Vector2(0.14, -0.18),
        new THREE.Vector2(0.22, -0.05),
        new THREE.Vector2(0.18, 0.12),
        new THREE.Vector2(0.11, 0.24),
        new THREE.Vector2(0.14, 0.34),
      ],
      14
    ),
    mats.iron
  );
  const crownCollar = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.032, 8, 16), mats.brass);
  crownCollar.rotation.x = Math.PI / 2;
  crownCollar.position.y = 0.24;
  group.add(hub, crownCollar);

  // Double-banded riveted iron wagon ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.062, 10, 28), mats.iron);
  ring.rotation.x = Math.PI / 2;
  const ringTrim = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.022, 6, 28), mats.brass);
  ringTrim.rotation.x = Math.PI / 2;
  ringTrim.position.y = 0.055;
  group.add(ring, ringTrim);

  // Scrolled S-curved wrought-iron support arms
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const armGroup = new THREE.Group();
    armGroup.rotation.y = -a;
    const scrollCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.18, -0.08, 0),
      new THREE.Vector3(0.48, -0.22, 0),
      new THREE.Vector3(0.84, -0.08, 0),
      new THREE.Vector3(1.08, 0.05, 0),
    ]);
    const scrollArm = new THREE.Mesh(new THREE.TubeGeometry(scrollCurve, 12, 0.026, 6, false), mats.iron);
    const guyStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.04, 6), mats.brass);
    guyStrut.position.set(0.56, 0.16, 0);
    guyStrut.rotation.z = 1.24;
    armGroup.add(scrollArm, guyStrut);
    group.add(armGroup);

    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.055, 0.05, 10), mats.brass);
    saucer.position.set(Math.cos(a) * 1.08, 0.085, Math.sin(a) * 1.08);
    const waxH = 0.18 + (i % 3) * 0.045;
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, waxH, 8), mats.porcelain);
    wax.position.set(Math.cos(a) * 1.08, 0.11 + waxH * 0.5, Math.sin(a) * 1.08);
    const flameBuilt = createFlameCluster(1.08, 0xff8926, 0xfff3c8);
    flameBuilt.group.position.set(Math.cos(a) * 1.08, 0.11 + waxH, Math.sin(a) * 1.08);
    flames.push(flameBuilt.group);
    group.add(saucer, wax, flameBuilt.group);
  }

  return { group, flames };
}

export function createWallSconceMesh(mats: MaterialLibrary): {
  group: THREE.Group;
  flame: THREE.Group;
} {
  const group = new THREE.Group();
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.62, 0.08), mats.iron);
  plaque.position.z = 0.04;
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.32), mats.brass);
  bracket.position.set(0, -0.08, 0.2);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.05, 0.08, 10), mats.brass);
  cup.position.set(0, 0.0, 0.34);
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.22, 8), mats.porcelain);
  candle.position.set(0, 0.14, 0.34);
  const flameBuilt = createFlameCluster(1.05, 0xff8926, 0xfff3c8);
  const flame = flameBuilt.group;
  flame.position.set(0, 0.24, 0.34);
  group.add(plaque, bracket, cup, candle, flame);
  return { group, flame };
}

let _winResources: {
  paneGeo: THREE.PlaneGeometry;
  frameVGeo: THREE.BoxGeometry;
  archGeo: THREE.TorusGeometry;
  sillGeo: THREE.BoxGeometry;
  crossGeo: THREE.BoxGeometry;
  barGeo: THREE.CylinderGeometry;
  shaftGeo: THREE.PlaneGeometry;
  shaftMat: THREE.MeshBasicMaterial;
} | null = null;

export function createGothicWindow(mats: MaterialLibrary): THREE.Group {
  if (!_winResources) {
    _winResources = {
      paneGeo: new THREE.PlaneGeometry(2.65, 5.2),
      frameVGeo: new THREE.BoxGeometry(0.14, 5.4, 0.28),
      archGeo: new THREE.TorusGeometry(1.35, 0.12, 6, 14, Math.PI),
      sillGeo: new THREE.BoxGeometry(3.15, 0.24, 0.48),
      crossGeo: new THREE.BoxGeometry(2.75, 0.14, 0.25),
      barGeo: new THREE.CylinderGeometry(0.042, 0.042, 1, 6),
      shaftGeo: new THREE.PlaneGeometry(2.7, 8.4),
      shaftMat: new THREE.MeshBasicMaterial({
        color: 0x87b2e6,
        transparent: true,
        opacity: 0.055,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    };
  }
  const wr = _winResources;
  const group = new THREE.Group();

  // Transparent leaded glass pane looking straight through to the 3D exterior nightscape
  const pane = new THREE.Mesh(wr.paneGeo, mats.glass);
  pane.renderOrder = 2;

  const frameV = new THREE.Mesh(wr.frameVGeo, mats.iron);
  const frameL = new THREE.Mesh(wr.frameVGeo, mats.iron);
  frameL.position.x = -1.35;
  const frameR = new THREE.Mesh(wr.frameVGeo, mats.iron);
  frameR.position.x = 1.35;
  const archTop = new THREE.Mesh(wr.archGeo, mats.stone);
  archTop.position.set(0, 2.6, 0.02);
  const sill = new THREE.Mesh(wr.sillGeo, mats.stone);
  sill.position.set(0, -2.65, 0.14);
  const cross1 = new THREE.Mesh(wr.crossGeo, mats.iron);
  cross1.position.set(0, 1.5, 0.06);
  const cross2 = new THREE.Mesh(wr.crossGeo, mats.iron);
  cross2.position.set(0, 0.0, 0.06);
  const cross3 = new THREE.Mesh(wr.crossGeo, mats.iron);
  cross3.position.set(0, -1.45, 0.06);

  group.add(pane, frameV, frameL, frameR, archTop, sill, cross1, cross2, cross3);

  // Heavy wrought-iron vertical bars running cleanly up into the gothic arch
  const barOffsets = [-0.95, -0.48, 0.48, 0.95];
  for (const bx of barOffsets) {
    const archH = Math.sqrt(Math.max(0, 1.32 * 1.32 - bx * bx));
    const totalH = 5.2 + archH;
    const bar = new THREE.Mesh(wr.barGeo, mats.iron);
    bar.scale.set(1, totalH, 1);
    bar.position.set(bx, -2.6 + totalH * 0.5, 0.07);
    group.add(bar);
  }
  // Center vertical bar extending into the top of the arch
  const centerBar = new THREE.Mesh(wr.barGeo, mats.iron);
  centerBar.scale.set(1.18, 6.52, 1.18);
  centerBar.position.set(0, -2.6 + 6.52 * 0.5, 0.07);
  group.add(centerBar);

  const shaft = new THREE.Mesh(wr.shaftGeo, wr.shaftMat);
  shaft.position.set(0.45, -1.8, 3.2);
  shaft.rotation.x = -0.52;
  shaft.rotation.z = -0.14;
  shaft.renderOrder = 3;

  group.add(shaft);
  return group;
}

export interface GasPuff {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  phase: number;
  driftX: number;
  driftZ: number;
  baseScale: number;
}

export function createSteamVentMesh(
  direction: 'up' | 'left' | 'right',
  _length: number,
  mats: MaterialLibrary
): { group: THREE.Group; puffs: GasPuff[]; warningSeep: THREE.Mesh } {
  const group = new THREE.Group();

  // Heavy recessed iron floor grate & dark inner pipe bore (no bright light-cone look)
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 0.14, 14), mats.iron);
  collar.position.y = -0.06;
  const bore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.15, 14),
    new THREE.MeshBasicMaterial({ color: 0x15181c })
  );
  bore.position.y = -0.055;
  const grateRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 6, 14), mats.iron);
  grateRing.rotation.x = Math.PI / 2;
  grateRing.position.y = 0.015;
  const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.035, 0.055), mats.iron);
  bar1.position.y = 0.02;
  const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, 0.84), mats.iron);
  bar2.position.y = 0.02;
  const bar3 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.03, 0.04), mats.iron);
  bar3.rotation.y = Math.PI / 4;
  bar3.position.y = 0.02;
  const bar4 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.03, 0.04), mats.iron);
  bar4.rotation.y = -Math.PI / 4;
  bar4.position.y = 0.02;

  // Faint pale silver valve seam around the rim
  const valveTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.5, 0.022, 6, 16),
    new THREE.MeshStandardMaterial({
      color: 0x9aa4ae,
      emissive: 0x4b5560,
      emissiveIntensity: 0.42,
      roughness: 0.6,
    })
  );
  valveTrim.rotation.x = Math.PI / 2;
  valveTrim.position.y = 0.0;

  if (direction === 'left') group.rotation.z = Math.PI / 2;
  if (direction === 'right') group.rotation.z = -Math.PI / 2;
  group.add(collar, bore, grateRing, bar1, bar2, bar3, bar4, valveTrim);

  // Subtle creeping pale-white warning seep on the floor right before gas erupts
  const warningSeep = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 16),
    new THREE.MeshBasicMaterial({
      color: 0xe6edf2,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  warningSeep.rotation.x = -Math.PI / 2;
  warningSeep.position.y = 0.04;
  group.add(warningSeep);

  // Rising billowing white gas puffs
  const puffGeo = new THREE.IcosahedronGeometry(0.32, 1);
  const puffColors = [0xf2f6fa, 0xe0e6ec, 0xcad3dc, 0xe8eef3];
  const puffs: GasPuff[] = [];
  const puffCount = 12;
  for (let i = 0; i < puffCount; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: puffColors[i % puffColors.length],
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(puffGeo, mat);
    mesh.visible = false;
    group.add(mesh);
    const angle = (i / puffCount) * Math.PI * 2 + (i % 2) * 0.5;
    puffs.push({
      mesh,
      mat,
      phase: i / puffCount,
      driftX: Math.cos(angle) * (0.28 + (i % 3) * 0.14),
      driftZ: Math.sin(angle) * (0.28 + ((i + 1) % 3) * 0.14),
      baseScale: 0.72 + (i % 4) * 0.16,
    });
  }

  return { group, puffs, warningSeep };
}

export function createTablePropMesh(
  kind: TablePropKind,
  mats: MaterialLibrary
): {
  group: THREE.Group;
  tiltPivot: THREE.Group;
  flame?: THREE.Group;
  radius: number;
  height: number;
} {
  const group = new THREE.Group();
  const tiltPivot = new THREE.Group();
  group.add(tiltPivot);

  if (kind === 'mug') {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.115, 0.3, 10), mats.porcelain);
    cup.position.y = 0.15;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 5, 8), mats.porcelain);
    handle.position.set(0.14, 0.15, 0);
    tiltPivot.add(cup, handle);
    return { group, tiltPivot, radius: 0.17, height: 0.3 };
  }

  if (kind === 'plate') {
    const bottomPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 0.06, 12), mats.porcelain);
    bottomPlate.position.y = 0.03;
    const topPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.055, 12), mats.porcelain);
    topPlate.position.set(0.02, 0.078, -0.01);
    topPlate.rotation.z = 0.05;
    tiltPivot.add(bottomPlate, topPlate);
    return { group, tiltPivot, radius: 0.34, height: 0.12 };
  }

  if (kind === 'bottle') {
    const bottleMat = new THREE.MeshStandardMaterial({
      color: 0x264431,
      roughness: 0.18,
      metalness: 0.05,
      transparent: true,
      opacity: 0.88,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.34, 10), bottleMat);
    body.position.y = 0.17;
    const shoulder = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.13, 10), bottleMat);
    shoulder.position.y = 0.405;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.14, 8), bottleMat);
    neck.position.y = 0.52;
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.035, 0.05, 8), mats.wood);
    cork.position.y = 0.6;
    tiltPivot.add(body, shoulder, neck, cork);
    return { group, tiltPivot, radius: 0.15, height: 0.62 };
  }

  if (kind === 'teapot') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), mats.porcelain);
    body.scale.set(1.05, 0.82, 1.05);
    body.position.y = 0.155;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.07, 10), mats.porcelain);
    lid.position.y = 0.31;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), mats.brass);
    knob.position.y = 0.36;
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.045, 0.18, 8), mats.porcelain);
    spout.position.set(0.19, 0.18, 0);
    spout.rotation.z = -0.85;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.022, 5, 10), mats.porcelain);
    handle.position.set(-0.18, 0.17, 0);
    tiltPivot.add(body, lid, knob, spout, handle);
    return { group, tiltPivot, radius: 0.24, height: 0.38 };
  }

  // Candlestick with realistic layered flame (illuminated via pooled light in engine)
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.14, 0.24, 10), mats.brass);
  base.position.y = 0.12;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.04, 10), mats.brass);
  collar.position.y = 0.25;
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.26, 8), mats.porcelain);
  candle.position.y = 0.39;
  const flameBuilt = createFlameCluster(0.88, 0xff8c2a, 0xfff3c6);
  const flame = flameBuilt.group;
  flame.position.y = 0.51;
  tiltPivot.add(base, collar, candle, flame);
  return { group, tiltPivot, flame, radius: 0.15, height: 0.55 };
}

let _shardGeo: THREE.TetrahedronGeometry | null = null;
let _shardGlassMat: THREE.MeshStandardMaterial | null = null;

export function createPropShardMesh(
  kind: 'ceramic' | 'glass',
  mats: MaterialLibrary
): THREE.Mesh {
  if (!_shardGeo) {
    _shardGeo = new THREE.TetrahedronGeometry(0.09, 0);
  }
  if (kind === 'glass' && !_shardGlassMat) {
    _shardGlassMat = new THREE.MeshStandardMaterial({
      color: 0x356045,
      roughness: 0.15,
      transparent: true,
      opacity: 0.82,
    });
  }
  const mesh = new THREE.Mesh(_shardGeo, kind === 'glass' ? _shardGlassMat! : mats.porcelain);
  const s = 0.8 + Math.random() * 0.5;
  mesh.scale.set(1.2 * s, 0.45 * s, 0.9 * s);
  return mesh;
}

export function createBrazierMesh(mats: MaterialLibrary): {
  group: THREE.Group;
  flame: THREE.Group;
  emberCore: THREE.Mesh;
} {
  const group = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.24, 12), mats.stone);
  plinth.position.y = 0.12;
  plinth.castShadow = true;
  group.add(plinth);

  for (let l = 0; l < 3; l++) {
    const ang = (l / 3) * Math.PI * 2 + 0.3;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.82, 8), mats.iron);
    leg.position.set(Math.cos(ang) * 0.32, 0.62, Math.sin(ang) * 0.32);
    leg.rotation.z = -Math.cos(ang) * 0.22;
    leg.rotation.x = Math.sin(ang) * 0.22;
    leg.castShadow = true;
    group.add(leg);
  }

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.24, 0.34, 14), mats.iron);
  bowl.position.y = 1.02;
  bowl.castShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.042, 8, 16), mats.brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.19;
  group.add(bowl, rim);

  const emberMat = new THREE.MeshStandardMaterial({
    color: 0x1e1817,
    emissive: 0x331206,
    emissiveIntensity: 0.4,
    roughness: 0.9,
  });
  const emberCore = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), emberMat);
  emberCore.scale.set(1.15, 0.45, 1.15);
  emberCore.position.y = 1.16;
  group.add(emberCore);

  const flameBuilt = createFlameCluster(1.65, 0xff781f, 0xfff1ba);
  const flame = flameBuilt.group;
  flame.position.y = 1.2;
  flame.visible = false;
  group.add(flame);

  return { group, flame, emberCore };
}

export function createBriarBarrierMesh(
  h: number,
  d: number,
  mats: MaterialLibrary
): {
  group: THREE.Group;
  solidGroup: THREE.Group;
  burnedGroup: THREE.Group;
  burnFlamesGroup: THREE.Group;
  vineMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const solidGroup = new THREE.Group();
  const burnedGroup = new THREE.Group();
  const burnFlamesGroup = new THREE.Group();
  burnedGroup.visible = false;
  burnFlamesGroup.visible = false;
  group.add(solidGroup, burnedGroup, burnFlamesGroup);

  const vineMat = new THREE.MeshStandardMaterial({
    color: 0x261f21,
    roughness: 0.92,
  });
  const thornMat = new THREE.MeshStandardMaterial({
    color: 0x452224,
    roughness: 0.72,
  });
  const podMat = new THREE.MeshStandardMaterial({
    color: 0x733126,
    emissive: 0x421208,
    emissiveIntensity: 0.55,
    roughness: 0.48,
  });

  const vineCount = 17;
  for (let i = 0; i < vineCount; i++) {
    const zPos = (i / (vineCount - 1) - 0.5) * Math.max(2.4, d * 0.96);
    const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, h * 1.05, 7), vineMat);
    vine.position.set(((i % 3) - 1) * 0.24, h / 2, zPos);
    vine.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.22;
    vine.rotation.x = ((i % 3) - 1) * 0.14;
    vine.castShadow = true;
    solidGroup.add(vine);

    for (let t = 0; t < 3; t++) {
      const thorn = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.3, 5), thornMat);
      thorn.position.set(t % 2 === 0 ? 0.26 : -0.26, (t + 0.7) * (h / 3.4), zPos);
      thorn.rotation.z = t % 2 === 0 ? -1.1 : 1.1;
      solidGroup.add(thorn);
    }

    if (i % 2 === 0) {
      const pod = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), podMat);
      pod.position.set(((i % 4) - 1.5) * 0.14, 0.75 + (i % 3) * (h * 0.22), zPos);
      solidGroup.add(pod);
    }
  }

  for (let c = 0; c < 5; c++) {
    const crossVine = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, Math.max(3.0, d * 1.02), 7), vineMat);
    crossVine.rotation.x = Math.PI / 2;
    crossVine.position.set(0, 0.55 + c * (h * 0.2), 0);
    crossVine.rotation.y = c % 2 === 0 ? 0.12 : -0.12;
    solidGroup.add(crossVine);
  }

  const ashMat = new THREE.MeshStandardMaterial({ color: 0x161314, roughness: 0.98 });
  for (let a = 0; a < 5; a++) {
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.36, 6), ashMat);
    stump.position.set(((a % 3) - 1) * 0.18, 0.18, ((a / 4) - 0.5) * Math.max(2.0, d * 0.65));
    stump.rotation.z = (a - 2) * 0.14;
    burnedGroup.add(stump);
  }
  const emberBed = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, Math.max(2.2, d * 0.72)), mats.iron);
  emberBed.position.y = 0.04;
  burnedGroup.add(emberBed);

  // Roaring flame wall clusters spanning the full vine width for the burn animation
  const flameCount = 12;
  for (let f = 0; f < flameCount; f++) {
    const fz = (f / (flameCount - 1) - 0.5) * Math.max(2.2, d * 0.9);
    const fx = ((f % 3) - 1) * 0.22;
    const fScale = 1.85 + (f % 3) * 0.45;
    const flame = createFlameCluster(fScale, 0xff5a18, 0xffe48a);
    flame.group.position.set(fx, 0.35 + (f % 2) * 0.55, fz);
    burnFlamesGroup.add(flame.group);
  }

  return { group, solidGroup, burnedGroup, burnFlamesGroup, vineMat };
}

export function createPipeValveMesh(mats: MaterialLibrary): {
  group: THREE.Group;
  wheelPivot: THREE.Group;
  bulbs: THREE.Mesh[];
} {
  const group = new THREE.Group();

  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.35, 10), mats.iron);
  stand.position.y = 0.675;
  stand.castShadow = true;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.2, 10), mats.brass);
  collar.position.y = 1.2;
  const headerBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.26, 0.24), mats.iron);
  headerBar.position.set(0, 1.68, -0.04);
  group.add(stand, collar, headerBar);

  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(0, 1.2, 0.26);
  group.add(wheelPivot);

  const valveRedMat = new THREE.MeshStandardMaterial({ color: 0x7c2220, roughness: 0.45, metalness: 0.25 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.052, 8, 18), valveRedMat);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 10), mats.brass);
  hub.rotation.x = Math.PI / 2;
  wheelPivot.add(rim, hub);
  for (let s = 0; s < 4; s++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 6), valveRedMat);
    spoke.rotation.z = (s / 4) * Math.PI;
    wheelPivot.add(spoke);
  }

  const bulbs: THREE.Mesh[] = [];
  for (let b = 0; b < 3; b++) {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.08, 10), mats.brass);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set((b - 1) * 0.28, 1.68, 0.09);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xcc3328,
      emissive: 0xcc2218,
      emissiveIntensity: 1.1,
      roughness: 0.25,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), bulbMat);
    bulb.position.set((b - 1) * 0.28, 1.68, 0.13);
    group.add(bezel, bulb);
    bulbs.push(bulb);
  }

  return { group, wheelPivot, bulbs };
}

export function createChimeBellMesh(
  bellIndex: number,
  mats: MaterialLibrary
): {
  group: THREE.Group;
  bellPivot: THREE.Group;
  badge: THREE.Mesh;
} {
  const group = new THREE.Group();

  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.75, 0.16), mats.woodDark);
  postL.position.set(-0.62, 1.375, 0);
  postL.castShadow = true;
  const postR = postL.clone();
  postR.position.x = 0.62;
  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.22, 0.24), mats.wood);
  crossBeam.position.set(0, 2.7, 0);
  crossBeam.castShadow = true;
  group.add(postL, postR, crossBeam);

  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, 2.58, 0);
  group.add(bellPivot);

  const scale = Math.max(0.68, 1.12 - (bellIndex - 1) * 0.12);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 8), mats.iron);
  rod.position.y = -0.28;
  const bellProfile = [
    new THREE.Vector2(0.04, 0.0),
    new THREE.Vector2(0.18 * scale, -0.14 * scale),
    new THREE.Vector2(0.24 * scale, -0.52 * scale),
    new THREE.Vector2(0.42 * scale, -0.82 * scale),
    new THREE.Vector2(0.48 * scale, -0.94 * scale),
  ];
  const bellBody = new THREE.Mesh(new THREE.LatheGeometry(bellProfile, 18), mats.brass);
  bellBody.position.y = -0.44;
  bellBody.castShadow = true;
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.08 * scale, 8, 8), mats.iron);
  clapper.position.y = -0.44 - 0.92 * scale;
  bellPivot.add(rod, bellBody, clapper);

  const romans = ['I', 'II', 'III', 'IV', 'V'];
  const labelText = romans[Math.max(0, Math.min(romans.length - 1, bellIndex - 1))];
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1b1612';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#c89b4b';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 116, 116);
  ctx.fillStyle = '#f4d993';
  ctx.font = 'bold 68px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelText, 64, 68);
  const badgeTex = new THREE.CanvasTexture(canvas);
  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.42, 0.06),
    new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.45, emissive: 0x261d0e, emissiveIntensity: 0.35 })
  );
  badge.position.set(0, 2.72, 0.14);
  group.add(badge);

  return { group, bellPivot, badge };
}

export function createMirrorBustMesh(mats: MaterialLibrary): {
  group: THREE.Group;
  bustPivot: THREE.Group;
  ring: THREE.Mesh;
  beamCone: THREE.Mesh;
} {
  const group = new THREE.Group();

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.54, 1.04, 12), mats.stone);
  plinth.position.y = 0.52;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xd99b38,
    emissive: 0xb56d18,
    emissiveIntensity: 0.9,
    roughness: 0.35,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.045, 8, 20), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.05;
  group.add(ring);

  const bustPivot = new THREE.Group();
  bustPivot.position.y = 1.08;
  group.add(bustPivot);

  const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.42, 12), mats.porcelain);
  shoulders.position.y = 0.21;
  shoulders.castShadow = true;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.2, 10), mats.porcelain);
  neck.position.y = 0.48;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), mats.porcelain);
  head.scale.set(1.05, 1.24, 0.9);
  head.position.y = 0.74;
  head.castShadow = true;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 6), mats.porcelain);
  nose.rotation.z = -Math.PI / 2;
  nose.position.set(0.24, 0.72, 0);
  const monocle = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.014, 8, 14), mats.brass);
  monocle.rotation.y = Math.PI / 2;
  monocle.position.set(0.22, 0.78, 0.075);
  bustPivot.add(shoulders, neck, head, nose, monocle);

  const beamGeo = new THREE.ConeGeometry(0.42, 2.8, 14, 1, true);
  beamGeo.rotateZ(-Math.PI / 2);
  beamGeo.translate(1.4, 0, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffdf99,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beamCone = new THREE.Mesh(beamGeo, beamMat);
  beamCone.position.set(0.22, 0.78, 0);
  bustPivot.add(beamCone);

  return { group, bustPivot, ring, beamCone };
}

export function createFuseCoreMesh(mats: MaterialLibrary): {
  group: THREE.Group;
  glassTube: THREE.Mesh;
} {
  const group = new THREE.Group();

  const capMat = new THREE.MeshStandardMaterial({
    color: 0xb68a3e,
    roughness: 0.34,
    metalness: 0.78,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffb84d,
    emissive: 0xff8b1f,
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.1,
  });
  const coilMat = new THREE.MeshStandardMaterial({
    color: 0xffe6a3,
    emissive: 0xffbd42,
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });

  const bottomCap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.09, 14), capMat);
  bottomCap.position.y = 0.045;
  bottomCap.castShadow = true;

  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.09, 14), capMat);
  topCap.position.y = 0.435;
  topCap.castShadow = true;

  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 8, 14, Math.PI), mats.iron);
  handle.position.y = 0.48;

  const glassTube = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.32, 14), glassMat);
  glassTube.position.y = 0.24;

  const filament = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.28, 8), coilMat);
  filament.position.y = 0.24;

  for (let r = 0; r < 3; r++) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 6), mats.iron);
    const ang = (r / 3) * Math.PI * 2;
    strut.position.set(Math.cos(ang) * 0.138, 0.24, Math.sin(ang) * 0.138);
    group.add(strut);
  }

  group.add(bottomCap, topCap, handle, glassTube, filament);
  return { group, glassTube };
}

export function createFuseSocketMesh(mats: MaterialLibrary): {
  group: THREE.Group;
  statusBulb: THREE.Mesh;
  insertedCore: THREE.Group;
} {
  const group = new THREE.Group();

  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.48, 0.48), mats.iron);
  pedestal.position.y = 0.74;
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;

  const baseFoot = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.62), mats.stone);
  baseFoot.position.y = 0.07;

  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.66, 0.12), mats.brass);
  bezel.position.set(0, 1.02, 0.24);

  const recess = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.16, 14),
    new THREE.MeshStandardMaterial({ color: 0x0b0a0c, roughness: 0.9 })
  );
  recess.rotation.x = Math.PI / 2;
  recess.position.set(0, 1.02, 0.23);

  const clampTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.16), mats.brass);
  clampTop.position.set(0, 1.24, 0.28);
  const clampBot = clampTop.clone();
  clampBot.position.y = 0.8;

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xcc3328,
    emissive: 0xcc2218,
    emissiveIntensity: 1.25,
    roughness: 0.25,
  });
  const statusBulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), bulbMat);
  statusBulb.position.set(0, 1.56, 0.06);

  const domeGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.08, 10), mats.brass);
  domeGuard.position.set(0, 1.49, 0.06);

  const inserted = createFuseCoreMesh(mats);
  inserted.group.position.set(0, 0.78, 0.27);
  inserted.group.visible = false;

  group.add(pedestal, baseFoot, bezel, recess, clampTop, clampBot, statusBulb, domeGuard, inserted.group);
  return { group, statusBulb, insertedCore: inserted.group };
}

export interface TimeKeeperRig {
  root: THREE.Group;
  torsoPivot: THREE.Group;
  headGroup: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  hourHand: THREE.Mesh;
  minuteHand: THREE.Mesh;
  shoulderGearL: THREE.Group;
  shoulderGearR: THREE.Group;
  clockFaceMat: THREE.MeshStandardMaterial;
  faceFrontMesh: THREE.Mesh;
  faceFrontBasePos: Float32Array;
  faceRimMesh: THREE.Mesh;
  faceRimBasePos: Float32Array;
  casingMesh: THREE.Mesh;
  casingBasePos: Float32Array;
  spireMain: THREE.Mesh;
  spireL: THREE.Mesh;
  spireR: THREE.Mesh;
  faceDripMat: THREE.MeshStandardMaterial;
  faceDrips: THREE.Mesh[];
  meltFlame: THREE.Group;
  neckGlow: THREE.Mesh;
  telegraphHalo: THREE.Mesh;
  shockwaveRing: THREE.Mesh;
  secondaryRing: THREE.Mesh;
  sweepBeam: THREE.Group;
  sweepBeamMat: THREE.MeshBasicMaterial;
}

export function createTimeKeeperMesh(mats: MaterialLibrary): TimeKeeperRig {
  const root = new THREE.Group();

  const coatMat = new THREE.MeshStandardMaterial({
    color: 0x181520,
    roughness: 0.88,
    metalness: 0.08,
  });
  const mantleMat = new THREE.MeshStandardMaterial({
    color: 0x261a24,
    roughness: 0.82,
    metalness: 0.12,
  });
  const brassRich = new THREE.MeshStandardMaterial({
    color: 0xc89a42,
    roughness: 0.34,
    metalness: 0.82,
  });

  // Heavy iron-greaved legs
  const makeLeg = (zOffset: number) => {
    const leg = new THREE.Group();
    leg.position.set(0, 1.35, zOffset);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.72, 10), coatMat);
    thigh.position.y = -0.35;
    thigh.castShadow = true;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.65, 10), mats.iron);
    shin.position.y = -0.95;
    shin.castShadow = true;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 0.36), mats.iron);
    boot.position.set(0.14, -1.24, 0);
    boot.castShadow = true;
    leg.add(thigh, shin, boot);
    root.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(0.36);
  const rightLeg = makeLeg(-0.36);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 1.35, 0);
  root.add(torsoPivot);

  // Towering tattered clockwork overcoat
  const coatProfile = [
    new THREE.Vector2(1.06, -0.35),
    new THREE.Vector2(0.92, 0.2),
    new THREE.Vector2(0.76, 0.9),
    new THREE.Vector2(0.86, 1.65),
    new THREE.Vector2(0.96, 2.05),
    new THREE.Vector2(0.62, 2.38),
  ];
  const coat = new THREE.Mesh(new THREE.LatheGeometry(coatProfile, 20), coatMat);
  coat.castShadow = true;
  coat.receiveShadow = true;
  torsoPivot.add(coat);

  // Flared brass-edged mantle & crossed escapement chain sash
  const mantle = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.78, 16, 1, true), mantleMat);
  mantle.position.y = 1.98;
  mantle.castShadow = true;
  torsoPivot.add(mantle);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.79, 0.08, 8, 22), brassRich);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.92;
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.055, 8, 22), brassRich);
  sash.rotation.y = Math.PI / 2;
  sash.rotation.x = 0.52;
  sash.position.set(0.05, 1.56, 0);
  torsoPivot.add(belt, sash);

  // Rotating shoulder clockwork gears flanking the mantle
  const shoulderGearL = createGearWheelMesh(0.62, mats);
  shoulderGearL.position.set(-0.22, 2.15, 0.92);
  shoulderGearL.scale.set(1, 1, 0.16);
  const shoulderGearR = createGearWheelMesh(0.62, mats);
  shoulderGearR.position.set(-0.22, 2.15, -0.92);
  shoulderGearR.scale.set(1, 1, 0.16);
  torsoPivot.add(shoulderGearL, shoulderGearR);

  // Ornate glowing Roman-numeral clock-face head with live spinning hands
  const headGroup = new THREE.Group();
  headGroup.position.set(0.18, 2.95, 0);
  torsoPivot.add(headGroup);

  const clockCanvas = document.createElement('canvas');
  clockCanvas.width = 512;
  clockCanvas.height = 512;
  const cctx = clockCanvas.getContext('2d')!;
  cctx.fillStyle = '#5c3d24';
  cctx.beginPath();
  cctx.arc(256, 256, 250, 0, Math.PI * 2);
  cctx.fill();
  // Clip carved woodgrain planks & knots inside the circular wooden dial
  cctx.save();
  cctx.beginPath();
  cctx.arc(256, 256, 248, 0, Math.PI * 2);
  cctx.clip();
  for (let y = 0; y < 512; y += 6) {
    const shade = (y * 17) % 19;
    cctx.strokeStyle = y % 12 === 0 ? `rgba(52,30,14,${0.32 + (shade % 5) * 0.06})` : `rgba(118,78,44,${0.22 + (shade % 4) * 0.05})`;
    cctx.lineWidth = 2 + (y % 4);
    cctx.beginPath();
    for (let x = 0; x <= 512; x += 32) {
      const wave = Math.sin(x * 0.018 + y * 0.055) * 5.5 + Math.cos(x * 0.009 - y * 0.03) * 3.0;
      if (x === 0) cctx.moveTo(x, y + wave);
      else cctx.lineTo(x, y + wave);
    }
    cctx.stroke();
  }
  // Subtle wood plank seams & wood knot rings
  cctx.strokeStyle = 'rgba(28, 15, 7, 0.55)';
  cctx.lineWidth = 4;
  for (const py of [128, 256, 384]) {
    cctx.beginPath();
    cctx.moveTo(0, py);
    cctx.lineTo(512, py);
    cctx.stroke();
  }
  for (const [kx, ky, kr] of [[156, 178, 18], [344, 336, 22]]) {
    for (let r = 4; r <= kr; r += 4) {
      cctx.strokeStyle = 'rgba(42, 22, 9, 0.35)';
      cctx.lineWidth = 2;
      cctx.beginPath();
      cctx.ellipse(kx, ky, r * 1.4, r * 0.72, 0.15, 0, Math.PI * 2);
      cctx.stroke();
    }
  }
  cctx.restore();
  cctx.strokeStyle = '#24140a';
  cctx.lineWidth = 22;
  cctx.beginPath();
  cctx.arc(256, 256, 244, 0, Math.PI * 2);
  cctx.stroke();
  for (let t = 0; t < 12; t++) {
    const a = (t / 12) * Math.PI * 2;
    cctx.strokeStyle = '#180d05';
    cctx.lineWidth = t % 3 === 0 ? 15 : 7;
    cctx.beginPath();
    cctx.moveTo(256 + Math.cos(a) * 188, 256 + Math.sin(a) * 188);
    cctx.lineTo(256 + Math.cos(a) * 232, 256 + Math.sin(a) * 232);
    cctx.stroke();
  }
  cctx.fillStyle = '#160b04';
  cctx.font = 'bold 60px serif';
  cctx.textAlign = 'center';
  cctx.textBaseline = 'middle';
  cctx.fillText('XII', 256, 102);
  cctx.fillText('III', 406, 256);
  cctx.fillText('VI', 256, 412);
  cctx.fillText('IX', 106, 256);
  const clockTex = new THREE.CanvasTexture(clockCanvas);

  const clockFaceMat = new THREE.MeshStandardMaterial({
    map: clockTex,
    color: 0xc89d72,
    emissive: 0x3a1c08,
    emissiveIntensity: 0.14,
    roughness: 0.86,
    metalness: 0.04,
  });

  const casingGeo = new THREE.CylinderGeometry(0.72, 0.72, 0.44, 28, 3);
  casingGeo.rotateZ(Math.PI / 2);
  const casing = new THREE.Mesh(casingGeo, mats.woodDark);
  casing.castShadow = true;
  const casingBasePos = new Float32Array((casingGeo.attributes.position.array as Float32Array).slice());

  const faceFrontGeo = new THREE.CircleGeometry(0.66, 32);
  faceFrontGeo.rotateY(Math.PI / 2);
  const faceFront = new THREE.Mesh(faceFrontGeo, clockFaceMat);
  faceFront.position.x = 0.23;
  const faceFrontBasePos = new Float32Array((faceFrontGeo.attributes.position.array as Float32Array).slice());

  const faceRimGeo = new THREE.TorusGeometry(0.69, 0.085, 12, 32);
  faceRimGeo.rotateY(Math.PI / 2);
  const faceRim = new THREE.Mesh(faceRimGeo, mats.woodDark);
  faceRim.position.x = 0.21;
  const faceRimBasePos = new Float32Array((faceRimGeo.attributes.position.array as Float32Array).slice());

  // Carved wooden spires atop the clock head
  const spireMain = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.75, 6), mats.woodDark);
  spireMain.position.y = 1.02;
  const spireL = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.48, 6), mats.wood);
  spireL.position.set(0, 0.84, 0.44);
  spireL.rotation.x = -0.3;
  const spireR = spireL.clone();
  spireR.position.z = -0.44;
  spireR.rotation.x = 0.3;

  const hourHandGeo = new THREE.BoxGeometry(0.05, 0.38, 0.08);
  hourHandGeo.translate(0, 0.16, 0);
  const hourHand = new THREE.Mesh(hourHandGeo, mats.iron);
  hourHand.position.x = 0.255;
  const minHandGeo = new THREE.BoxGeometry(0.04, 0.56, 0.055);
  minHandGeo.translate(0, 0.25, 0);
  const minuteHand = new THREE.Mesh(minHandGeo, mats.iron);
  minuteHand.position.x = 0.27;

  headGroup.add(casing, faceFront, faceRim, spireMain, spireL, spireR, hourHand, minuteHand);

  // Thick sagging molten wax/brass face drips & melted cheek globs hanging down the face
  const faceDripMat = new THREE.MeshStandardMaterial({
    color: 0xff8232,
    emissive: 0xff4512,
    emissiveIntensity: 0.9,
    roughness: 0.22,
    metalness: 0.28,
  });
  const faceDrips: THREE.Mesh[] = [];
  const dripSpecs = [
    { x: 0.26, y: -0.46, z: -0.38, r: 0.115, h: 0.56 },
    { x: 0.27, y: -0.52, z: -0.18, r: 0.135, h: 0.74 },
    { x: 0.28, y: -0.55, z: 0.04, r: 0.145, h: 0.86 },
    { x: 0.27, y: -0.5, z: 0.24, r: 0.125, h: 0.68 },
    { x: 0.25, y: -0.36, z: -0.52, r: 0.105, h: 0.52 },
    { x: 0.25, y: -0.36, z: 0.48, r: 0.105, h: 0.54 },
    // Saggy melted eye/cheek folds draping across the clock face
    { x: 0.28, y: -0.05, z: -0.28, r: 0.12, h: 0.48 },
    { x: 0.28, y: -0.08, z: 0.22, r: 0.12, h: 0.52 },
    { x: 0.29, y: 0.12, z: 0.0, r: 0.11, h: 0.44 },
    { x: 0.22, y: -0.58, z: 0.0, r: 0.18, h: 0.45 },
  ];
  dripSpecs.forEach((ds) => {
    const dGeo = new THREE.ConeGeometry(ds.r, ds.h, 10);
    dGeo.rotateX(Math.PI);
    dGeo.translate(0, -ds.h * 0.4, 0);
    const drip = new THREE.Mesh(dGeo, faceDripMat);
    drip.position.set(ds.x, ds.y, ds.z);
    drip.scale.set(0.45, 0.02, 0.45);
    drip.visible = false;
    // Bulgy rounded droplet bead at bottom of each drip
    const bead = new THREE.Mesh(new THREE.SphereGeometry(ds.r * 0.78, 8, 8), faceDripMat);
    bead.position.y = -ds.h * 0.78;
    drip.add(bead);
    headGroup.add(drip);
    faceDrips.push(drip);
  });

  // Roaring flame cluster burning directly across the wooden clock face
  const meltFlame = new THREE.Group();
  meltFlame.position.set(0.28, 0.06, 0);
  const mfOuterMat = new THREE.MeshBasicMaterial({
    color: 0xff5a12,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
  });
  const mfInnerMat = new THREE.MeshBasicMaterial({
    color: 0xffd84f,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const flameOffsets: Array<[number, number, number, number, number]> = [
    [0.06, 0.14, 0.0, 0.34, 1.08],
    [0.09, -0.06, -0.3, 0.26, 0.86],
    [0.09, -0.04, 0.3, 0.26, 0.88],
    [0.02, 0.42, -0.18, 0.24, 0.92],
    [0.02, 0.44, 0.2, 0.25, 0.95],
    [-0.08, 0.56, 0.0, 0.3, 1.15],
    [0.08, -0.3, -0.12, 0.22, 0.72],
    [0.08, -0.28, 0.16, 0.22, 0.74],
  ];
  flameOffsets.forEach(([fx, fy, fz, fr, fh], i) => {
    const f = new THREE.Mesh(
      new THREE.ConeGeometry(fr, fh, 7),
      i % 2 === 0 ? mfOuterMat : mfInnerMat
    );
    f.position.set(fx, fy, fz);
    meltFlame.add(f);
  });
  meltFlame.visible = false;
  headGroup.add(meltFlame);

  // Glowing molten stump exposed after his melted head detaches & falls off on Melt 10!
  const neckGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.36, 0.26, 12),
    new THREE.MeshBasicMaterial({ color: 0xff5a1f })
  );
  neckGlow.position.set(0.14, 2.38, 0);
  neckGlow.visible = false;
  torsoPivot.add(neckGlow);

  // Left arm holding massive glowing hourglass lantern
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(0.15, 2.02, -0.94);
  torsoPivot.add(leftShoulder);
  const lArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 1.25, 6, 12), coatMat);
  lArm.position.y = -0.68;
  lArm.castShadow = true;
  const lGauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.36, 10), brassRich);
  lGauntlet.position.y = -1.32;
  const lanternFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.68, 8, 1, true), mats.iron);
  lanternFrame.position.set(0.12, -1.78, 0);
  const lanternCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22),
    new THREE.MeshBasicMaterial({ color: 0xff9f38 })
  );
  lanternCore.position.set(0.12, -1.78, 0);
  leftShoulder.add(lArm, lGauntlet, lanternFrame, lanternCore);

  // Right arm wielding towering Pendulum Scythe
  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(0.18, 2.02, 0.94);
  torsoPivot.add(rightShoulder);
  const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 1.25, 6, 12), coatMat);
  rArm.position.y = -0.68;
  rArm.castShadow = true;
  const rGauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.36, 10), brassRich);
  rGauntlet.position.y = -1.32;
  const rFist = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), mats.iron);
  rFist.position.set(0.04, -1.5, 0);
  // Staff pivoted directly inside his clenched hand so it NEVER floats detached
  const staffGroup = new THREE.Group();
  staffGroup.position.set(0.04, -1.5, 0);
  staffGroup.rotation.z = -1.16;
  const gripCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 10), brassRich);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 3.85, 8), mats.iron);
  shaft.position.y = 0.68;
  shaft.castShadow = true;
  const bladeSocket = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.42, 10), brassRich);
  bladeSocket.position.y = 2.48;
  // Solid forged tang/neck welded right through the shaft collar into the axe blade
  const axeTang = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.115), brassRich);
  axeTang.position.set(0.11, 2.48, 0);
  axeTang.castShadow = true;
  const axeBackSpike = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.36, 4), mats.iron);
  axeBackSpike.rotation.z = Math.PI / 2;
  axeBackSpike.position.set(-0.22, 2.48, 0);
  axeBackSpike.castShadow = true;
  const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 16, 1, false, 0, Math.PI), brassRich);
  blade.rotation.x = Math.PI / 2;
  blade.rotation.z = 0;
  blade.position.set(0.06, 2.48, 0);
  blade.castShadow = true;
  const pendWeight = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), brassRich);
  pendWeight.position.set(0, -1.28, 0);
  staffGroup.add(gripCollar, shaft, bladeSocket, axeTang, axeBackSpike, blade, pendWeight);
  rightShoulder.add(rArm, rGauntlet, rFist, staffGroup);

  // Ground telegraph halo & expanding slam shockwave ring
  const telegraphHalo = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 2.6, 28),
    new THREE.MeshBasicMaterial({
      color: 0xff3b2f,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  telegraphHalo.rotation.x = -Math.PI / 2;
  telegraphHalo.position.y = 0.06;
  root.add(telegraphHalo);

  const shockwaveRing = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 1.35, 32),
    new THREE.MeshBasicMaterial({
      color: 0xffc64b,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  shockwaveRing.rotation.x = -Math.PI / 2;
  shockwaveRing.position.y = 0.25;
  root.add(shockwaveRing);

  // Second staggered shockwave ring for Phase II & III double slams
  const secondaryRing = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 1.15, 32),
    new THREE.MeshBasicMaterial({
      color: 0xff5a3c,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  secondaryRing.rotation.x = -Math.PI / 2;
  secondaryRing.position.y = 0.32;
  root.add(secondaryRing);

  // Low sweeping golden-crimson clock-hand beam (jump over it!)
  const sweepBeam = new THREE.Group();
  sweepBeam.position.y = 0.36;
  const sweepBeamMat = new THREE.MeshBasicMaterial({
    color: 0xff9e32,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sweepBlade = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.2, 0.3), sweepBeamMat);
  sweepBlade.position.x = 2.6;
  const sweepTip = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.62, 6), sweepBeamMat);
  sweepTip.rotation.z = -Math.PI / 2;
  sweepTip.position.x = 5.48;
  sweepBeam.add(sweepBlade, sweepTip);
  sweepBeam.visible = false;
  root.add(sweepBeam);

  root.scale.setScalar(1.28);
  return {
    root,
    torsoPivot,
    headGroup,
    leftShoulder,
    rightShoulder,
    leftLeg,
    rightLeg,
    hourHand,
    minuteHand,
    shoulderGearL,
    shoulderGearR,
    clockFaceMat,
    faceFrontMesh: faceFront,
    faceFrontBasePos,
    faceRimMesh: faceRim,
    faceRimBasePos,
    casingMesh: casing,
    casingBasePos,
    spireMain,
    spireL,
    spireR,
    faceDripMat,
    faceDrips,
    meltFlame,
    neckGlow,
    telegraphHalo,
    shockwaveRing,
    secondaryRing,
    sweepBeam,
    sweepBeamMat,
  };
}

export interface BossRoomTheme {
  group: THREE.Group;
  pendulums: THREE.Object3D[];
  gears: THREE.Object3D[];
}

export function createBossRoomThemeProps(roomIndex: number, mats: MaterialLibrary): BossRoomTheme {
  const group = new THREE.Group();
  const pendulums: THREE.Object3D[] = [];
  const gears: THREE.Object3D[] = [];

  // Per-room visual identity across all 10 chambers (wall tone, accent light, architectural theme)
  const palettes = [
    { wall: 0x262120, trim: 0xc2923c, accent: 0xffb35a, floor: 0x332820 }, // I: Amber Foundry
    { wall: 0x16292e, trim: 0x4caea6, accent: 0x5cd1c9, floor: 0x1e2c30 }, // II: Teal Pendulum Hall
    { wall: 0x1b2136, trim: 0x708ee0, accent: 0x9ab8ff, floor: 0x1b2033 }, // III: Lightning Belfry
    { wall: 0x311819, trim: 0xc4483a, accent: 0xff5a4a, floor: 0x2b1516 }, // IV: Cinder Crypt
    { wall: 0x292517, trim: 0xd4b546, accent: 0xffe066, floor: 0x262215 }, // V: Brass Runway
    { wall: 0x17291c, trim: 0x5ec96e, accent: 0x8ef58a, floor: 0x16241a }, // VI: Verdant Gear Pit
    { wall: 0x261a33, trim: 0x9b6ed9, accent: 0xc58aff, floor: 0x21162c }, // VII: Bell Sanctuary
    { wall: 0x331f14, trim: 0xe06d2f, accent: 0xff6e2e, floor: 0x2c1a11 }, // VIII: Quake Vault
    { wall: 0x361420, trim: 0xe03a5f, accent: 0xff2b55, floor: 0x291119 }, // IX: Furnace Spire
    { wall: 0x1a0b0e, trim: 0xff3b28, accent: 0xff2014, floor: 0x14080a }, // X: Midnight Throne
  ];
  const pal = palettes[Math.max(0, Math.min(palettes.length - 1, roomIndex))];

  const backMat = new THREE.MeshStandardMaterial({ color: pal.wall, roughness: 0.9, metalness: 0.12 });
  const trimMat = new THREE.MeshStandardMaterial({ color: pal.trim, roughness: 0.38, metalness: 0.72 });
  const accentMat = new THREE.MeshBasicMaterial({ color: pal.accent });
  const floorMat = new THREE.MeshStandardMaterial({ color: pal.floor, roughness: 0.85, metalness: 0.08 });

  // Distinct room back panel + floor runner strip so each room immediately reads as a brand-new chamber
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(21.4, 9.6, 0.35), backMat);
  backPanel.position.set(0, 4.8, -3.9);
  backPanel.receiveShadow = true;
  group.add(backPanel);

  const floorRunner = new THREE.Mesh(new THREE.BoxGeometry(21.0, 0.04, 4.6), floorMat);
  floorRunner.position.set(0, 0.02, 0.65);
  floorRunner.receiveShadow = true;
  group.add(floorRunner);

  // Subtle colored border rails framing the chamber archways
  for (const sx of [-10.2, 10.2]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.95, 9.2, 0.9), trimMat);
    pil.position.set(sx, 4.6, -3.45);
    pil.castShadow = true;
    group.add(pil);
  }
  const archBar = new THREE.Mesh(new THREE.BoxGeometry(21.2, 0.48, 0.8), trimMat);
  archBar.position.set(0, 8.95, -3.5);
  group.add(archBar);

  // Unique signature props per room
  if (roomIndex === 0) {
    // Room I: Warm brass lanterns + flanking twin gears
    for (const gx of [-6.8, 6.8]) {
      const g = createGearWheelMesh(1.45, mats);
      g.position.set(gx, 4.2, -3.45);
      g.scale.z = 0.25;
      group.add(g);
      gears.push(g);
    }
    for (const lx of [-8.0, -3.5, 3.5, 8.0]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.2, 8), mats.iron);
      post.position.set(lx, 1.1, -3.0);
      const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.24), accentMat);
      lamp.position.set(lx, 2.35, -3.0);
      group.add(post, lamp);
    }
  } else if (roomIndex === 1) {
    // Room II: Swinging teal-lit ceiling pendulums
    for (const px of [-6.5, 0, 6.5]) {
      const pivot = new THREE.Group();
      pivot.position.set(px, 8.7, -3.15);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 5.2, 8), trimMat);
      rod.position.y = -2.6;
      const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.18, 20), trimMat);
      bob.rotation.x = Math.PI / 2;
      bob.position.y = -5.2;
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), accentMat);
      core.position.set(0, -5.2, 0.12);
      pivot.add(rod, bob, core);
      group.add(pivot);
      pendulums.push(pivot);
    }
  } else if (roomIndex === 2) {
    // Room III: Copper lightning coils & glowing blue skylight bars
    for (const tx of [-7.5, -2.5, 2.5, 7.5]) {
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 6.2, 10), mats.iron);
      coil.position.set(tx, 3.1, -3.15);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), accentMat);
      orb.position.set(tx, 6.45, -3.15);
      group.add(coil, orb);
      for (let r = 0; r < 3; r++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.05, 8, 16), trimMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(tx, 4.1 + r * 0.65, -3.15);
        group.add(ring);
      }
    }
  } else if (roomIndex === 3) {
    // Room IV: Crimson crypt spikes & cracked masonry pillars
    for (let i = -8; i <= 8; i += 2) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.9 + (Math.abs(i) % 3) * 0.5, 5), trimMat);
      spike.position.set(i, 0.95, -3.25);
      group.add(spike);
    }
    for (const bx of [-6.0, 6.0]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(1.1, 8.6, 0.9), mats.iron);
      rib.position.set(bx, 4.3, -3.2);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 7.0, 0.1), accentMat);
      strip.position.set(bx, 4.3, -2.7);
      group.add(rib, strip);
    }
  } else if (roomIndex === 4) {
    // Room V: High-speed runway chevron strips & horizontal steel rollers
    for (let cx = -8; cx <= 8; cx += 2.6) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.05, 0.35), accentMat);
      strip.position.set(cx, 0.06, -1.6);
      const stripF = strip.clone();
      stripF.position.z = 2.75;
      group.add(strip, stripF);
    }
    for (const gx of [-5.8, 0, 5.8]) {
      const g = createGearWheelMesh(1.15, mats);
      g.position.set(gx, 2.2, -3.4);
      g.scale.z = 0.32;
      group.add(g);
      gears.push(g);
    }
  } else if (roomIndex === 5) {
    // Room VI: Verdant stacked clockwork foundry gears
    const specs = [
      { x: -7.2, y: 3.1, r: 1.75 },
      { x: -4.2, y: 5.5, r: 1.35 },
      { x: 4.4, y: 5.4, r: 1.45 },
      { x: 7.4, y: 2.8, r: 1.65 },
      { x: 0, y: 6.4, r: 1.15 },
    ];
    specs.forEach((sp) => {
      const g = createGearWheelMesh(sp.r, mats);
      g.position.set(sp.x, sp.y, -3.4);
      g.scale.z = 0.28;
      group.add(g);
      gears.push(g);
    });
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 20.5, 10), trimMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, 1.35, -3.15);
    group.add(pipe);
  } else if (roomIndex === 6) {
    // Room VII: Twin suspended cathedral bells & violet sanctuary banners
    for (const bx of [-5.5, 5.5]) {
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 6), mats.iron);
      chain.position.set(bx, 7.2, -3.0);
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.25, 1.9, 14), trimMat);
      bell.position.set(bx, 5.0, -3.0);
      const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), accentMat);
      clapper.position.set(bx, 3.9, -3.0);
      group.add(chain, bell, clapper);
    }
    for (const rx of [-8.8, 0, 8.8]) {
      const banner = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.2, 0.08), new THREE.MeshStandardMaterial({ color: 0x3b1f59, roughness: 0.9 }));
      banner.position.set(rx, 4.9, -3.55);
      group.add(banner);
    }
  } else if (roomIndex === 7) {
    // Room VIII: Quake Vault with tilted cracked pillars & glowing floor fissures
    for (const [px, rot] of [[-7.2, 0.14], [-2.8, -0.09], [2.9, 0.11], [7.4, -0.15]] as Array<[number, number]>) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 8.2, 0.95), mats.iron);
      pillar.position.set(px, 4.0, -3.15);
      pillar.rotation.z = rot;
      group.add(pillar);
    }
    for (const fx of [-6.0, -1.5, 3.2, 7.0]) {
      const fissure = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 4.4), accentMat);
      fissure.position.set(fx, 0.05, 0.65);
      fissure.rotation.y = (fx % 2) * 0.25;
      group.add(fissure);
    }
  } else if (roomIndex === 8) {
    // Room IX: Furnace Spire with blazing vertical slag pipes & hanging chains
    for (let px = -8.4; px <= 8.4; px += 2.8) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 8.4, 10), mats.iron);
      tube.position.set(px, 4.2, -3.25);
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 7.2, 8), accentMat);
      glow.position.set(px, 4.2, -3.02);
      group.add(tube, glow);
    }
  } else {
    // Room X: Midnight Throne — jagged cathedral halo, molten floor veins & hanging chains
    const halo = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.18, 10, 32), accentMat);
    halo.position.set(0, 4.3, -3.4);
    group.add(halo);
    for (const gx of [-5.2, 5.2]) {
      const g = createGearWheelMesh(2.0, mats);
      g.position.set(gx, 4.2, -3.45);
      g.scale.z = 0.25;
      group.add(g);
      gears.push(g);
    }
    for (let cx = -8; cx <= 8; cx += 4) {
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.6, 8), mats.iron);
      chain.position.set(cx, 6.2, -2.5);
      group.add(chain);
    }
    const altar = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.12, 4.2), accentMat);
    altar.position.set(0, 0.04, 0.65);
    group.add(altar);
  }

  return { group, pendulums, gears };
}

export function createTimeStrikeZoneMesh(): {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerFill: THREE.Mesh;
  beam: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  innerMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0xff462f,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const outerRing = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.48, 28), outerMat);
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.08;

  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xffb347,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const innerFill = new THREE.Mesh(new THREE.CircleGeometry(1.18, 24), innerMat);
  innerFill.rotation.x = -Math.PI / 2;
  innerFill.position.y = 0.06;

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.32, 11.5, 16, 1, true), beamMat);
  beam.position.y = 5.75;

  group.add(outerRing, innerFill, beam);
  group.visible = false;
  return { group, outerRing, innerFill, beam, outerMat, innerMat, beamMat };
}

let cachedRomanDialTex: THREE.CanvasTexture | null = null;
export function getRomanClockTexture(): THREE.CanvasTexture {
  if (cachedRomanDialTex) return cachedRomanDialTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Aged radial parchment patina gradient
  const grad = ctx.createRadialGradient(256, 256, 36, 256, 256, 252);
  grad.addColorStop(0, '#ead9b5');
  grad.addColorStop(0.68, '#d4bc8c');
  grad.addColorStop(0.93, '#9a7a4f');
  grad.addColorStop(1, '#3b2818');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(256, 256, 250, 0, Math.PI * 2);
  ctx.fill();

  // Subtle concentric aged ink stains & hairline cracks
  ctx.strokeStyle = 'rgba(42, 26, 14, 0.25)';
  ctx.lineWidth = 2;
  for (let cr = 0; cr < 7; cr++) {
    let ang = cr * 0.92 + 0.3;
    let r = 45 + (cr % 3) * 30;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(ang) * r, 256 + Math.sin(ang) * r);
    for (let s = 0; s < 5; s++) {
      ang += (Math.sin(cr * 3 + s * 5) * 0.14);
      r += 34;
      ctx.lineTo(256 + Math.cos(ang) * Math.min(242, r), 256 + Math.sin(ang) * Math.min(242, r));
    }
    ctx.stroke();
  }

  // Ornate railway minute track & gilded inner chapter rings
  ctx.strokeStyle = '#26180d';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(256, 256, 240, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#6c4d24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(256, 256, 218, 0, Math.PI * 2);
  ctx.arc(256, 256, 194, 0, Math.PI * 2);
  ctx.arc(256, 256, 112, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const isHour = i % 5 === 0;
    ctx.strokeStyle = isHour ? '#1a1008' : '#4a351e';
    ctx.lineWidth = isHour ? 7 : 2.5;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * (isHour ? 194 : 202), 256 + Math.sin(a) * (isHour ? 194 : 202));
    ctx.lineTo(256 + Math.cos(a) * 218, 256 + Math.sin(a) * 218);
    ctx.stroke();
  }

  // Subtle decorative sunburst rays in the center medallion
  ctx.strokeStyle = 'rgba(110, 76, 36, 0.22)';
  ctx.lineWidth = 2;
  for (let r = 0; r < 24; r++) {
    const a = (r / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * 24, 256 + Math.sin(a) * 24);
    ctx.lineTo(256 + Math.cos(a) * 108, 256 + Math.sin(a) * 108);
    ctx.stroke();
  }

  ctx.fillStyle = '#190f07';
  ctx.font = 'bold 46px "IM Fell English SC", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  romans.forEach((txt, i) => {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.translate(256 + Math.cos(a) * 156, 256 + Math.sin(a) * 156);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(txt, 0, 0);
    ctx.restore();
  });

  cachedRomanDialTex = new THREE.CanvasTexture(c);
  cachedRomanDialTex.colorSpace = THREE.SRGBColorSpace;
  return cachedRomanDialTex;
}

function makeSpadeClockHand(length: number, width: number, mat: THREE.Material): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(-width * 0.6, -length * 0.14);
  s.lineTo(-width * 0.85, 0);
  s.lineTo(-width * 0.35, length * 0.56);
  s.lineTo(-width * 0.9, length * 0.68);
  s.lineTo(0, length);
  s.lineTo(width * 0.9, length * 0.68);
  s.lineTo(width * 0.35, length * 0.56);
  s.lineTo(width * 0.85, 0);
  s.lineTo(width * 0.6, -length * 0.14);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 1,
  });
  return new THREE.Mesh(geo, mat);
}

export function createWallClockMesh(
  mats: MaterialLibrary,
  scale = 1,
  withPendulum = true
): {
  group: THREE.Group;
  hourHand: THREE.Object3D;
  minuteHand: THREE.Object3D;
  pendulum?: THREE.Group;
  faceMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const tex = getRomanClockTexture();

  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    color: 0xf4e4be,
    emissive: 0xa87022,
    emissiveIntensity: 0.36,
    roughness: 0.44,
  });

  // Stepped turned wooden & iron outer case housing
  const outerWood = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.3, 0.24, 32), mats.woodDark);
  outerWood.rotation.x = Math.PI / 2;
  outerWood.position.z = -0.02;
  const backing = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.18, 0.2, 32), mats.iron);
  backing.rotation.x = Math.PI / 2;
  backing.position.z = 0.04;
  const bezelOuter = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.1, 12, 36), mats.brass);
  bezelOuter.position.z = 0.12;
  const bezelInner = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.038, 8, 36), mats.iron);
  bezelInner.position.z = 0.15;

  // 12 brass bezel rivets
  const rivetGeo = new THREE.SphereGeometry(0.028, 6, 6);
  for (let r = 0; r < 12; r++) {
    const a = (r / 12) * Math.PI * 2;
    const rivet = new THREE.Mesh(rivetGeo, mats.brass);
    rivet.position.set(Math.cos(a) * 1.16, Math.sin(a) * 1.16, 0.21);
    group.add(rivet);
  }

  const face = new THREE.Mesh(new THREE.CircleGeometry(1.05, 36), faceMat);
  face.position.z = 0.115;

  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.12, 12), mats.brass);
  pin.rotation.x = Math.PI / 2;
  pin.position.z = 0.17;

  // Sculpted antique spade clock hands
  const hourHand = makeSpadeClockHand(0.62, 0.045, mats.iron);
  hourHand.position.z = 0.135;
  const minuteHand = makeSpadeClockHand(0.92, 0.034, mats.iron);
  minuteHand.position.z = 0.165;

  // Domed subtle glass crystal lens over the clock face
  const glassDome = new THREE.Mesh(new THREE.CircleGeometry(1.06, 32), mats.glass);
  glassDome.position.z = 0.21;
  glassDome.renderOrder = 3;

  // Ornate top suspension crown & brass bow ring
  const crownNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 0.24, 10), mats.brass);
  crownNeck.position.set(0, 1.32, 0.06);
  const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 8, 16), mats.brass);
  crownRing.position.set(0, 1.54, 0.06);

  group.add(outerWood, backing, bezelOuter, bezelInner, face, pin, hourHand, minuteHand, glassDome, crownNeck, crownRing);

  let pendulum: THREE.Group | undefined;
  if (withPendulum) {
    pendulum = new THREE.Group();
    pendulum.position.set(0, -1.16, 0.04);
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.048, 1.78, 0.035), mats.brass);
    rod.position.y = -0.89;
    const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.075, 24), mats.brass);
    bob.rotation.x = Math.PI / 2;
    bob.position.y = -1.74;
    const bobRim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.025, 8, 24), mats.iron);
    bobRim.position.y = -1.74;
    const nut = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 8), mats.brass);
    nut.rotation.x = Math.PI;
    nut.position.y = -2.06;
    pendulum.add(rod, bob, bobRim, nut);
    group.add(pendulum);
  }

  group.scale.setScalar(scale);
  return { group, hourHand, minuteHand, pendulum, faceMat };
}

export function createBossClockSetpiece(mats: MaterialLibrary): {
  group: THREE.Group;
  wallHourHand: THREE.Object3D;
  wallMinuteHand: THREE.Object3D;
  floorHourHand: THREE.Object3D;
  floorMinuteHand: THREE.Object3D;
  pendulum: THREE.Group;
  gearL: THREE.Group;
  gearR: THREE.Group;
} {
  const group = new THREE.Group();
  const tex = getRomanClockTexture();

  // Giant illuminated Roman-numeral floor clock dial painted directly on the arena floor
  const floorFaceMat = new THREE.MeshStandardMaterial({
    map: tex,
    color: 0xdcc495,
    emissive: 0x8a581c,
    emissiveIntensity: 0.36,
    roughness: 0.62,
    metalness: 0.16,
  });
  const floorDial = new THREE.Mesh(new THREE.CircleGeometry(13.5, 48), floorFaceMat);
  floorDial.rotation.x = -Math.PI / 2;
  floorDial.position.y = 0.03;
  floorDial.receiveShadow = true;
  const floorRim = new THREE.Mesh(new THREE.TorusGeometry(13.6, 0.28, 10, 48), mats.brass);
  floorRim.rotation.x = Math.PI / 2;
  floorRim.position.y = 0.05;
  group.add(floorDial, floorRim);

  // Sweeping iron hands beneath the player's boots
  const fHourGeo = new THREE.BoxGeometry(0.42, 0.06, 7.6);
  fHourGeo.translate(0, 0, -3.2);
  const floorHourHand = new THREE.Mesh(fHourGeo, mats.iron);
  floorHourHand.position.y = 0.06;
  const fMinGeo = new THREE.BoxGeometry(0.28, 0.06, 11.4);
  fMinGeo.translate(0, 0, -5.0);
  const floorMinuteHand = new THREE.Mesh(fMinGeo, mats.iron);
  floorMinuteHand.position.y = 0.075;
  group.add(floorHourHand, floorMinuteHand);

  // Towering Grand Belfry Clock Arch at the back of the arena (unobstructed front face)
  const wallClock = createWallClockMesh(mats, 3.85, false);
  wallClock.group.position.set(0, 5.55, -4.75);
  wallClock.faceMat.emissiveIntensity = 0.62;
  group.add(wallClock.group);

  // Massive swinging brass pendulum tucked cleanly behind the clock dial
  const pendulum = new THREE.Group();
  pendulum.position.set(0, 7.6, -5.35);
  const pRod = new THREE.Mesh(new THREE.BoxGeometry(0.24, 6.2, 0.14), mats.brass);
  pRod.position.y = -3.1;
  const pBob = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.24, 24), mats.brass);
  pBob.rotation.x = Math.PI / 2;
  pBob.position.y = -6.1;
  const pBobRing = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.09, 8, 24), mats.iron);
  pBobRing.position.y = -6.1;
  pendulum.add(pRod, pBob, pBobRing);
  group.add(pendulum);

  // Twin giant counter-rotating backdrop gears framing the arena
  const gearL = createGearWheelMesh(3.2, mats);
  gearL.scale.set(1, 1, 0.12);
  gearL.position.set(-7.6, 4.4, -5.4);
  const gearR = createGearWheelMesh(2.9, mats);
  gearR.scale.set(1, 1, 0.12);
  gearR.position.set(7.6, 4.8, -5.4);
  group.add(gearL, gearR);

  return {
    group,
    wallHourHand: wallClock.hourHand,
    wallMinuteHand: wallClock.minuteHand,
    floorHourHand,
    floorMinuteHand,
    pendulum,
    gearL,
    gearR,
  };
}
