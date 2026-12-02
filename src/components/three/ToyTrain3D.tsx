import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface ToyTrain3DProps {
  className?: string;
  compact?: boolean;
}

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return true;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
})();

export const ToyTrain3D: React.FC<ToyTrain3DProps> = ({ className = '', compact = false }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || (compact ? 320 : 520);
    const height = container.clientHeight || (compact ? 220 : 340);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(4.8, 2.7, 6.2);
    camera.lookAt(0, 0.7, 0);

    // Warm/Cool Lighting Rig
    const hemi = new THREE.HemisphereLight(0xcbe8ff, 0x102e2a, 0.85);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xffe0a3, 2.2);
    keyLight.position.set(5, 8, 5);
    keyLight.castShadow = !isSoftwareGl;
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x8b5cf6, 0.7);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);

    // Mountain ridge & railway track bed
    const trackGroup = new THREE.Group();
    const ridgeGeo = new THREE.CylinderGeometry(3.8, 4.4, 0.45, 36);
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: 0x102e2a,
      roughness: 0.85,
      metalness: 0.05,
    });
    const ridge = new THREE.Mesh(ridgeGeo, ridgeMat);
    ridge.position.y = -0.25;
    ridge.receiveShadow = !isSoftwareGl;
    trackGroup.add(ridge);

    // Circular spiral track rails (Batasia Loop inspired!)
    const railRadius = 2.45;
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.25,
      metalness: 0.9,
    });
    const outerRail = new THREE.Mesh(new THREE.TorusGeometry(railRadius + 0.16, 0.03, 8, 64), railMat);
    outerRail.rotation.x = Math.PI / 2;
    outerRail.position.y = 0.02;
    trackGroup.add(outerRail);

    const innerRail = new THREE.Mesh(new THREE.TorusGeometry(railRadius - 0.16, 0.03, 8, 64), railMat);
    innerRail.rotation.x = Math.PI / 2;
    innerRail.position.y = 0.02;
    trackGroup.add(innerRail);

    // Railway ties via InstancedMesh
    const sleeperGeo = new THREE.BoxGeometry(0.48, 0.04, 0.1);
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.9 });
    const sleeperCount = 36;
    const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < sleeperCount; i += 1) {
      const angle = (i / sleeperCount) * Math.PI * 2;
      dummy.position.set(Math.cos(angle) * railRadius, 0.0, Math.sin(angle) * railRadius);
      dummy.rotation.set(0, -angle, 0);
      dummy.updateMatrix();
      sleepers.setMatrixAt(i, dummy.matrix);
    }
    sleepers.computeBoundingSphere();
    trackGroup.add(sleepers);

    // Central Gorkha War Memorial obelisk accent
    const obeliskMat = new THREE.MeshStandardMaterial({ color: 0xf5f1e8, roughness: 0.6 });
    const obeliskBase = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.25, 16), obeliskMat);
    obeliskBase.position.y = 0.12;
    trackGroup.add(obeliskBase);
    const obeliskSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 1.35, 4), obeliskMat);
    obeliskSpire.position.y = 0.9;
    trackGroup.add(obeliskSpire);

    scene.add(trackGroup);

    // Composite 10-part DHR Blue B-Class Toy Train Group
    const trainPivot = new THREE.Group();
    const locoGroup = new THREE.Group();

    const dhrBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.38, metalness: 0.25 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xffb800, roughness: 0.2, metalness: 0.92 });
    const darkIron = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55, metalness: 0.7 });
    const creamCoach = new THREE.MeshStandardMaterial({ color: 0xf5f1e8, roughness: 0.65, metalness: 0.05 });

    // 1. Chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 1.15), darkIron);
    chassis.position.y = 0.18;
    locoGroup.add(chassis);
    // 2. Boiler cylinder
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.72, 18), dhrBlue);
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(0, 0.42, 0.12);
    locoGroup.add(boiler);
    // 3. Cab
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.42), dhrBlue);
    cab.position.set(0, 0.46, -0.34);
    locoGroup.add(cab);
    // 4. Brass Cab Roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.48), brassMat);
    roof.position.set(0, 0.7, -0.34);
    locoGroup.add(roof);
    // 5. Smokestack
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.26, 12), darkIron);
    chimney.position.set(0, 0.66, 0.36);
    locoGroup.add(chimney);
    // 6. Brass Dome
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), brassMat);
    dome.position.set(0, 0.6, 0.08);
    locoGroup.add(dome);
    // 7. Glowing Headlight
    const headlight = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.06, 12),
      new THREE.MeshStandardMaterial({ color: 0xffb800, emissive: 0xffb800, emissiveIntensity: 1.6 })
    );
    headlight.rotation.x = Math.PI / 2;
    headlight.position.set(0, 0.43, 0.51);
    locoGroup.add(headlight);
    // 8. 4 Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.05, 14);
    const wheels: THREE.Mesh[] = [];
    [
      [-0.22, 0.11, 0.32],
      [0.22, 0.11, 0.32],
      [-0.22, 0.11, -0.25],
      [0.22, 0.11, -0.25],
    ].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(wheelGeo, brassMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, wy, wz);
      locoGroup.add(w);
      wheels.push(w);
    });

    locoGroup.position.set(railRadius, 0, 0);
    trainPivot.add(locoGroup);

    // Heritage passenger coach trailing behind
    const coachGroup = new THREE.Group();
    const coachBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.92), dhrBlue);
    coachBody.position.y = 0.38;
    coachGroup.add(coachBody);
    const coachStripe = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.14, 0.93), creamCoach);
    coachStripe.position.y = 0.44;
    coachGroup.add(coachStripe);
    const coachRoof = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.96), creamCoach);
    coachRoof.position.y = 0.6;
    coachGroup.add(coachRoof);
    coachGroup.position.set(
      Math.cos(-0.5) * railRadius,
      0,
      Math.sin(-0.5) * railRadius
    );
    coachGroup.rotation.y = 0.5;
    trainPivot.add(coachGroup);

    scene.add(trainPivot);

    // Steam puffs pool
    const steamPuffs: THREE.Mesh[] = [];
    const steamGeo = new THREE.SphereGeometry(0.08, 8, 8);
    const steamMat = new THREE.MeshStandardMaterial({
      color: 0xf5f1e8,
      transparent: true,
      opacity: 0.55,
      roughness: 1,
    });
    for (let i = 0; i < 6; i += 1) {
      const puff = new THREE.Mesh(steamGeo, steamMat);
      puff.position.set(railRadius, 0.8 + i * 0.18, -i * 0.16);
      puff.scale.setScalar(0.8 + i * 0.25);
      trainPivot.add(puff);
      steamPuffs.push(puff);
    }

    let frameId = 0;
    let disposed = false;
    const startTimeMs = performance.now();
    let prevTimeMs = startTimeMs;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const nowMs = performance.now();
      const dt = Math.min((nowMs - prevTimeMs) / 1000, 0.05);
      const elapsed = (nowMs - startTimeMs) / 1000;
      prevTimeMs = nowMs;

      trainPivot.rotation.y -= dt * 0.55;
      wheels.forEach((w) => {
        w.rotation.x += dt * 6;
      });
      steamPuffs.forEach((puff, idx) => {
        const phase = (elapsed * 1.4 + idx * 0.35) % 1.8;
        puff.position.y = 0.78 + phase * 0.7;
        puff.position.z = 0.35 - phase * 0.55;
        puff.scale.setScalar(0.6 + phase * 0.85);
      });

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || width;
      const h = container.clientHeight || height;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, [compact]);

  return (
    <div
      ref={mountRef}
      data-testid="toy-train-3d"
      className={`w-full h-full min-h-[200px] ${className}`}
      aria-label="Interactive 3D Darjeeling Himalayan Railway Toy Train"
    />
  );
};
