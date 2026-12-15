import React, { Suspense, useEffect, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

function InteriorModel({ url, onReady }) {
  const gltf = useGLTF(url);
  const { camera, size, invalidate } = useThree();
  const reportedRef = useRef(false);

  // Notify the section after the model's first rendered frame so the
  // photo-to-canvas crossfade only begins on real content.
  useEffect(() => {
    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        if (reportedRef.current) return;
        reportedRef.current = true;
        onReady?.();
      });
    });

    return () => {
      cancelAnimationFrame(firstFrame);
      if (secondFrame) cancelAnimationFrame(secondFrame);
    };
  }, [onReady]);

  // Material/shadow tuning for the existing GLB (no model replacement).
  useEffect(() => {
    const scene = gltf.scene;

    scene.traverse((obj) => {
      if (!obj.isMesh) return;

      obj.receiveShadow = true;
      obj.castShadow = true;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m) return;

        m.envMapIntensity = 1.05;

        if (m.name === 'Lamps (emissive)') {
          m.emissiveIntensity = 2.6;
        }

        // Glass should not cast opaque shadows into the room.
        if (m.transparent) obj.castShadow = false;

        m.needsUpdate = true;
      });
    });

    invalidate();
  }, [gltf, invalidate]);

  // Architectural establishing camera: outside the glazed front, wide view into the room.
  useEffect(() => {
    const scene = gltf.scene;
    const box = new THREE.Box3().setFromObject(scene);
    const bounds = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(bounds);
    box.getCenter(center);

    const maxDim = Math.max(bounds.x, bounds.y, bounds.z, 1);
    const isLarge = maxDim > 4;
    const aspect = size.width / Math.max(size.height, 1);
    let target;

    if (isLarge) {
      const narrow = aspect < 1.5;
      const fov = narrow ? 54 : 46;

      // Stay just outside the glazed entrance (front is +Z) and look across the room.
      const camX = center.x + bounds.x * (narrow ? 0.10 : 0.18);
      const camY = box.min.y + bounds.y * (narrow ? 0.56 : 0.60);
      const camZ = box.max.z + bounds.z * (narrow ? 0.22 : 0.16);

      target = new THREE.Vector3(
        center.x - bounds.x * (narrow ? 0.04 : 0.10),
        box.min.y + bounds.y * 0.42,
        center.z - bounds.z * 0.12,
      );

      camera.position.set(camX, camY, camZ);
      camera.lookAt(target);
      camera.near = 0.1;
      camera.far = Math.max(80, maxDim * 6);
      camera.fov = fov;
    } else {
      target = new THREE.Vector3(center.x, center.y * 0.5, center.z);
      camera.position.set(center.x + bounds.x * 0.8, center.y + bounds.y * 0.45, center.z + bounds.z * 0.8);
      camera.lookAt(target);
      camera.near = 0.1;
      camera.far = 30;
      camera.fov = 34;
    }

    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    invalidate();
  }, [gltf, camera, invalidate, size.width, size.height]);

  // Dispose only on unmount.
  useEffect(() => {
    return () => {
      gltf.scene?.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose?.();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            for (const k of Object.keys(m)) {
              const v = m[k];
              if (v && typeof v === 'object' && 'minFilter' in v && typeof v.dispose === 'function') {
                v.dispose();
              }
            }
            m.dispose?.();
          });
        }
      });
    };
  }, [gltf]);

  return <primitive object={gltf.scene} />;
}

export default function RestaurantEnvironmentCanvas({ modelUrl, onReady }) {
  return (
    <Canvas
      shadows="percentage"
      frameloop="demand"
      dpr={[1, 1.25]}
      camera={{ position: [2, 1.85, 5.5], fov: 46, near: 0.1, far: 80 }}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x14110c, 1);
        gl.toneMappingExposure = 1.26;
      }}
      style={{ width: '100%', height: '100%' }}
    >
      <fog attach="fog" args={['#14110c', 10, 34]} />

      {/* Warm Mediterranean ambient + bounce, with a directional key for soft architectural shadows. */}
      <ambientLight intensity={0.45} color="#ffe8cf" />
      <hemisphereLight args={['#ffe4c4', '#20160f', 0.80]} />
      <directionalLight
        castShadow
        position={[4.5, 6.5, 5.0]}
        intensity={1.75}
        color="#ffd2a1"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0005}
        shadow-camera-near={0.5}
        shadow-camera-far={30}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-2}
      />
      <directionalLight position={[-5, 4, 2]} intensity={0.5} color="#c8d2d8" />

      {/* Subtle amber pendant pools, kept low-cost and static. */}
      <pointLight position={[-2.6, 2.15, -1.8]} intensity={0.72} color="#ffb870" distance={9} decay={2} />
      <pointLight position={[2.2, 2.15, 0.7]} intensity={0.68} color="#ffc07c" distance={9} decay={2} />
      <pointLight position={[0, 2.35, 2.6]} intensity={0.52} color="#ffd09a" distance={8} decay={2} />

      <Suspense fallback={null}>
        <InteriorModel url={modelUrl} onReady={onReady} />
      </Suspense>
    </Canvas>
  );
}

useGLTF.preload?.('/assets/models/interior/fine-dining-restaurant-interior.glb');
