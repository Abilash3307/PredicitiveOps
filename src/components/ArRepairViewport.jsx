import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const PART_POSITIONS = {
  'bearing housing': [1.35, 0.72, 0.45],
  'pressure valve': [-1.25, 1.05, 0.55],
  'hydraulic hose': [-0.95, 0.35, -0.75],
  'motor fuse': [0.25, 1.25, -0.55],
  'drive belt': [1.05, 0.45, -0.55],
  'coolant pump': [-0.35, 0.32, 0.85],
};

export function ArRepairViewport({ faultyPart, machineName, stepNumber, stepText }) {
  const containerRef = useRef(null);
  const [calloutPos, setCalloutPos] = useState({ x: 50, y: 35, visible: true });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 430;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#10232A');

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(3.4, 2.5, 3.8);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.2;
    controls.maxDistance = 8.5;
    controls.target.set(0, 0.65, 0);

    // Lighting
    const ambient = new THREE.AmbientLight('#B8D8DE', 0.9);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#FFFFFF', 1.4);
    keyLight.position.set(4, 6, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#4DB6AC', 0.65);
    rimLight.position.set(-4, 3, -3);
    scene.add(rimLight);

    // Subtle floor grid
    const grid = new THREE.GridHelper(8, 16, '#234B57', '#183640');
    grid.position.y = -0.02;
    scene.add(grid);

    // Machine assembly group
    const machineGroup = new THREE.Group();
    scene.add(machineGroup);

    const chassisMat = new THREE.MeshStandardMaterial({
      color: '#2B4C56',
      roughness: 0.45,
      metalness: 0.5,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#63808A',
      roughness: 0.35,
      metalness: 0.7,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: '#1A3138',
      roughness: 0.6,
      metalness: 0.3,
    });

    function makePartMaterial(partKey) {
      if (partKey === faultyPart) {
        return new THREE.MeshStandardMaterial({
          color: '#DC2626',
          emissive: '#FF2424',
          emissiveIntensity: 0.95,
          roughness: 0.25,
          metalness: 0.35,
        });
      }
      return steelMat;
    }

    // Base bed
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.28, 1.9), darkMat);
    base.position.set(0, 0.14, 0);
    machineGroup.add(base);

    // Main body
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.95, 1.2), chassisMat);
    body.position.set(0, 0.75, 0);
    machineGroup.add(body);

    // Spindle / rotor shaft
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.2, 24), steelMat);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.set(0.35, 0.72, 0.45);
    machineGroup.add(shaft);

    // Part 1: bearing housing
    const bearingMat = makePartMaterial('bearing housing');
    const bearingHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.34, 24), bearingMat);
    bearingHousing.rotation.z = Math.PI / 2;
    bearingHousing.position.set(...PART_POSITIONS['bearing housing']);
    machineGroup.add(bearingHousing);

    // Part 2: pressure valve
    const valveMat = makePartMaterial('pressure valve');
    const valveGroup = new THREE.Group();
    const valveBody = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 18), valveMat);
    const valveWheel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 12, 24), valveMat);
    valveWheel.rotation.x = Math.PI / 2;
    valveWheel.position.y = 0.24;
    valveGroup.add(valveBody, valveWheel);
    valveGroup.position.set(...PART_POSITIONS['pressure valve']);
    machineGroup.add(valveGroup);

    // Part 3: hydraulic hose
    const hoseMat = makePartMaterial('hydraulic hose');
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.15, 0.55, -0.55),
      new THREE.Vector3(-1.25, 0.22, -0.85),
      new THREE.Vector3(-0.65, 0.22, -0.85),
      new THREE.Vector3(-0.45, 0.55, -0.55),
    ]);
    const hoseMesh = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 24, 0.08, 12, false), hoseMat);
    machineGroup.add(hoseMesh);

    // Part 4: motor fuse box
    const fuseMat = makePartMaterial('motor fuse');
    const fuseBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.32), fuseMat);
    fuseBox.position.set(...PART_POSITIONS['motor fuse']);
    machineGroup.add(fuseBox);

    // Part 5: drive belt
    const beltMat = makePartMaterial('drive belt');
    const beltMesh = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 12, 32), beltMat);
    beltMesh.position.set(...PART_POSITIONS['drive belt']);
    machineGroup.add(beltMesh);

    // Part 6: coolant pump
    const pumpMat = makePartMaterial('coolant pump');
    const pumpMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.44, 20), pumpMat);
    pumpMesh.position.set(...PART_POSITIONS['coolant pump']);
    machineGroup.add(pumpMesh);

    // Glow light & wireframe halo on faulty part
    const targetVec = new THREE.Vector3(...(PART_POSITIONS[faultyPart] || [0, 0.8, 0]));
    const faultLight = new THREE.PointLight('#FF3B30', 3.2, 2.8);
    faultLight.position.copy(targetVec).add(new THREE.Vector3(0, 0.35, 0.35));
    scene.add(faultLight);

    const haloMat = new THREE.MeshBasicMaterial({
      color: '#FF4D4D',
      transparent: true,
      opacity: 0.28,
      wireframe: true,
    });
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.44, 14, 14), haloMat);
    halo.position.copy(targetVec);
    scene.add(halo);

    const faultyMeshMat = makePartMaterial(faultyPart);
    // Keep reference to actual highlighted mesh material for pulsing
    const activeMats = {
      'bearing housing': bearingMat,
      'pressure valve': valveMat,
      'hydraulic hose': hoseMat,
      'motor fuse': fuseMat,
      'drive belt': beltMat,
      'coolant pump': pumpMat,
    };
    const pulseMat = activeMats[faultyPart] || faultyMeshMat;

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 560;
      const h = container.clientHeight || 430;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let frameId = 0;
    const clock = new THREE.Clock();

    function animate() {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      if (pulseMat && pulseMat.emissive) {
        pulseMat.emissiveIntensity = 0.75 + Math.sin(t * 4) * 0.35;
      }
      halo.rotation.y = t * 0.6;
      controls.update();
      renderer.render(scene, camera);

      // Project faulty part position to 2D for callout label
      const projected = targetVec.clone().add(new THREE.Vector3(0, 0.42, 0)).project(camera);
      const cw = container.clientWidth || width;
      const ch = container.clientHeight || height;
      const x = (projected.x * 0.5 + 0.5) * cw;
      const y = (-projected.y * 0.5 + 0.5) * ch;
      const inBounds = projected.z < 1 && x > 40 && x < cw - 40 && y > 40 && y < ch - 20;

      setCalloutPos({
        x: Math.max(90, Math.min(cw - 90, x)),
        y: Math.max(58, Math.min(ch - 36, y)),
        visible: inBounds,
      });
    }

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [faultyPart]);

  return (
    <div className="ar-viewport-wrap" ref={containerRef} aria-label={`3D repair view for ${machineName}`}>
      {calloutPos.visible && (
        <div
          className="ar-callout"
          style={{ left: `${calloutPos.x}px`, top: `${calloutPos.y}px` }}
        >
          <div style={{ fontSize: 10, textTransform: 'uppercase', opacity: 0.9 }}>
            Faulty part: {faultyPart}
          </div>
          <div>
            Step {stepNumber}: {stepText}
          </div>
        </div>
      )}
      <div className="ar-hint">Drag to rotate, scroll to zoom.</div>
    </div>
  );
}
