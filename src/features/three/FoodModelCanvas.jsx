import React, { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { SpecGlossExtension } from './SpecGlossMaterial';

const extendLoader = (loader) => {
  loader.register((parser) => new SpecGlossExtension(parser));
};

/**
 * Catches GLTF load failures inside the R3F scene so the section can fall
 * back to its image instead of rendering an empty canvas.
 */
class ModelBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    // eslint-disable-next-line no-console
    console.error('[FoodModelCanvas] model failed to load', error);
    this.props.onError?.(error);
  }

  render() {
    return this.state.error ? null : this.props.children;
  }
}

function DishModel({ url, onReady, onStatus }) {
  const gltf = useGLTF(url, false, false, extendLoader);
  const { gl, invalidate } = useThree();
  const groupRef = useRef(null);

  useEffect(() => {
    const scene = gltf.scene;
    const maxAnisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());

    scene.traverse((object) => {
      if (!object.isMesh) return;

      object.castShadow = true;
      object.receiveShadow = true;

      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => {
        if (!material) return;
        material.envMapIntensity = 1.18;
        Object.values(material).forEach((value) => {
          if (value && value.isTexture) value.anisotropy = maxAnisotropy;
        });
        material.needsUpdate = true;
      });
    });

    // Auto-center on X/Z and rest the base on y = 0 from the real bounds.
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    if (groupRef.current) {
      groupRef.current.position.set(-center.x, -box.min.y, -center.z);
      groupRef.current.updateMatrixWorld(true);
    }

    invalidate();
    onReady?.({ size, radius: size.length() / 2 });
    onStatus?.('ready');
  }, [gltf, gl, invalidate, onReady, onStatus]);

  return (
    <group ref={groupRef}>
      <primitive object={gltf.scene} />
    </group>
  );
}

/**
 * Fits the actual projected box of the model (rather than its bounding sphere,
 * which over-pads thin platters) so the dish reads as a hero at a natural 3/4
 * angle. The box corners are conservative, so a 1.15x margin still keeps the
 * plate inside the frame while the GSAP scroll-parallax scales it up to 1.3x.
 */
function CameraRig({ bounds }) {
  const { camera, size, invalidate } = useThree();

  useEffect(() => {
    if (!bounds) return;

    const model = bounds.size;
    const aspect = Math.max(size.width / Math.max(size.height, 1), 0.35);

    // Elevated three-quarter view: from target toward the camera.
    const viewDir = new THREE.Vector3(0.55, 0.6, 1).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(up, viewDir).normalize();
    const camUp = new THREE.Vector3().crossVectors(viewDir, right).normalize();

    // Model sits centered on X/Z with its base resting on y = 0.
    const target = new THREE.Vector3(0, model.y * 0.5, 0);
    const hx = model.x / 2;
    const hy = model.y / 2;
    const hz = model.z / 2;

    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const tanV = Math.tan(vFov / 2);
    const tanH = Math.tan(hFov / 2);

    const corner = new THREE.Vector3();
    let distance = 0;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          corner.set(sx * hx, sy * hy, sz * hz);
          const depth = corner.dot(viewDir);
          const x = Math.abs(corner.dot(right));
          const y = Math.abs(corner.dot(camUp));
          distance = Math.max(distance, depth + x / tanH, depth + y / tanV);
        }
      }
    }

    // Margin absorbs the 1.3x scroll-parallax scale without cropping the dish.
    distance = Math.max(distance * 1.15, 0.2);

    camera.position.copy(viewDir).multiplyScalar(distance).add(target);
    camera.near = Math.max(distance * 0.02, 0.005);
    camera.far = distance * 20;
    camera.updateProjectionMatrix();
    camera.lookAt(target);

    // In 'demand' frameloop (compact/mobile) this is the only thing that draws
    // the freshly framed shot; without it the canvas can stay on a stale frame.
    invalidate();
  }, [camera, bounds, size.width, size.height, invalidate]);

  return null;
}

function StudioEnvironment() {
  return (
    <Environment resolution={128} frames={1}>
      <Lightformer form="rect" intensity={2.9} position={[0, 3, 1.4]} scale={[3.4, 3.4, 1]} color="#fff4e4" />
      <Lightformer form="rect" intensity={1.65} position={[-3, 1.4, -1]} scale={[1.6, 3.2, 1]} color="#c8d6e6" />
      <Lightformer form="rect" intensity={2.0} position={[3, 1.6, 0.4]} scale={[1.6, 3.2, 1]} color="#ffca93" />
    </Environment>
  );
}

function StudioLights({ radius, compact }) {
  const d = Math.max(radius, 0.2);
  const shadowSize = compact ? 1024 : 2048;

  return (
    <>
      <ambientLight intensity={0.46} color="#ffe0c0" />
      <hemisphereLight args={['#ffe0be', '#0b0a09', 0.62]} />

      <directionalLight
        castShadow
        position={[d * 1.8, d * 3.2, d * 2]}
        intensity={3.2}
        color="#ffeed8"
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={4}
        shadow-camera-near={0.01}
        shadow-camera-far={d * 12}
        shadow-camera-left={-d * 1.8}
        shadow-camera-right={d * 1.8}
        shadow-camera-top={d * 1.8}
        shadow-camera-bottom={-d * 1.8}
      />

      <directionalLight position={[-d * 2, d * 1.4, -d * 1.6]} intensity={0.78} color="#c8d6e5" />

      <spotLight
        position={[-d * 1.4, d * 2, -d * 1.8]}
        angle={0.8}
        penumbra={1}
        intensity={4.8}
        distance={d * 14}
        color="#ffcf9f"
      />

      {/* Soft warm fill from the camera side to lift the platter without flattening texture. */}
      <pointLight position={[0, d * 1.6, d * 2.2]} intensity={0.45} color="#ffd4ac" distance={d * 10} decay={2} />
    </>
  );
}

/**
 * Invisible shadow catcher: only the contact shadow is drawn, so the plate
 * reads as grounded against the CSS studio backdrop behind the canvas.
 */
function ContactGround({ radius }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.0015, 0]} receiveShadow>
      <circleGeometry args={[Math.max(radius * 2.2, 0.2), 64]} />
      <shadowMaterial transparent opacity={0.40} color="#000000" />
    </mesh>
  );
}

export default function FoodModelCanvas({
  modelUrl,
  reducedMotion = false,
  enableInteraction = false,
  compact = false,
  onStatus,
  onError,
}) {
  const [bounds, setBounds] = useState(null);
  const glRef = useRef(null);

  // Surface context loss as an error so the parent restores the image fallback.
  useEffect(() => {
    const el = glRef.current?.domElement;
    if (!el) return undefined;

    const handleLost = (event) => {
      event.preventDefault();
      onStatus?.('error');
    };

    el.addEventListener('webglcontextlost', handleLost, false);
    return () => el.removeEventListener('webglcontextlost', handleLost, false);
  }, [onStatus]);

  return (
    <Canvas
      shadows="percentage"
      frameloop="demand"
      dpr={[1, compact ? 1.25 : 1.75]}
      camera={{ position: [0.5, 0.4, 0.7], fov: 34, near: 0.01, far: 20 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        glRef.current = gl;
        gl.setClearColor(0x000000, 0);
        gl.toneMappingExposure = 1.31;
      }}
      style={{ width: '100%', height: '100%' }}
    >
      <ModelBoundary
        onError={(error) => {
          onStatus?.('error');
          onError?.(error);
        }}
      >
        <Suspense fallback={null}>
          <DishModel url={modelUrl} onReady={setBounds} onStatus={onStatus} />
        </Suspense>
      </ModelBoundary>

      <StudioLights radius={bounds?.radius ?? 0.3} compact={compact} />
      <StudioEnvironment />

      {bounds ? (
        <>
          <ContactGround radius={bounds.radius} />
          <CameraRig bounds={bounds} />
          <OrbitControls
            makeDefault
            enablePan={false}
            enableZoom={false}
            enableRotate={enableInteraction && !reducedMotion}
            autoRotate={enableInteraction && !reducedMotion && !compact}
            autoRotateSpeed={0.35}
            target={[0, bounds.size.y * 0.5, 0]}
            minPolarAngle={Math.PI / 3.2}
            maxPolarAngle={Math.PI / 2.05}
          />
        </>
      ) : null}
    </Canvas>
  );
}
