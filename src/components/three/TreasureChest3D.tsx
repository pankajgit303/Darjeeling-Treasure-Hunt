import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface TreasureChest3DProps {
  opened: boolean;
  className?: string;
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

export const TreasureChest3D: React.FC<TreasureChest3DProps> = ({ opened, className = '' }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const openedRef = useRef(opened);

  useEffect(() => {
    openedRef.current = opened;
  }, [opened]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 380;
    const height = container.clientHeight || 260;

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
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 1.9, 4.2);
    camera.lookAt(0, 0.55, 0);

    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x102e2a, 0.9);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xffe4a0, 2.5);
    keyLight.position.set(3, 5, 4);
    scene.add(keyLight);

    const chestGroup = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.72, metalness: 0.08 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffb800, roughness: 0.18, metalness: 0.95 });
    const emeraldMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.8,
      roughness: 0.15,
      metalness: 0.3,
    });

    // 1. Stone pedestal
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.5, 0.22, 24),
      new THREE.MeshStandardMaterial({ color: 0x102e2a, roughness: 0.85 })
    );
    pedestal.position.y = -0.11;
    chestGroup.add(pedestal);

    // 2. Lower chest box
    const baseBox = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.78, 1.05), woodMat);
    baseBox.position.y = 0.39;
    chestGroup.add(baseBox);

    // 3. Brass bands on base
    [-0.62, 0, 0.62].forEach((xPos) => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.82, 1.1), goldMat);
      band.position.set(xPos, 0.4, 0);
      chestGroup.add(band);
    });

    // 4. Front Lock Plate + Emerald Gem
    const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.08), goldMat);
    lockPlate.position.set(0, 0.62, 0.54);
    chestGroup.add(lockPlate);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), emeraldMat);
    gem.position.set(0, 0.62, 0.59);
    chestGroup.add(gem);

    // 5. Gold Coins + Radiant Core inside chest
    const treasureGlow = new THREE.PointLight(0xffb800, 0, 4);
    treasureGlow.position.set(0, 0.9, 0);
    chestGroup.add(treasureGlow);

    const coinMound = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      goldMat
    );
    coinMound.scale.set(1.15, 0.45, 0.68);
    coinMound.position.set(0, 0.68, 0);
    chestGroup.add(coinMound);

    // 6. Hinged Lid Group pivoted at back edge (z = -0.525, y = 0.78)
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.78, -0.525);

    const lidBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.525, 0.525, 1.7, 18, 1, false, 0, Math.PI),
      woodMat
    );
    lidBody.rotation.z = Math.PI / 2;
    lidBody.rotation.x = Math.PI / 2;
    lidBody.position.set(0, 0, 0.525);
    lidPivot.add(lidBody);

    [-0.62, 0, 0.62].forEach((xPos) => {
      const lidBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.545, 0.545, 0.11, 18, 1, false, 0, Math.PI),
        goldMat
      );
      lidBand.rotation.z = Math.PI / 2;
      lidBand.rotation.x = Math.PI / 2;
      lidBand.position.set(xPos, 0, 0.525);
      lidPivot.add(lidBand);
    });

    chestGroup.add(lidPivot);
    scene.add(chestGroup);

    // Golden particles floating upward when opened
    const particleCount = 24;
    const particleGeo = new THREE.OctahedronGeometry(0.045, 0);
    const particles = new THREE.InstancedMesh(particleGeo, goldMat, particleCount);
    particles.frustumCulled = false;
    scene.add(particles);
    const dummy = new THREE.Object3D();

    let frameId = 0;
    let disposed = false;
    const startTimeMs = performance.now();
    let prevTimeMs = startTimeMs;
    let lidAngle = 0;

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

      const targetAngle = openedRef.current ? -Math.PI * 0.48 : 0;
      lidAngle = THREE.MathUtils.damp(lidAngle, targetAngle, 5, dt);
      lidPivot.rotation.x = lidAngle;

      treasureGlow.intensity = THREE.MathUtils.damp(
        treasureGlow.intensity,
        openedRef.current ? 4.5 : 0.2,
        5,
        dt
      );
      chestGroup.rotation.y = Math.sin(elapsed * 0.65) * 0.22;

      for (let i = 0; i < particleCount; i += 1) {
        const angle = (i / particleCount) * Math.PI * 2 + elapsed * 1.4;
        const radius = openedRef.current ? 0.45 + (i % 4) * 0.22 : 0.01;
        const yOffset = openedRef.current ? 0.8 + ((elapsed * 0.9 + i * 0.25) % 1.7) : -5;
        dummy.position.set(Math.cos(angle) * radius, yOffset, Math.sin(angle) * radius);
        dummy.rotation.set(elapsed * 2, angle, 0);
        const s = openedRef.current ? 0.7 + Math.sin(elapsed * 4 + i) * 0.3 : 0.01;
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        particles.setMatrixAt(i, dummy.matrix);
      }
      particles.instanceMatrix.needsUpdate = true;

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
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="treasure-chest-3d"
      className={`w-full h-[190px] sm:h-[240px] ${className}`}
      aria-label="3D Himalayan Treasure Chest"
    />
  );
};
