import * as THREE from 'three';
import { BUILDINGS } from '../game/buildings';
import { BuildingId, ResourceId } from '../game/types';
import { RESOURCE_META } from '../game/worldGen';

export function buildStructure3D(type: BuildingId, holographic = false): THREE.Group {
  const g = new THREE.Group();
  const def = BUILDINGS[type];

  const makeMat = (color: string, emissive = '#000000', emissiveIntensity = 0) =>
    new THREE.MeshStandardMaterial({
      color: holographic ? def.lightColor : color,
      emissive: holographic ? def.lightColor : emissive,
      emissiveIntensity: holographic ? 0.65 : emissiveIntensity,
      transparent: holographic,
      opacity: holographic ? 0.45 : 1,
      roughness: 0.65,
      metalness: 0.15,
    });

  switch (type) {
    case 'campfire': {
      // Stone ring + crossed logs + flickering multi-tongue 3D fire
      const stoneMat = makeMat('#5b5663');
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), stoneMat);
        rock.position.set(Math.cos(a) * 0.72, 0.14, Math.sin(a) * 0.72);
        g.add(rock);
      }
      const logMat = makeMat('#4e3222');
      for (let i = 0; i < 3; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.15, 6), logMat);
        log.rotation.z = Math.PI * 0.46;
        log.rotation.y = (i / 3) * Math.PI;
        log.position.y = 0.22;
        g.add(log);
      }
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.38, 1.1, 8),
        new THREE.MeshBasicMaterial({ color: '#ff9640', transparent: true, opacity: 0.9 })
      );
      flame.position.y = 0.65;
      flame.name = 'flame';
      g.add(flame);
      break;
    }
    case 'gazebo': {
      // Walkable 4.8m real-scale Starlight Pavilion with warm lanterns
      const woodMat = makeMat('#593b32');
      const roofMat = makeMat('#9c3b64', '#f59e0b', 0.28);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.9, 0.28, 8), makeMat('#444054'));
      base.position.y = 0.14;
      g.add(base);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.2, 8), woodMat);
        pillar.position.set(Math.cos(a) * 2.1, 1.7, Math.sin(a) * 2.1);
        g.add(pillar);
        const lantern = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 10, 8),
          new THREE.MeshBasicMaterial({ color: '#fde68a' })
        );
        lantern.position.set(Math.cos(a) * 1.9, 2.8, Math.sin(a) * 1.9);
        g.add(lantern);
      }
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.3, 1.5, 8), roofMat);
      roof.position.y = 4.05;
      g.add(roof);
      break;
    }
    case 'sakura_tree': {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 4.2, 8), makeMat('#4c2d35'));
      trunk.position.y = 2.1;
      g.add(trunk);
      const canopyMat = makeMat('#f9a8d4', '#ec4899', 0.32);
      for (const [ox, oy, oz, r] of [
        [0, 4.8, 0, 2.4],
        [1.5, 4.1, 0.8, 1.55],
        [-1.4, 4.2, -0.7, 1.6],
      ]) {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), canopyMat);
        puff.position.set(ox, oy, oz);
        g.add(puff);
      }
      break;
    }
    case 'hot_spring': {
      // Sculpted 5.4m Stone Hot Spring Basin with steaming glowing water!
      const rim = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.42, 10, 24), makeMat('#574a66'));
      rim.rotation.x = Math.PI * 0.5;
      rim.position.y = 0.28;
      g.add(rim);
      const water = new THREE.Mesh(
        new THREE.CircleGeometry(2.35, 24),
        new THREE.MeshBasicMaterial({ color: '#7ee6f8', transparent: true, opacity: 0.85 })
      );
      water.rotation.x = -Math.PI * 0.5;
      water.position.y = 0.35;
      g.add(water);
      break;
    }
    case 'beacon': {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.58, 4.6, 8), makeMat('#3b4a66'));
      tower.position.y = 2.3;
      g.add(tower);
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.55),
        new THREE.MeshBasicMaterial({ color: '#7dd3fc' })
      );
      crystal.position.y = 5.1;
      crystal.name = 'spin';
      g.add(crystal);
      break;
    }
    case 'turret': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.95, 1.4, 8), makeMat('#2e2559'));
      base.position.y = 0.7;
      g.add(base);
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.55),
        new THREE.MeshStandardMaterial({ color: '#d8b4fe', emissive: '#9333ea', emissiveIntensity: 0.95 })
      );
      orb.position.y = 2.4;
      orb.name = 'spin';
      g.add(orb);
      break;
    }
    case 'warp_obelisk': {
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.65, 4.5, 6), makeMat('#263554', '#0ea5e9', 0.35));
      stone.position.y = 2.25;
      g.add(stone);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.5, 0.08, 8, 28),
        new THREE.MeshBasicMaterial({ color: '#38bdf8' })
      );
      ring.position.y = 2.8;
      ring.name = 'spin';
      g.add(ring);
      break;
    }
    case 'crystal_wall': {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.8, 0.65), makeMat('#67e8f9', '#0284c7', 0.45));
      wall.position.y = 1.4;
      g.add(wall);
      break;
    }
    case 'vow_altar': {
      // Grand 6m Starlight Vow Sanctuary Platform!
      const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.4, 24), makeMat('#3b2754', '#ec4899', 0.25));
      dais.position.y = 0.2;
      g.add(dais);
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(2.4, 0.14, 10, 32, Math.PI),
        new THREE.MeshStandardMaterial({ color: '#fde68a', emissive: '#f472b6', emissiveIntensity: 0.7 })
      );
      arch.position.y = 0.4;
      g.add(arch);
      const heartGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.52),
        new THREE.MeshBasicMaterial({ color: '#ff9ad5' })
      );
      heartGem.position.y = 2.2;
      heartGem.name = 'spin';
      g.add(heartGem);
      break;
    }
  }

  if (!holographic && type !== 'crystal_wall') {
    const ptLight = new THREE.PointLight(def.lightColor, type === 'vow_altar' || type === 'beacon' ? 3.2 : 2.2, 22, 1.7);
    ptLight.position.set(0, type === 'campfire' ? 1.4 : 3.2, 0);
    ptLight.name = 'light';
    g.add(ptLight);
  }
  return g;
}

export function buildAncientPillar3D(lit: boolean): THREE.Group {
  const g = new THREE.Group();
  const col = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.55, 3.6, 6),
    new THREE.MeshStandardMaterial({ color: '#3b4257', roughness: 0.85 })
  );
  col.position.y = 1.8;
  g.add(col);

  const brazier = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 12, 10),
    new THREE.MeshBasicMaterial({ color: lit ? '#fde68a' : '#475569' })
  );
  brazier.position.y = 4.0;
  brazier.name = 'brazier';
  g.add(brazier);

  const light = new THREE.PointLight('#fde68a', lit ? 3.8 : 0, 26, 1.6);
  light.position.set(0, 4.2, 0);
  light.name = 'light';
  g.add(light);
  return g;
}

export function buildNightTrace3D(): THREE.Group {
  const g = new THREE.Group();
  const feather = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 1.15, 6),
    new THREE.MeshStandardMaterial({ color: '#140c29', emissive: '#a855f7', emissiveIntensity: 0.9 })
  );
  feather.position.y = 1.3;
  feather.rotation.z = 0.35;
  g.add(feather);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.65, 0.04, 8, 20),
    new THREE.MeshBasicMaterial({ color: '#c084fc' })
  );
  ring.position.y = 1.3;
  g.add(ring);
  return g;
}

export function buildResourceNode3D(resource: ResourceId): THREE.Group {
  const meta = RESOURCE_META[resource];
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: meta.color,
    emissive: meta.glow,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), mat);
  gem.position.y = 0.9;
  g.add(gem);
  return g;
}
