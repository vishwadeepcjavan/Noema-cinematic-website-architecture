import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, useGLTF, useProgress } from '@react-three/drei';
import * as THREE from 'three';
import { SpecGlossExtension } from './SpecGlossMaterial.js';

const DEFAULT_MODEL_URL = '/assets/models/food/souvlaki_greek_platter.glb';
const MODEL_URL =
  new URLSearchParams(window.location.search).get('model') || DEFAULT_MODEL_URL;

const extendLoader = (loader) => {
  loader.register((parser) => new SpecGlossExtension(parser));
};

const formatInt = (value) => Math.round(value).toLocaleString('en-US');

function bytesToMb(bytes) {
  if (!bytes) return null;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

class ModelBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.error('[food-preview] model load failed', error);
    this.props.onError?.(error);
  }

  render() {
    if (this.state.error) return null;
    return this.props.children;
  }
}

function Dish({ url, onReady }) {
  const gltf = useGLTF(url, false, false, extendLoader);
  const { gl } = useThree();
  const groupRef = useRef(null);

  useEffect(() => {
    const scene = gltf.scene;
    const maxAnisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    const materials = new Set();
    const textures = new Map();
    let meshes = 0;
    let triangles = 0;

    scene.traverse((object) => {
      if (!object.isMesh) return;

      meshes += 1;
      object.castShadow = true;
      object.receiveShadow = true;

      const geometry = object.geometry;
      triangles += geometry.index
        ? geometry.index.count / 3
        : (geometry.attributes.position?.count ?? 0) / 3;

      const list = Array.isArray(object.material) ? object.material : [object.material];

      for (const material of list) {
        if (!material) continue;

        materials.add(material);
        material.envMapIntensity = 1;

        for (const value of Object.values(material)) {
          if (!value || !value.isTexture || !value.image) continue;

          textures.set(value.uuid, {
            width: value.image.width,
            height: value.image.height,
          });
          value.anisotropy = maxAnisotropy;
        }

        material.needsUpdate = true;
      }
    });

    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    if (groupRef.current) {
      groupRef.current.position.set(-center.x, -box.min.y, -center.z);
      groupRef.current.updateMatrixWorld(true);
    }

    onReady({
      meshes,
      triangles: Math.round(triangles),
      materialCount: materials.size,
      textures: [...textures.values()],
      size: { x: size.x, y: size.y, z: size.z },
      radius: size.length() / 2,
      generator: gltf.parser?.json?.asset?.generator ?? 'unknown',
      extensions: gltf.parser?.json?.extensionsUsed ?? [],
    });
  }, [gltf, gl, onReady]);

  return (
    <group ref={groupRef}>
      <primitive object={gltf.scene} />
    </group>
  );
}

function CameraRig({ radius, centerY }) {
  const { camera, size } = useThree();

  useEffect(() => {
    const aspect = Math.max(size.width / Math.max(size.height, 1), 0.35);
    const verticalFov = THREE.MathUtils.degToRad(camera.fov);
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * aspect);
    const fitFov = Math.min(verticalFov, horizontalFov);
    const distance = (Math.max(radius, 0.05) / Math.sin(fitFov / 2)) * 1.32;

    // A slightly raised, three-quarter hero angle: reads as a plated dish
    // without the extreme foreshortening of a top-down scan.
    const direction = new THREE.Vector3(0.55, 0.62, 1).normalize();

    camera.position.copy(direction.multiplyScalar(distance));
    camera.position.y += centerY * 0.9;
    camera.near = Math.max(distance * 0.01, 0.005);
    camera.far = distance * 14;
    camera.lookAt(0, centerY, 0);
    camera.updateProjectionMatrix();
  }, [camera, radius, centerY, size.width, size.height]);

  return null;
}

function StudioLights({ radius }) {
  const d = Math.max(radius, 0.18);

  return (
    <>
      <ambientLight intensity={0.24} color="#ffe8d2" />
      <hemisphereLight args={['#ffe8d0', '#0b0a09', 0.32]} />

      <directionalLight
        castShadow
        position={[d * 2.1, d * 3.3, d * 2.3]}
        intensity={3.1}
        color="#fff3df"
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.00035}
        shadow-normalBias={0.012}
        shadow-radius={5}
        shadow-camera-near={0.05}
        shadow-camera-far={d * 14}
        shadow-camera-left={-d * 1.9}
        shadow-camera-right={d * 1.9}
        shadow-camera-top={d * 1.9}
        shadow-camera-bottom={-d * 1.9}
      />

      <directionalLight
        position={[-d * 2.2, d * 1.5, -d * 1.7]}
        intensity={0.55}
        color="#c8d6e5"
      />

      <spotLight
        position={[-d * 1.5, d * 2.1, -d * 1.9]}
        angle={0.75}
        penumbra={1}
        intensity={5}
        distance={d * 16}
        color="#ffcf9f"
      />
    </>
  );
}

function StudioReflections() {
  return (
    <Environment resolution={256} frames={1}>
      <Lightformer form="rect" intensity={2.6} position={[0, 3, 1.4]} scale={[3.4, 3.4, 1]} color="#fff4e4" />
      <Lightformer form="rect" intensity={1.5} position={[-3, 1.4, -1]} scale={[1.6, 3.2, 1]} color="#c8d6e6" />
      <Lightformer form="rect" intensity={1.8} position={[3, 1.6, 0.4]} scale={[1.6, 3.2, 1]} color="#ffca93" />
    </Environment>
  );
}

function StudioGround({ size }) {
  const radius = Math.max(size.x, size.z) * 0.86;

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.0016, 0]} receiveShadow>
      <circleGeometry args={[radius, 96]} />
      <meshStandardMaterial color="#14120f" roughness={0.94} metalness={0} />
    </mesh>
  );
}

function LoadingPanel({ ready, failed }) {
  const { active, progress, loaded, total } = useProgress();
  const visible = !ready && !failed;
  const percent = Math.min(100, Math.max(3, Math.round(progress)));

  return (
    <div className={`loading${visible ? '' : ' is-hidden'}`} aria-hidden={!visible}>
      <span className="loading__mark" aria-hidden="true" />
      <p className="loading__label">Loading Souvlaki platter</p>
      <div className="loading__track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={percent}>
        <span className="loading__fill" style={{ width: `${percent}%` }} />
      </div>
      <p className="loading__meta">
        {total > 0 ? `${bytesToMb(loaded)} / ${bytesToMb(total)}` : 'GLB · local asset'}
        {active ? ` · ${percent}%` : ''}
      </p>
    </div>
  );
}

function StatRow({ label, children }) {
  return (
    <div className="stat-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function StatsPanel({ stats, fileSize }) {
  const dimensions = stats
    ? `${(stats.size.x * 100).toFixed(1)} × ${(stats.size.y * 100).toFixed(1)} × ${(stats.size.z * 100).toFixed(1)} cm`
    : '—';
  const texture = stats?.textures?.[0];
  const usesSpecGloss = stats?.extensions?.includes('KHR_materials_pbrSpecularGlossiness');

  return (
    <aside className="panel" aria-label="Model statistics">
      <header className="panel__head">
        <p className="panel__eyebrow">Model QA</p>
        <h1 className="panel__title">Souvlaki Greek Platter</h1>
        <p className="panel__sub">Photogrammetry scan · Rainbow (@encoded01) · CC BY 4.0</p>
      </header>

      <dl className="panel__stats">
        <StatRow label="File">
          {fileSize ? `${fileSize}` : '—'} <span className="panel__muted">· GLB</span>
        </StatRow>
        <StatRow label="Meshes">
          {stats ? formatInt(stats.meshes) : '—'}
        </StatRow>
        <StatRow label="Triangles">
          {stats ? formatInt(stats.triangles) : '—'}
        </StatRow>
        <StatRow label="Materials">
          {stats ? formatInt(stats.materialCount) : '—'}
        </StatRow>
        <StatRow label="Texture">
          {texture ? `${texture.width} × ${texture.height}` : stats ? 'None' : '—'}
          {stats ? <span className="panel__muted"> · {stats.textures.length} map{stats.textures.length === 1 ? '' : 's'}</span> : null}
        </StatRow>
        <StatRow label="Dimensions">{dimensions}</StatRow>
        <StatRow label="Orientation">Y-up · base grounded at y = 0</StatRow>
        <StatRow label="Shading">
          {usesSpecGloss ? 'Spec-gloss → metallic-roughness bridge' : 'glTF metallic-roughness'}
        </StatRow>
      </dl>

      {stats ? (
        <p className="panel__foot">
          generator {stats.generator} · auto-framed from bounds
        </p>
      ) : null}
    </aside>
  );
}

function ErrorCard({ error, modelUrl }) {
  return (
    <div className="error-card" role="alert">
      <p className="error-card__eyebrow">Preview error</p>
      <h2 className="error-card__title">The platter could not be rendered</h2>
      <p className="error-card__body">{error?.message || 'Unknown loader error.'}</p>
      <p className="error-card__path">{modelUrl}</p>
      <button type="button" className="error-card__retry" onClick={() => window.location.reload()}>
        Retry
      </button>
    </div>
  );
}

export default function FoodPreview() {
  const [stats, setStats] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [fileSize, setFileSize] = useState(null);

  const handleReady = useCallback((next) => {
    setStats(next);
    console.info('[food-preview] model ready', {
      meshes: next.meshes,
      triangles: next.triangles,
      materials: next.materialCount,
      textures: next.textures,
      sizeCm: {
        x: +(next.size.x * 100).toFixed(1),
        y: +(next.size.y * 100).toFixed(1),
        z: +(next.size.z * 100).toFixed(1),
      },
      generator: next.generator,
      extensions: next.extensions,
    });
  }, []);

  const handleError = useCallback((error) => {
    setLoadError(error instanceof Error ? error : new Error(String(error)));
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetch(MODEL_URL, { method: 'HEAD' })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const length = Number(response.headers.get('content-length'));
        if (!cancelled && Number.isFinite(length) && length > 0) {
          setFileSize(bytesToMb(length));
        }
      })
      .catch(() => {
        /* Size is cosmetic; loader errors surface through the boundary. */
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const orbitTarget = useMemo(
    () => [0, (stats?.size.y ?? 0.1) * 0.3, 0],
    [stats],
  );

  return (
    <div className="stage">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: [0.6, 0.5, 1], fov: 32, near: 0.01, far: 25 }}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
        onCreated={({ gl }) => {
          gl.setClearColor('#0b0a09', 1);
          gl.toneMappingExposure = 1.12;
        }}
        aria-label="Interactive 3D preview of the Souvlaki Greek Platter"
      >
        <ModelBoundary onError={handleError}>
          <Suspense fallback={null}>
            <Dish url={MODEL_URL} onReady={handleReady} />
          </Suspense>
        </ModelBoundary>

        <StudioLights radius={stats?.radius ?? 0.3} />
        <StudioReflections />

        {stats ? (
          <>
            <StudioGround size={stats.size} />
            <CameraRig radius={stats.radius} centerY={stats.size.y * 0.3} />
            <OrbitControls
              makeDefault
              enableDamping
              dampingFactor={0.08}
              enablePan={false}
              target={orbitTarget}
              minDistance={stats.radius * 1.05}
              maxDistance={stats.radius * 5}
              minPolarAngle={0.12}
              maxPolarAngle={Math.PI / 2 - 0.03}
              rotateSpeed={0.7}
              zoomSpeed={0.85}
            />
          </>
        ) : null}
      </Canvas>

      <div className="vignette" aria-hidden="true" />

      <header className="chrome-top">
        <div className="brand">
          <span className="brand__name">Noema</span>
          <span className="brand__meta">FoodReveal · local 3D QA</span>
        </div>
        <span className="badge">Preview only · not production</span>
      </header>

      <LoadingPanel ready={Boolean(stats)} failed={Boolean(loadError)} />
      {loadError ? <ErrorCard error={loadError} modelUrl={MODEL_URL} /> : null}
      {!loadError ? <StatsPanel stats={stats} fileSize={fileSize} /> : null}

      {stats ? (
        <button
          type="button"
          className="save-still"
          onClick={() => {
            const canvas = document.querySelector('.stage canvas');
            if (!canvas) return;
            // Composite through a 2D canvas: a direct WebGL toDataURL can return
            // a black frame on some GPUs even when the on-screen image is correct.
            const copy = document.createElement('canvas');
            copy.width = canvas.width;
            copy.height = canvas.height;
            const ctx = copy.getContext('2d');
            if (!ctx) return;
            ctx.drawImage(canvas, 0, 0);
            const link = document.createElement('a');
            link.href = copy.toDataURL('image/png');
            link.download = `noema-souvlaki-platter-${Date.now()}.png`;
            link.click();
          }}
        >
          Save still
        </button>
      ) : null}

      <p className="hint">Drag to orbit · Scroll or pinch to zoom</p>
    </div>
  );
}
