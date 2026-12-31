import * as THREE from 'three';
import { MUTATIONS, RARITIES, SIZE_BY_ID } from './config/economy';
import { EggSizeId, GuardianArchetype, MutationId, PetArchetype, RarityId, ZoneConfig } from './types';
import { createEggPatternTexture } from './textures';

const _eggTexCache = new Map<string, THREE.CanvasTexture>();

function mat(color: string | number, roughness = 0.72, metalness = 0.05, emissive?: string | number, emissiveIntensity = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive: emissive ?? 0x000000,
    emissiveIntensity,
  });
}

function addEyes(parent: THREE.Group, y: number, z: number, spacing: number, size = 0.14): void {
  const whiteMat = mat('#ffffff', 0.25, 0.05);
  const pupilMat = mat('#111827', 0.15, 0.1);
  const shineMat = mat('#ffffff', 0.1, 0, '#ffffff', 0.5);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(size, size * 1.15, size * 0.45), whiteMat);
    eye.position.set(side * spacing, y, z);
    parent.add(eye);
    const pupil = new THREE.Mesh(new THREE.BoxGeometry(size * 0.55, size * 0.7, size * 0.25), pupilMat);
    pupil.position.set(side * spacing, y - size * 0.05, z + size * 0.18);
    parent.add(pupil);
    const shine = new THREE.Mesh(new THREE.BoxGeometry(size * 0.22, size * 0.22, size * 0.15), shineMat);
    shine.position.set(side * spacing + size * 0.14, y + size * 0.2, z + size * 0.26);
    parent.add(shine);
  }
}

export interface CharacterRig {
  group: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  head: THREE.Group;
  hatAnchor: THREE.Group;
  eggAnchor: THREE.Group;
  batMesh: THREE.Group;
  mountGroup: THREE.Group;
  torsoMesh: THREE.Mesh;
  legsMat: THREE.MeshStandardMaterial;
  trailMesh: THREE.Mesh;
}

export function buildCharacterRig(bodyColor = '#3b82f6', pantsColor = '#475569'): CharacterRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const skinMat = mat('#ffdbac', 0.78, 0.02);
  const torsoMat = mat(bodyColor, 0.62, 0.06);
  const legsMat = mat(pantsColor, 0.85, 0.04);
  const shoeMat = mat('#f8fafc', 0.5, 0.05);

  // Legs (pivoted at hip)
  const legGeo = new THREE.BoxGeometry(0.38, 0.68, 0.38);
  legGeo.translate(0, -0.34, 0);
  const leftLeg = new THREE.Mesh(legGeo, legsMat);
  leftLeg.position.set(-0.22, 0.72, 0);
  leftLeg.castShadow = true;
  const lShoe = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.52), shoeMat);
  lShoe.position.set(0, -0.62, 0.06);
  leftLeg.add(lShoe);
  body.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, legsMat);
  rightLeg.position.set(0.22, 0.72, 0);
  rightLeg.castShadow = true;
  const rShoe = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.52), shoeMat);
  rShoe.position.set(0, -0.62, 0.06);
  rightLeg.add(rShoe);
  body.add(rightLeg);

  // Torso
  const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.88, 0.52), torsoMat);
  torsoMesh.position.set(0, 1.16, 0);
  torsoMesh.castShadow = true;
  body.add(torsoMesh);

  // Backpack accent
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.24), mat('#facc15', 0.45, 0.15));
  pack.position.set(0, 1.18, -0.35);
  pack.castShadow = true;
  body.add(pack);

  // Arms (pivoted at shoulder)
  const armGeo = new THREE.BoxGeometry(0.3, 0.72, 0.3);
  armGeo.translate(0, -0.32, 0);
  const leftArm = new THREE.Mesh(armGeo, torsoMat);
  leftArm.position.set(-0.58, 1.52, 0);
  leftArm.castShadow = true;
  const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.28), skinMat);
  lHand.position.set(0, -0.64, 0);
  leftArm.add(lHand);
  body.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, torsoMat);
  rightArm.position.set(0.58, 1.52, 0);
  rightArm.castShadow = true;
  const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.28), skinMat);
  rHand.position.set(0, -0.64, 0);
  rightArm.add(rHand);
  body.add(rightArm);

  // Big chunky cute head
  const head = new THREE.Group();
  head.position.set(0, 1.62, 0);
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.88, 0.86), skinMat);
  headMesh.position.set(0, 0.44, 0);
  headMesh.castShadow = true;
  head.add(headMesh);
  addEyes(head, 0.46, 0.44, 0.22, 0.18);
  const smile = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.05), mat('#7c2d12', 0.6));
  smile.position.set(0, 0.25, 0.44);
  head.add(smile);
  const blushMat = mat('#fb7185', 0.8);
  for (const s of [-1, 1]) {
    const blush = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.04), blushMat);
    blush.position.set(s * 0.3, 0.3, 0.43);
    head.add(blush);
  }
  const hatAnchor = new THREE.Group();
  hatAnchor.position.set(0, 0.88, 0);
  head.add(hatAnchor);
  body.add(head);

  // Bat in right hand
  const batMesh = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.6, 8), mat('#78350f', 0.8));
  handle.position.y = 0.2;
  batMesh.add(handle);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.07, 0.78, 8), mat('#eab308', 0.35, 0.4));
  barrel.position.y = 0.82;
  batMesh.add(barrel);
  batMesh.rotation.x = Math.PI * 0.45;
  batMesh.position.set(0, -0.65, 0.2);
  batMesh.visible = false;
  rightArm.add(batMesh);

  // Overhead carried egg anchor
  const eggAnchor = new THREE.Group();
  eggAnchor.position.set(0, 2.75, 0.08);
  body.add(eggAnchor);

  // Simple mount scooter/hoverboard under feet
  const mountGroup = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 1.8), mat('#f97316', 0.35, 0.35));
  deck.position.y = 0.22;
  mountGroup.add(deck);
  const wheelMat = mat('#1e293b', 0.7, 0.2);
  for (const wz of [-0.62, 0.62]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.96, 10), wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, 0.2, wz);
    mountGroup.add(wheel);
  }
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.12), mat('#cbd5e1', 0.25, 0.85));
  stem.position.set(0, 0.78, 0.68);
  mountGroup.add(stem);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.1), mat('#1e293b', 0.5));
  bar.position.set(0, 1.32, 0.68);
  mountGroup.add(bar);
  mountGroup.visible = false;
  group.add(mountGroup);

  // Trail ribbon glow behind feet
  const trailMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.14, 2.2),
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#38bdf8',
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  trailMesh.position.set(0, 0.18, -1.25);
  trailMesh.visible = false;
  group.add(trailMesh);

  return {
    group,
    body,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head,
    hatAnchor,
    eggAnchor,
    batMesh,
    mountGroup,
    torsoMesh,
    legsMat,
    trailMesh,
  };
}

export function rebuildMountMesh(mountGroup: THREE.Group, mountId: string | null, colorHex = '#f97316'): void {
  while (mountGroup.children.length > 0) {
    mountGroup.remove(mountGroup.children[0]);
  }
  if (!mountId) return;
  const bodyMat = mat(colorHex, 0.35, 0.32);
  const darkMat = mat('#1e293b', 0.65, 0.25);
  const metalMat = mat('#e2e8f0', 0.22, 0.85);
  const glowMat = mat(colorHex, 0.2, 0.3, colorHex, 0.75);

  if (mountId === 'scooter') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 1.9), bodyMat);
    deck.position.y = 0.24;
    mountGroup.add(deck);
    for (const wz of [-0.66, 0.66]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.96, 10), darkMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(0, 0.22, wz);
      mountGroup.add(w);
    }
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.12), metalMat);
    stem.position.set(0, 0.78, 0.7);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.1, 0.1), darkMat);
    bar.position.set(0, 1.32, 0.7);
    mountGroup.add(stem, bar);
  } else if (mountId === 'bike') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 1.6), bodyMat);
    frame.position.set(0, 0.56, 0);
    mountGroup.add(frame);
    for (const wz of [-0.78, 0.78]) {
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.1, 8, 14), darkMat);
      tire.rotation.y = Math.PI / 2;
      tire.position.set(0, 0.34, wz);
      mountGroup.add(tire);
    }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.62), darkMat);
    seat.position.set(0, 0.86, -0.2);
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 0.14), metalMat);
    fork.position.set(0, 0.82, 0.68);
    fork.rotation.x = -0.22;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.1), metalMat);
    bar.position.set(0, 1.24, 0.56);
    mountGroup.add(seat, fork, bar);
  } else if (mountId === 'kart' || mountId === 'turbo_buggy') {
    const isBuggy = mountId === 'turbo_buggy';
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(isBuggy ? 1.8 : 1.5, 0.42, isBuggy ? 2.5 : 2.2), bodyMat);
    chassis.position.set(0, 0.44, 0);
    mountGroup.add(chassis);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, 0.7), isBuggy ? glowMat : metalMat);
    nose.position.set(0, 0.42, isBuggy ? 1.3 : 1.12);
    mountGroup.add(nose);
    for (const sx of [-0.88, 0.88]) {
      for (const sz of [-0.78, 0.78]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(isBuggy ? 0.34 : 0.28, isBuggy ? 0.34 : 0.28, 0.3, 10), darkMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(isBuggy ? sx * 1.1 : sx, isBuggy ? 0.34 : 0.28, sz);
        mountGroup.add(w);
      }
    }
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.38), isBuggy ? glowMat : darkMat);
    wing.position.set(0, isBuggy ? 1.18 : 0.96, isBuggy ? -1.12 : -0.95);
    mountGroup.add(wing);
  } else if (mountId === 'hoverboard') {
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.16, 2.25), bodyMat);
    board.position.y = 0.48;
    mountGroup.add(board);
    for (const hz of [-0.78, 0.78]) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.12, 12), glowMat);
      pad.position.set(0, 0.34, hz);
      mountGroup.add(pad);
    }
  } else if (mountId === 'pony' || mountId === 'fox_mount') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.68, 1.55), bodyMat);
    body.position.set(0, 0.72, 0);
    mountGroup.add(body);
    const legGeo = new THREE.BoxGeometry(0.24, 0.56, 0.24);
    for (const [lx, lz] of [[-0.28, 0.5], [0.28, 0.5], [-0.28, -0.5], [0.28, -0.5]]) {
      const leg = new THREE.Mesh(legGeo, mountId === 'pony' ? mat('#ffffff', 0.8) : darkMat);
      leg.position.set(lx, 0.28, lz);
      mountGroup.add(leg);
    }
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.54), bodyMat);
    neck.position.set(0, 1.18, 0.66);
    mountGroup.add(neck);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 4), mountId === 'pony' ? mat('#fef08a', 0.4) : mat('#ffffff', 0.8));
      ear.position.set(s * 0.2, 1.62, 0.62);
      mountGroup.add(ear);
    }
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.78), mountId === 'pony' ? mat('#ffffff', 0.8) : mat('#fef08a', 0.6));
    tail.position.set(0, 0.82, -1.04);
    mountGroup.add(tail);
  } else {
    // sky_glider (Sky Dragon mount)
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.62, 1.9), bodyMat);
    body.position.y = 0.74;
    mountGroup.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.72), glowMat);
    head.position.set(0, 1.1, 1.05);
    mountGroup.add(head);
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.92), glowMat);
      wing.position.set(s * 1.18, 0.95, -0.08);
      wing.rotation.z = s * 0.2;
      mountGroup.add(wing);
    }
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 1.15), bodyMat);
    tail.position.set(0, 0.7, -1.32);
    mountGroup.add(tail);
  }
}

export function applyCharacterHat(hatAnchor: THREE.Group, hatId: string): void {
  while (hatAnchor.children.length > 0) {
    hatAnchor.remove(hatAnchor.children[0]);
  }
  if (hatId === 'none') return;
  if (hatId === 'cap') {
    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.28, 0.9), mat('#ef4444', 0.6));
    dome.position.y = 0.1;
    hatAnchor.add(dome);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 0.42), mat('#b91c1c', 0.6));
    brim.position.set(0, -0.02, 0.52);
    hatAnchor.add(brim);
  } else if (hatId === 'crown') {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.22, 0.8), mat('#facc15', 0.25, 0.85));
    band.position.y = 0.1;
    hatAnchor.add(band);
    for (const x of [-0.3, 0, 0.3]) {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 4), mat('#eab308', 0.2, 0.9));
      tip.position.set(x, 0.32, 0.34);
      hatAnchor.add(tip);
    }
  } else if (hatId === 'wizard') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 8), mat('#6d28d9', 0.65));
    brim.position.y = 0.04;
    hatAnchor.add(brim);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.95, 8), mat('#7c3aed', 0.55));
    cone.position.y = 0.5;
    hatAnchor.add(cone);
  } else if (hatId === 'tophat') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.08, 10), mat('#1e293b', 0.55));
    hatAnchor.add(brim);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.65, 10), mat('#0f172a', 0.55));
    cyl.position.y = 0.34;
    hatAnchor.add(cyl);
  } else if (hatId === 'halo') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 8, 18), mat('#fef08a', 0.2, 0.6, '#facc15', 0.9));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.34;
    hatAnchor.add(ring);
  } else if (hatId === 'santa') {
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.16, 10), mat('#ffffff', 0.9));
    trim.position.y = 0.06;
    hatAnchor.add(trim);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.72, 10), mat('#dc2626', 0.7));
    cone.position.y = 0.44;
    hatAnchor.add(cone);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), mat('#ffffff', 0.9));
    ball.position.set(0, 0.82, 0);
    hatAnchor.add(ball);
  } else if (hatId === 'headphones') {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.07, 6, 14, Math.PI), mat('#06b6d4', 0.3, 0.4));
    arc.position.y = -0.1;
    hatAnchor.add(arc);
    for (const s of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.32), mat('#0891b2', 0.35, 0.45));
      cup.position.set(s * 0.52, -0.35, 0);
      hatAnchor.add(cup);
    }
  }
}

export function buildEggMesh(
  zone: ZoneConfig,
  rarity: RarityId,
  size: EggSizeId,
  mutation: MutationId
): THREE.Group {
  const group = new THREE.Group();
  const key = `${zone.id}_${zone.eggStyle}_${zone.eggColor}_${zone.eggAccent}`;
  let tex = _eggTexCache.get(key);
  if (!tex) {
    tex = createEggPatternTexture(zone.eggColor, zone.eggAccent, zone.eggStyle);
    _eggTexCache.set(key, tex);
  }

  const rarityColor = RARITIES[rarity].color;
  const sizeScale = SIZE_BY_ID[size]?.scale ?? 1;
  const mut = MUTATIONS[mutation];

  const eggMat = new THREE.MeshStandardMaterial({
    map: mutation === 'none' ? tex : null,
    color: mutation === 'none' ? '#ffffff' : mut.color,
    roughness: mutation === 'gold' || mutation === 'silver' ? 0.18 : 0.28,
    metalness: mutation === 'gold' || mutation === 'silver' ? 0.88 : mutation === 'rainbow' ? 0.5 : 0.06,
    emissive: mutation !== 'none' ? mut.color : rarityColor,
    emissiveIntensity: mutation !== 'none' ? 0.35 : rarity === 'common' ? 0.06 : 0.24,
  });

  // Smooth tapered egg silhouette built with LatheGeometry
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const angle = t * Math.PI;
    const taper = 1 - t * 0.24;
    const r = Math.max(0.01, Math.sin(angle) * 0.54 * taper);
    const y = (1 - Math.cos(angle)) * 0.68;
    pts.push(new THREE.Vector2(r, y));
  }
  const eggBody = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), eggMat);
  eggBody.castShadow = true;
  group.add(eggBody);

  // Rarity halo ring at base
  if (rarity !== 'common') {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.055, 6, 16),
      new THREE.MeshStandardMaterial({
        color: rarityColor,
        emissive: rarityColor,
        emissiveIntensity: 0.75,
        roughness: 0.3,
      })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.08;
    group.add(halo);
  }

  // Mutation sparkle crown
  if (mutation !== 'none') {
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshStandardMaterial({
        color: mut.color,
        emissive: mut.color,
        emissiveIntensity: 0.85,
        roughness: 0.15,
        metalness: 0.7,
      })
    );
    gem.position.y = 1.5;
    gem.userData.isSpinner = true;
    group.add(gem);
  }

  group.scale.setScalar(sizeScale);
  group.userData.isRainbow = mutation === 'rainbow';
  group.userData.eggMat = eggMat;
  return group;
}

export function buildPetModel(
  color: string,
  accentColor: string,
  archetype: PetArchetype,
  size: EggSizeId,
  mutation: MutationId
): THREE.Group {
  const group = new THREE.Group();
  const mut = MUTATIONS[mutation];
  const baseMat = new THREE.MeshStandardMaterial({
    color: mutation === 'none' ? color : mut.color,
    roughness: mutation === 'gold' || mutation === 'silver' ? 0.2 : 0.65,
    metalness: mutation === 'gold' || mutation === 'silver' ? 0.85 : 0.06,
    emissive: mutation !== 'none' ? mut.color : '#000000',
    emissiveIntensity: mutation !== 'none' ? 0.28 : 0,
  });
  const accMat = mat(accentColor, 0.55, 0.1);

  // Cute chunky low-poly legs
  const legGeo = new THREE.BoxGeometry(0.2, 0.26, 0.2);
  for (const [lx, lz] of [[-0.24, 0.2], [0.24, 0.2], [-0.24, -0.2], [0.24, -0.2]]) {
    const leg = new THREE.Mesh(legGeo, accMat);
    leg.position.set(lx, 0.13, lz);
    leg.castShadow = true;
    group.add(leg);
  }

  // Body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.78), baseMat);
  body.position.set(0, 0.52, 0);
  body.castShadow = true;
  group.add(body);

  // Big cute head
  const head = new THREE.Group();
  head.position.set(0, 0.96, 0.22);
  const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.74, 0.76), baseMat);
  headBox.castShadow = true;
  head.add(headBox);
  addEyes(head, 0.06, 0.39, 0.2, 0.16);

  // Silhouette ears/beak/wings/horns/fins by archetype (all 20 pet shapes distinct!)
  if (archetype === 'chick' || archetype === 'duck' || archetype === 'bird') {
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 4), mat('#f59e0b', 0.45));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.04, 0.5);
    head.add(beak);
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.52), accMat);
      wing.position.set(s * 0.48, 0.58, 0);
      group.add(wing);
    }
    if (archetype === 'bird') {
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 4), accMat);
      crest.position.set(0, 0.5, 0.08);
      head.add(crest);
    }
  } else if (archetype === 'bunny') {
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.14), baseMat);
      ear.position.set(s * 0.24, 0.62, -0.05);
      head.add(ear);
    }
  } else if (archetype === 'hamster' || archetype === 'bear') {
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 8), accMat);
      ear.rotation.x = Math.PI / 2;
      ear.position.set(s * 0.32, 0.4, 0.05);
      head.add(ear);
    }
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.18), mat('#fff7ed', 0.7));
    snout.position.set(0, -0.1, 0.42);
    head.add(snout);
  } else if (archetype === 'fox' || archetype === 'cat') {
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 4), accMat);
      ear.position.set(s * 0.28, 0.5, 0.02);
      head.add(ear);
    }
    if (archetype === 'fox') {
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.36), baseMat);
      snout.position.set(0, -0.08, 0.48);
      head.add(snout);
    }
  } else if (archetype === 'lion') {
    const mane = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.02, 0.54), accMat);
    mane.position.set(0, 0.02, -0.12);
    head.add(mane);
  } else if (archetype === 'dragon' || archetype === 'dino' || archetype === 'calf') {
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.36, 4), accMat);
      horn.position.set(s * 0.28, 0.48, 0);
      head.add(horn);
    }
    if (archetype === 'dragon') {
      for (const s of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 0.52), accMat);
        wing.position.set(s * 0.68, 0.72, -0.1);
        wing.rotation.z = s * 0.35;
        group.add(wing);
      }
    }
    if (archetype === 'dino') {
      for (let i = 0; i < 3; i++) {
        const spine = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 4), accMat);
        spine.position.set(0, 0.84, 0.1 - i * 0.26);
        group.add(spine);
      }
    }
  } else if (archetype === 'turtle' || archetype === 'hedgehog') {
    const shell = new THREE.Mesh(
      archetype === 'turtle' ? new THREE.SphereGeometry(0.56, 10, 8) : new THREE.BoxGeometry(0.88, 0.46, 0.88),
      accMat
    );
    shell.scale.set(1, 0.68, 1.05);
    shell.position.set(0, 0.7, -0.06);
    group.add(shell);
  } else if (archetype === 'frog') {
    for (const s of [-1, 1]) {
      const bump = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), baseMat);
      bump.position.set(s * 0.24, 0.4, 0.2);
      head.add(bump);
    }
  } else if (archetype === 'whale') {
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.32), accMat);
      fin.position.set(s * 0.58, 0.46, 0);
      group.add(fin);
    }
    const spout = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 6), mat('#e0f2fe', 0.3));
    spout.position.set(0, 0.54, -0.08);
    spout.rotation.x = Math.PI;
    head.add(spout);
  } else if (archetype === 'camel') {
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), accMat);
    hump.position.set(0, 0.88, -0.08);
    group.add(hump);
  } else if (archetype === 'serpent' || archetype === 'lizard' || archetype === 'otter') {
    const frill = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.28, 0.2), accMat);
    frill.position.set(0, 0.14, -0.2);
    head.add(frill);
    body.scale.set(0.84, 0.85, 1.28);
  } else {
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.16), accMat);
      ear.position.set(s * 0.32, 0.42, 0.04);
      head.add(ear);
    }
  }

  // Cute tail
  const tail = new THREE.Mesh(
    archetype === 'fox' || archetype === 'serpent' || archetype === 'lizard' || archetype === 'dragon'
      ? new THREE.BoxGeometry(0.28, 0.26, 0.62)
      : new THREE.BoxGeometry(0.22, 0.22, 0.34),
    accMat
  );
  tail.position.set(0, 0.56, archetype === 'fox' ? -0.64 : -0.52);
  group.add(tail);

  group.add(head);
  const scale = (SIZE_BY_ID[size]?.scale ?? 1) * 0.85;
  group.scale.setScalar(scale);
  group.userData.isRainbow = mutation === 'rainbow';
  group.userData.bodyMat = baseMat;
  return group;
}

export interface GuardianRig {
  group: THREE.Group;
  body: THREE.Group;
  alertMark: THREE.Group;
  eyeGlow: THREE.MeshStandardMaterial;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  freezeBlock: THREE.Mesh;
  head?: THREE.Group;
  leftWing?: THREE.Group;
  rightWing?: THREE.Group;
  tail?: THREE.Group;
  beakLower?: THREE.Mesh;
}

function buildAngryHenModel(zone: ZoneConfig): GuardianRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const featherMat = mat(zone.guardianColor || '#fff9eb', 0.72, 0.04);
  const creamMat = mat('#f2e6cf', 0.78, 0.02);
  const redMat = mat(zone.guardianAccent || '#e63946', 0.48, 0.08);
  const beakMat = mat('#f59e0b', 0.42, 0.12);
  const legMat = mat('#ea8c22', 0.55, 0.08);
  const eyeGlow = new THREE.MeshStandardMaterial({
    color: '#111827',
    emissive: '#ef4444',
    emissiveIntensity: 0,
    roughness: 0.2,
  });

  // Sturdy orange legs + 3-toed feet (pivoted at hip)
  const legGeo = new THREE.CylinderGeometry(0.11, 0.1, 0.85, 8);
  legGeo.translate(0, -0.42, 0);
  const makeLeg = (sx: number) => {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(sx * 0.4, 0.86, 0.05);
    leg.castShadow = true;
    for (const ang of [-0.42, 0, 0.42]) {
      const toe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.42), legMat);
      toe.position.set(Math.sin(ang) * 0.16, -0.82, 0.18 + Math.cos(ang) * 0.08);
      toe.rotation.y = ang;
      leg.add(toe);
    }
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  // Plump layered torso
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 12), featherMat);
  torso.scale.set(1.02, 0.88, 1.18);
  torso.position.set(0, 1.38, -0.05);
  torso.castShadow = true;
  body.add(torso);

  // Fluffy cream breast ruff
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 10), creamMat);
  chest.scale.set(0.95, 0.82, 0.65);
  chest.position.set(0, 1.32, 0.68);
  body.add(chest);

  // Articulated flapping wings
  const buildWing = (side: number) => {
    const wPivot = new THREE.Group();
    wPivot.position.set(side * 0.88, 1.56, 0);
    const wMain = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 1.08), featherMat);
    wMain.position.set(side * 0.1, -0.22, -0.08);
    wMain.rotation.z = side * -0.18;
    wMain.castShadow = true;
    wPivot.add(wMain);
    for (let i = 0; i < 3; i++) {
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.42), creamMat);
      tip.position.set(side * 0.14, -0.42 + i * 0.18, -0.62 - i * 0.08);
      wPivot.add(tip);
    }
    return wPivot;
  };
  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);
  body.add(leftWing, rightWing);

  // Feathered tail fan
  const tail = new THREE.Group();
  tail.position.set(0, 1.65, -0.98);
  const plumeAngles = [-0.38, -0.14, 0.14, 0.38];
  plumeAngles.forEach((a, idx) => {
    const plume = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.92 + (idx === 1 || idx === 2 ? 0.22 : 0), 0.32),
      idx % 2 === 0 ? featherMat : creamMat
    );
    plume.position.set(Math.sin(a) * 0.38, 0.35, -0.22);
    plume.rotation.z = -a;
    plume.rotation.x = -0.35;
    plume.castShadow = true;
    tail.add(plume);
  });
  body.add(tail);

  // Articulated proud head
  const head = new THREE.Group();
  head.position.set(0, 2.08, 0.62);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.52, 10), featherMat);
  neck.position.set(0, -0.05, -0.06);
  head.add(neck);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 10), featherMat);
  skull.scale.set(1.0, 0.96, 1.06);
  skull.position.set(0, 0.35, 0.05);
  skull.castShadow = true;
  head.add(skull);

  // 3-lobed bright red scalloped comb
  const combSpecs: Array<[number, number, number]> = [
    [0, 0.94, 0.24],
    [0.24, 0.88, 0.18],
    [-0.22, 0.84, 0.17],
  ];
  for (const [cz, cy, r] of combSpecs) {
    const lobe = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), redMat);
    lobe.scale.set(0.55, 1.15, 0.92);
    lobe.position.set(0, cy, cz);
    head.add(lobe);
  }

  // Hanging red wattle
  for (const s of [-1, 1]) {
    const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), redMat);
    wattle.scale.set(0.75, 1.3, 0.8);
    wattle.position.set(s * 0.11, 0.06, 0.52);
    head.add(wattle);
  }

  // Chunky upper & articulated lower beak
  const beakUpper = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.58, 4), beakMat);
  beakUpper.rotation.x = Math.PI / 2;
  beakUpper.rotation.y = Math.PI / 4;
  beakUpper.position.set(0, 0.29, 0.68);
  head.add(beakUpper);

  const beakLower = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 4), mat('#d97706', 0.48));
  beakLower.rotation.x = Math.PI / 2 + 0.16;
  beakLower.rotation.y = Math.PI / 4;
  beakLower.position.set(0, 0.17, 0.62);
  head.add(beakLower);

  // Expressive eyes + thick angry eyebrows
  const whiteMat = mat('#ffffff', 0.22, 0.05);
  for (const s of [-1, 1]) {
    const socket = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.12), whiteMat);
    socket.position.set(s * 0.34, 0.42, 0.47);
    head.add(socket);
    const iris = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.17, 0.14), eyeGlow);
    iris.position.set(s * 0.34, 0.41, 0.51);
    head.add(iris);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.16), mat('#111827', 0.45));
    brow.position.set(s * 0.34, 0.58, 0.53);
    brow.rotation.z = s * -0.34;
    head.add(brow);
  }

  body.add(head);

  // Alert exclamation mark above comb
  const alertMark = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.72, 0.22), mat('#ef4444', 0.3, 0, '#ef4444', 0.85));
  bar.position.y = 0.55;
  const dot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.22), mat('#ef4444', 0.3, 0, '#ef4444', 0.85));
  alertMark.add(bar, dot);
  alertMark.position.set(0, 3.38, 0.4);
  alertMark.visible = false;
  body.add(alertMark);

  // Ice block for Freeze Ray
  const freezeBlock = new THREE.Mesh(
    new THREE.BoxGeometry(2.7, 3.1, 2.7),
    new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.48,
      roughness: 0.1,
      metalness: 0.2,
    })
  );
  freezeBlock.position.y = 1.55;
  freezeBlock.visible = false;
  group.add(freezeBlock);

  group.scale.setScalar(1.22);
  return { group, body, alertMark, eyeGlow, leftLeg, rightLeg, freezeBlock, head, leftWing, rightWing, tail, beakLower };
}

export function buildGuardianModel(zone: ZoneConfig): GuardianRig {
  if (zone.guardianArchetype === 'hen') {
    return buildAngryHenModel(zone);
  }

  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const mainMat = mat(zone.guardianColor, 0.62, zone.guardianArchetype === 'drone' ? 0.82 : 0.08);
  const accMat = mat(zone.guardianAccent, 0.45, 0.18);
  const eyeGlow = new THREE.MeshStandardMaterial({
    color: '#111827',
    emissive: '#ef4444',
    emissiveIntensity: 0,
    roughness: 0.2,
  });

  const isTall = ['yeti', 'titan', 'trex', 'dragon'].includes(zone.guardianArchetype);
  const scale = isTall ? 1.48 : 1.18;

  // Legs
  const legGeo = new THREE.BoxGeometry(0.45, 0.85, 0.45);
  legGeo.translate(0, -0.42, 0);
  const leftLeg = new THREE.Mesh(legGeo, accMat);
  leftLeg.position.set(-0.42, 0.88, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(legGeo, accMat);
  rightLeg.position.set(0.42, 0.88, 0);
  rightLeg.castShadow = true;
  body.add(leftLeg, rightLeg);

  // Main chunky torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.35, 1.55), mainMat);
  torso.position.set(0, 1.45, 0);
  torso.castShadow = true;
  body.add(torso);

  // Angry eyebrows + glowing eyes
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.15), eyeGlow);
    eye.position.set(s * 0.36, 1.65, 0.78);
    body.add(eye);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.18), mat('#111827', 0.5));
    brow.position.set(s * 0.38, 1.85, 0.8);
    brow.rotation.z = s * -0.3;
    body.add(brow);
  }

  // Articulated head, wings & tail for ALL 12 remaining guardians
  const arch: GuardianArchetype = zone.guardianArchetype;
  const head = new THREE.Group();
  head.position.set(0, 1.9, 0.55);
  let leftWing: THREE.Group | undefined;
  let rightWing: THREE.Group | undefined;
  let tail: THREE.Group | undefined;
  let beakLower: THREE.Mesh | undefined;

  const makeWing = (side: number, w: number, h: number, d: number, colorMat: THREE.MeshStandardMaterial) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.88, 1.6, -0.05);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), colorMat);
    blade.position.set(side * (w * 0.5), 0, -0.1);
    blade.castShadow = true;
    pivot.add(blade);
    return pivot;
  };

  if (arch === 'swan' || arch === 'bird') {
    torso.scale.set(0.95, 0.88, 1.2);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, arch === 'swan' ? 1.15 : 0.6, 10), mainMat);
    neck.position.set(0, 0.3, 0.05);
    head.add(neck);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), mainMat);
    skull.position.set(0, arch === 'swan' ? 0.92 : 0.56, 0.15);
    head.add(skull);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.62, 4), mat(arch === 'swan' ? '#f97316' : '#facc15', 0.45));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, arch === 'swan' ? 0.88 : 0.5, 0.65);
    head.add(beak);
    beakLower = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 4), accMat);
    beakLower.rotation.x = Math.PI / 2 + 0.15;
    beakLower.position.set(0, arch === 'swan' ? 0.78 : 0.42, 0.58);
    head.add(beakLower);
    leftWing = makeWing(-1, arch === 'bird' ? 1.55 : 1.05, 0.22, 1.0, arch === 'bird' ? accMat : mainMat);
    rightWing = makeWing(1, arch === 'bird' ? 1.55 : 1.05, 0.22, 1.0, arch === 'bird' ? accMat : mainMat);
    body.add(leftWing, rightWing);
    tail = new THREE.Group();
    tail.position.set(0, 1.5, -0.95);
    const fan = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.85), accMat);
    fan.rotation.x = 0.25;
    tail.add(fan);
    body.add(tail);
  } else if (arch === 'scorpion' || arch === 'crab') {
    torso.scale.set(arch === 'crab' ? 1.32 : 0.95, 0.62, arch === 'crab' ? 0.92 : 1.25);
    torso.position.y = 1.15;
    for (const s of [-1, 1]) {
      const claw = new THREE.Group();
      claw.position.set(s * 1.05, 1.28, 0.55);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.95), accMat);
      arm.position.set(s * 0.22, 0, 0.35);
      const pincer = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.46, 0.55), accMat);
      pincer.position.set(s * 0.28, 0.08, 0.88);
      claw.add(arm, pincer);
      body.add(claw);
    }
    if (arch === 'scorpion') {
      tail = new THREE.Group();
      tail.position.set(0, 1.4, -0.9);
      const seg1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.15, 0.36), mainMat);
      seg1.position.set(0, 0.55, -0.2);
      seg1.rotation.x = 0.35;
      const seg2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.9, 0.32), mainMat);
      seg2.position.set(0, 1.25, 0.12);
      seg2.rotation.x = -0.6;
      const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 6), accMat);
      stinger.position.set(0, 1.52, 0.56);
      stinger.rotation.x = Math.PI * 0.72;
      tail.add(seg1, seg2, stinger);
      body.add(tail);
    }
  } else if (arch === 'dragon' || arch === 'trex' || arch === 'hound' || arch === 'tiger' || arch === 'fox') {
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.52, 0.92), mainMat);
    snout.position.set(0, 0.05, 0.6);
    head.add(snout);
    if (arch === 'tiger') {
      for (let i = -1; i <= 1; i++) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.14, 0.28), accMat);
        stripe.position.set(0, 1.45, i * 0.45);
        body.add(stripe);
      }
    }
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.22, arch === 'fox' ? 0.68 : 0.48, 4), accMat);
      ear.position.set(s * 0.48, 0.55, -0.1);
      head.add(ear);
    }
    if (arch === 'dragon') {
      leftWing = makeWing(-1, 1.75, 0.18, 1.05, accMat);
      rightWing = makeWing(1, 1.75, 0.18, 1.05, accMat);
      body.add(leftWing, rightWing);
    }
    if (arch === 'trex') {
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.78), accMat);
      jaw.position.set(0, -0.22, 0.56);
      jaw.rotation.x = Math.PI / 2 + 0.1;
      head.add(jaw);
      beakLower = jaw;
    }
    tail = new THREE.Group();
    tail.position.set(0, 1.28, -0.82);
    const tailMesh = new THREE.Mesh(
      new THREE.BoxGeometry(arch === 'fox' ? 0.65 : 0.42, arch === 'fox' ? 0.55 : 0.36, 1.4),
      accMat
    );
    tailMesh.position.z = -0.68;
    tail.add(tailMesh);
    body.add(tail);
  } else if (arch === 'yeti' || arch === 'titan') {
    torso.scale.set(1.22, 1.15, 1.05);
    leftWing = makeWing(-1, 0.62, 1.45, 0.62, mainMat);
    rightWing = makeWing(1, 0.62, 1.45, 0.62, mainMat);
    leftWing.position.set(-1.12, 1.55, 0.15);
    rightWing.position.set(1.12, 1.55, 0.15);
    body.add(leftWing, rightWing);
    const crown = new THREE.Mesh(
      arch === 'titan' ? new THREE.BoxGeometry(1.3, 0.38, 1.3) : new THREE.ConeGeometry(0.65, 0.6, 6),
      accMat
    );
    crown.position.set(0, 0.52, -0.1);
    head.add(crown);
  } else if (arch === 'drone') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.14, 8, 20), accMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.45;
    body.add(ring);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 6), accMat);
    antenna.position.set(0, 0.55, 0);
    head.add(antenna);
  }
  body.add(head);

  // Exclamation alert marker above guardian head
  const alertMark = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.72, 0.22), mat('#ef4444', 0.3, 0, '#ef4444', 0.85));
  bar.position.y = 0.55;
  const dot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.22), mat('#ef4444', 0.3, 0, '#ef4444', 0.85));
  alertMark.add(bar, dot);
  alertMark.position.set(0, 3.35, 0);
  alertMark.visible = false;
  body.add(alertMark);

  // Ice block for Freeze Ray
  const freezeBlock = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 2.9, 2.6),
    new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.48,
      roughness: 0.1,
      metalness: 0.2,
    })
  );
  freezeBlock.position.y = 1.45;
  freezeBlock.visible = false;
  group.add(freezeBlock);

  group.scale.setScalar(scale);
  return { group, body, alertMark, eyeGlow, leftLeg, rightLeg, freezeBlock, head, leftWing, rightWing, tail, beakLower };
}

export function buildTreeProp(foliageColor: string, trunkColor = '#7c4d25', style: 'pine' | 'block' | 'palm' | 'crystal' = 'block'): THREE.Group {
  const g = new THREE.Group();
  if (style === 'crystal') {
    const c1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), mat(foliageColor, 0.2, 0.35, foliageColor, 0.3));
    c1.scale.set(0.8, 2.4, 0.8);
    c1.position.y = 1.9;
    c1.castShadow = true;
    g.add(c1);
    const c2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), mat(foliageColor, 0.25, 0.3));
    c2.position.set(0.6, 0.8, 0.3);
    c2.rotation.z = -0.35;
    g.add(c2);
    return g;
  }
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.4, 0.68), mat(trunkColor, 0.9));
  trunk.position.y = 1.2;
  trunk.castShadow = true;
  g.add(trunk);

  if (style === 'pine') {
    const l1 = new THREE.Mesh(new THREE.ConeGeometry(2.0, 2.2, 6), mat(foliageColor, 0.8));
    l1.position.y = 2.8;
    l1.castShadow = true;
    const l2 = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.9, 6), mat(foliageColor, 0.8));
    l2.position.y = 4.1;
    g.add(l1, l2);
  } else {
    const crown1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 2.6), mat(foliageColor, 0.78));
    crown1.position.y = 3.1;
    crown1.castShadow = true;
    const crown2 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 1.7), mat(foliageColor, 0.72));
    crown2.position.y = 4.35;
    g.add(crown1, crown2);
  }
  return g;
}

export function buildMeadowTree(): THREE.Group {
  const g = new THREE.Group();
  // Sturdy brown trunk matching reference Biome 1
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 2.5, 8), mat('#7c4d25', 0.9));
  trunk.position.y = 1.25;
  trunk.castShadow = true;
  g.add(trunk);

  // Lush rounded green canopy
  const leafMain = mat('#4cc43b', 0.78);
  const leafLight = mat('#6ce052', 0.76);
  const c1 = new THREE.Mesh(new THREE.SphereGeometry(1.55, 12, 10), leafMain);
  c1.position.set(0, 3.25, 0);
  c1.castShadow = true;
  const c2 = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 8), leafLight);
  c2.position.set(-0.95, 2.95, 0.35);
  const c3 = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), leafLight);
  c3.position.set(0.9, 3.0, -0.25);
  g.add(c1, c2, c3);

  // Cheerful golden-yellow fruit/blossom dots around the canopy (matches Biome 1 art!)
  const dotMat = mat('#ffca28', 0.4, 0.08, '#f59e0b', 0.12);
  const dotCoords: Array<[number, number, number]> = [
    [-0.7, 3.55, 1.22],
    [0.62, 3.7, 1.15],
    [0.12, 2.95, 1.45],
    [-1.25, 3.15, 0.95],
    [1.18, 3.25, 0.65],
    [0.3, 4.15, 0.6],
  ];
  for (const [dx, dy, dz] of dotCoords) {
    const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), dotMat);
    fruit.position.set(dx, dy, dz);
    g.add(fruit);
  }
  return g;
}

export function buildMeadowFlowerClump(): THREE.Group {
  const g = new THREE.Group();
  const bladeMat = mat('#3ea832', 0.85);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.55, 4), bladeMat);
    blade.position.set((i - 1.5) * 0.22, 0.26, ((i % 2) - 0.5) * 0.2);
    blade.rotation.z = (i - 1.5) * 0.14;
    g.add(blade);
  }
  const petalMat = mat('#fffef5', 0.6);
  const centerMat = mat('#ffca28', 0.45);
  for (const [fx, fz] of [[-0.25, 0.18], [0.28, -0.15]]) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.48, 5), bladeMat);
    stem.position.set(fx, 0.24, fz);
    const petal = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 7), petalMat);
    petal.position.set(fx, 0.5, fz);
    const mid = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), centerMat);
    mid.position.set(fx, 0.54, fz);
    g.add(stem, petal, mid);
  }
  return g;
}

export function buildBiomeProp(zoneId: number): THREE.Group {
  const g = new THREE.Group();
  if (zoneId === 2) {
    // Mirror Lake: cattails & lily pad cluster
    const stalkMat = mat('#3d9950', 0.85);
    const tipMat = mat('#7c4d25', 0.8);
    for (const [cx, h] of [[-0.4, 2.6], [0, 3.2], [0.45, 2.4]]) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, h, 6), stalkMat);
      stalk.position.set(cx, h / 2, 0);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.65, 6), tipMat);
      tip.position.set(cx, h - 0.15, 0);
      g.add(stalk, tip);
    }
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.08, 12), mat('#22c55e', 0.7));
    pad.position.set(0.3, 0.08, 0.8);
    const lotus = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), mat('#f472b6', 0.5));
    lotus.position.set(0.3, 0.24, 0.8);
    g.add(pad, lotus);
  } else if (zoneId === 3) {
    // Dune Desert: saguaro cactus
    const cMat = mat('#2ea853', 0.82);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 3.6, 8), cMat);
    trunk.position.y = 1.8;
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 1.4, 8), cMat);
    armL.position.set(-0.78, 2.1, 0);
    const armLConn = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.4, 0.4), cMat);
    armLConn.position.set(-0.46, 1.6, 0);
    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 1.2, 8), cMat);
    armR.position.set(0.76, 2.4, 0);
    const armRConn = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.4), cMat);
    armRConn.position.set(0.44, 1.95, 0);
    g.add(trunk, armL, armLConn, armR, armRConn);
  } else if (zoneId === 4) {
    // Vine Jungle: palm tree with hanging vines
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 4.2, 7), mat('#784c2a', 0.9));
    trunk.position.y = 2.1;
    g.add(trunk);
    const leafMat = mat('#3fa34d', 0.78);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      const frond = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.68), leafMat);
      frond.position.set(Math.cos(a) * 1.15, 4.15, Math.sin(a) * 1.15);
      frond.rotation.y = -a;
      frond.rotation.z = -0.25;
      g.add(frond);
    }
    const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.1, 5), mat('#65a30d', 0.9));
    vine.position.set(1.1, 2.9, 0.4);
    g.add(vine);
  } else if (zoneId === 5) {
    // Frost Field: snow-capped blue pine tree
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 1.6, 6), mat('#5c4033', 0.9));
    trunk.position.y = 0.8;
    const l1 = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.3, 7), mat('#6488a8', 0.8));
    l1.position.y = 2.3;
    const l2 = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.9, 7), mat('#e0f2fe', 0.7));
    l2.position.y = 3.7;
    g.add(trunk, l1, l2);
  } else if (zoneId === 6) {
    // Ember Volcano: lava cone
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.4, 4.2, 8), mat('#4b312d', 0.92));
    cone.position.y = 2.1;
    const lava = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.0, 8), mat('#ff6a00', 0.25, 0, '#ff4500', 0.85));
    lava.position.y = 4.0;
    lava.rotation.x = Math.PI;
    g.add(cone, lava);
  } else if (zoneId === 7) {
    // Deep Ocean: coral stalks
    const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.42, 3.0, 7), mat('#f472b6', 0.55));
    c1.position.set(-0.4, 1.5, 0);
    const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 2.2, 7), mat('#2dd4bf', 0.55));
    c2.position.set(0.5, 1.1, 0.3);
    c2.rotation.z = -0.25;
    g.add(c1, c2);
  } else if (zoneId === 8) {
    // Dino Valley: giant fern & pale boulder
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 0), mat('#d6ccb8', 0.92));
    rock.position.set(0.6, 0.85, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const fern = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.4, 4), mat('#6ea845', 0.8));
      fern.position.set(-0.5 + Math.cos(a) * 0.4, 1.1, Math.sin(a) * 0.4);
      fern.rotation.z = 0.45 * (i % 2 === 0 ? 1 : -1);
      g.add(fern);
    }
    g.add(rock);
  } else if (zoneId === 9) {
    // Storm Peaks: slate mountain peak + glowing bolt crystal
    const peak = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5.2, 6), mat('#4b5c7a', 0.88));
    peak.position.y = 2.6;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.0, 1.9, 6), mat('#e2e8f0', 0.8));
    cap.position.y = 4.4;
    const bolt = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), mat('#fde047', 0.2, 0.3, '#facc15', 0.85));
    bolt.position.set(0, 5.6, 0);
    g.add(peak, cap, bolt);
  } else if (zoneId === 10) {
    // Starfield: ringed floating planet
    const planet = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 10), mat('#f97316', 0.55, 0.1, '#ea580c', 0.25));
    planet.position.y = 3.2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.16, 6, 18), mat('#fde047', 0.35, 0.2, '#facc15', 0.35));
    ring.position.y = 3.2;
    ring.rotation.x = Math.PI * 0.38;
    g.add(planet, ring);
  } else if (zoneId === 11) {
    // Blossom Garden: pink sakura tree
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.44, 2.5, 8), mat('#784c35', 0.9));
    trunk.position.y = 1.25;
    const c1 = new THREE.Mesh(new THREE.SphereGeometry(1.55, 10, 8), mat('#ff8ec0', 0.72));
    c1.position.set(0, 3.2, 0);
    const c2 = new THREE.Mesh(new THREE.SphereGeometry(1.05, 8, 8), mat('#ffc2dd', 0.7));
    c2.position.set(-0.95, 2.9, 0.3);
    g.add(trunk, c1, c2);
  } else if (zoneId === 12) {
    // Sky Temple: white pillar with golden cap
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 4.4, 8), mat('#f8f4e8', 0.6));
    col.position.y = 2.2;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 1.6), mat('#eab308', 0.28, 0.78));
    cap.position.y = 4.5;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.1, 6, 16), mat('#fde047', 0.25, 0.6, '#facc15', 0.6));
    halo.position.set(0, 5.5, 0);
    g.add(col, cap, halo);
  } else {
    // Magic Forest: glowing giant spotted mushroom
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.55, 2.6, 8), mat('#e2d4f5', 0.8));
    stem.position.y = 1.3;
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(1.7, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      mat('#9333ea', 0.4, 0.1, '#a855f7', 0.45)
    );
    cap.position.y = 2.4;
    const spotMat = mat('#2dd4bf', 0.2, 0, '#5eead4', 0.9);
    for (const [sx, sy, sz] of [[-0.8, 3.2, 0.9], [0.7, 3.4, 0.7], [0, 3.8, -0.5]]) {
      const spot = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), spotMat);
      spot.position.set(sx, sy, sz);
      g.add(spot);
    }
    g.add(stem, cap);
  }
  return g;
}

export function buildNestMesh(color = '#9e622d'): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.72, 0.44, 14), mat(color, 0.9));
  base.position.y = 0.22;
  base.receiveShadow = true;
  g.add(base);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.28, 8, 16), mat('#7a451d', 0.92));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.44;
  g.add(rim);
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.06, 0.18, 12), mat('#f7d560', 0.92));
  straw.position.y = 0.42;
  g.add(straw);
  return g;
}
