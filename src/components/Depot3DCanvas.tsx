import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  COLOR_PALETTE,
  PlayerFleetState,
  TRAIN_FLEET,
  TrainModelDef,
} from '../sim/economy';
import { Camera, Eye, FastForward, Play, Video } from 'lucide-react';

interface Depot3DCanvasProps {
  selectedTrainId: string;
  fleetState: PlayerFleetState;
  onSelectTrain: (train: TrainModelDef) => void;
  isDeparting: boolean;
  onDepartureComplete: () => void;
}

type CameraViewMode = 'bay' | 'overview' | 'turnout';

export const Depot3DCanvas: React.FC<Depot3DCanvasProps> = ({
  selectedTrainId,
  fleetState,
  onSelectTrain,
  isDeparting,
  onDepartureComplete,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<CameraViewMode>('bay');

  // Internal Three.js references
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const trainMeshesRef = useRef<Map<string, { group: THREE.Group; bodyMat: THREE.MeshStandardMaterial; doorMat: THREE.MeshStandardMaterial }>>(new Map());
  const bayDoorsRef = useRef<Map<number, THREE.Mesh>>(new Map());
  const selectedTrainIdx = Math.max(
    0,
    TRAIN_FLEET.findIndex((t) => t.id === selectedTrainId)
  );

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 450;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0e17);
    scene.fog = new THREE.FogExp2(0x0a0e17, 0.005);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 600);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;
    container.appendChild(renderer.domElement);

    // Lighting Setup
    const ambient = new THREE.AmbientLight(0x334155, 1.2);
    scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xfffbeb, 2.0);
    sun.position.set(40, 60, -30);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    scene.add(sun);

    // Warm high-bay warehouse depot floodlights
    const depotLightL = new THREE.PointLight(0xffedd5, 1.5, 70);
    depotLightL.position.set(-20, 10, -20);
    scene.add(depotLightL);

    const depotLightR = new THREE.PointLight(0xffedd5, 1.5, 70);
    depotLightR.position.set(20, 10, -20);
    scene.add(depotLightR);

    // Ground Apron Concrete Floor
    const groundGeo = new THREE.PlaneGeometry(350, 400);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x141b27, roughness: 0.8, metalness: 0.1 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    scene.add(ground);

    // 1. Warehouse Building Architecture (檢修車庫廠房)
    const totalBays = TRAIN_FLEET.length;
    const SPACING = 7.6; // 7.6m spacing between bays
    const warehouseW = (totalBays + 1.8) * SPACING;
    const warehouseH = 11;
    const warehouseD = 70;
    const warehouseZ = -45;

    const warehouseGroup = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });

    // Rear Wall
    const rearWallGeo = new THREE.BoxGeometry(warehouseW, warehouseH, 1);
    const rearWall = new THREE.Mesh(rearWallGeo, wallMat);
    rearWall.position.set(0, warehouseH / 2, warehouseZ - warehouseD / 2);
    warehouseGroup.add(rearWall);

    // Side Walls
    const sideWallGeo = new THREE.BoxGeometry(1, warehouseH, warehouseD);
    const sideWallL = new THREE.Mesh(sideWallGeo, wallMat);
    sideWallL.position.set(-warehouseW / 2, warehouseH / 2, warehouseZ);
    const sideWallR = new THREE.Mesh(sideWallGeo, wallMat);
    sideWallR.position.set(warehouseW / 2, warehouseH / 2, warehouseZ);
    warehouseGroup.add(sideWallL, sideWallR);

    // Pitched Roof
    const roofGeo = new THREE.BoxGeometry(warehouseW + 4, 1, warehouseD + 4);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(0, warehouseH + 0.5, warehouseZ);
    warehouseGroup.add(roof);

    // Front Wall Header with Bay Signs
    const frontHeaderGeo = new THREE.BoxGeometry(warehouseW, 3.5, 1);
    const frontHeader = new THREE.Mesh(frontHeaderGeo, wallMat);
    frontHeader.position.set(0, warehouseH - 1.75, warehouseZ + warehouseD / 2);
    warehouseGroup.add(frontHeader);

    scene.add(warehouseGroup);

    // 2. Build Staging Tracks & Rolling Stock Trains for all bays in TRAIN_FLEET
    const trackSlabGeo = new THREE.BoxGeometry(3.2, 0.2, 120);
    const trackSlabMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.9 });
    const railSteelGeo = new THREE.BoxGeometry(0.08, 0.16, 120);
    const railSteelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.2 });

    const bayDoorMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 });
    const signTexCanvas = document.createElement('canvas');
    signTexCanvas.width = 128;
    signTexCanvas.height = 64;

    for (let i = 0; i < totalBays; i++) {
      const trackX = (i - (totalBays - 1) / 2) * SPACING;

      // Concrete track slab inside & in front of warehouse
      const slab = new THREE.Mesh(trackSlabGeo, trackSlabMat);
      slab.position.set(trackX, 0.05, 0);
      scene.add(slab);

      // Steel rails
      const railL = new THREE.Mesh(railSteelGeo, railSteelMat);
      railL.position.set(trackX - 0.72, 0.2, 0);
      const railR = new THREE.Mesh(railSteelGeo, railSteelMat);
      railR.position.set(trackX + 0.72, 0.2, 0);
      scene.add(railL, railR);

      // Bay Rolling Door on front wall
      const doorGeo = new THREE.BoxGeometry(5.2, 7.2, 0.2);
      const bayDoor = new THREE.Mesh(doorGeo, bayDoorMat);
      bayDoor.position.set(trackX, 3.6, warehouseZ + warehouseD / 2);
      scene.add(bayDoor);
      bayDoorsRef.current.set(i, bayDoor);

      // Illuminated Bay Number Sign ("股道 01" ~ "11")
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 96;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, 256, 96);
      ctx.fillStyle = '#0070BD';
      ctx.fillRect(0, 0, 256, 12);
      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 36px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const bayNum = String(i + 1).padStart(2, '0');
      ctx.fillText(`股道 ${bayNum}`, 128, 54);

      const signTex = new THREE.CanvasTexture(canvas);
      signTex.colorSpace = THREE.SRGBColorSpace;
      const signMat = new THREE.MeshBasicMaterial({ map: signTex });
      const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.2), signMat);
      signMesh.position.set(trackX, 8.2, warehouseZ + warehouseD / 2 + 0.6);
      scene.add(signMesh);

      // Build Train 3D Model parked on this track
      const trainDef = TRAIN_FLEET[i];
      const trainGroup = new THREE.Group();

      const activeColor = fleetState.activeColors[trainDef.id];
      const bodyColorHex = activeColor?.bodyHex ?? trainDef.defaultBodyColor;
      const doorColorHex = activeColor?.doorHex ?? trainDef.defaultDoorColor;

      const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColorHex, metalness: 0.6, roughness: 0.35 });
      const doorMat = new THREE.MeshStandardMaterial({ color: doorColorHex, metalness: 0.5, roughness: 0.4 });
      const darkRoofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1 });
      const stripeMat = new THREE.MeshStandardMaterial({ color: trainDef.accentColor, metalness: 0.3 });
      const headLampMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });

      // Lead Car
      const carLen = 22;
      const bodyGeo = new THREE.BoxGeometry(2.9, 3.1, carLen);
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.set(0, 1.85, 0);
      trainGroup.add(body);

      // Roof
      const roofM = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.35, carLen), darkRoofMat);
      roofM.position.set(0, 3.55, 0);
      trainGroup.add(roofM);

      // Accent Stripe
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.94, 0.28, carLen - 0.2), stripeMat);
      stripe.position.set(0, 1.4, 0);
      trainGroup.add(stripe);

      // Passenger Doors
      for (const dz of [-7, -2.5, 2.5, 7]) {
        const dL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.9, 1.4), doorMat);
        dL.position.set(-1.46, 1.45, dz);
        const dR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.9, 1.4), doorMat);
        dR.position.set(1.46, 1.45, dz);
        trainGroup.add(dL, dR);
      }

      // Front Windshield
      const wind = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 0.1), glassMat);
      wind.position.set(0, 2.2, carLen / 2 + 0.05);
      trainGroup.add(wind);

      // Glowing Headlights
      const headL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.18, 0.1), headLampMat);
      headL.position.set(-0.85, 1.1, carLen / 2 + 0.06);
      const headR = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.18, 0.1), headLampMat);
      headR.position.set(0.85, 1.1, carLen / 2 + 0.06);
      trainGroup.add(headL, headR);

      // Parked initial position: inside bay, facing forward toward yard apron
      trainGroup.position.set(trackX, 0, -28);
      scene.add(trainGroup);

      trainMeshesRef.current.set(trainDef.id, {
        group: trainGroup,
        bodyMat,
        doorMat,
      });
    }

    // 3. Switch Turnout Funnel Tracks (10 條道岔匯流成一條主線)
    // Outside the warehouse (from z = 20 to z = 100), converging rails
    const switchRailMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.3 });
    for (let i = 0; i < 10; i++) {
      const startX = (i - 4.5) * SPACING;
      const endX = 0; // all converge to center main line!
      const startZ = 20;
      const endZ = 95;

      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(startX, 0.2, startZ),
        new THREE.Vector3(startX * 0.5, 0.2, (startZ + endZ) * 0.5),
        new THREE.Vector3(endX, 0.2, endZ)
      );

      const tubeGeo = new THREE.TubeGeometry(curve, 20, 0.06, 6, false);
      const tube = new THREE.Mesh(tubeGeo, switchRailMat);
      scene.add(tube);
    }

    // Mainline Lead Track (主線正線) extending into the horizon
    const mainLeadGeo = new THREE.BoxGeometry(0.08, 0.16, 150);
    const mainLeadL = new THREE.Mesh(mainLeadGeo, railSteelMat);
    mainLeadL.position.set(-0.72, 0.2, 170);
    const mainLeadR = new THREE.Mesh(mainLeadGeo, railSteelMat);
    mainLeadR.position.set(0.72, 0.2, 170);
    scene.add(mainLeadL, mainLeadR);

    // Green Mainline Signal Gantry (出廠信號燈架)
    const gantry = new THREE.Group();
    const gantryPillarMat = new THREE.MeshStandardMaterial({ color: 0x475569 });
    const gPillarL = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 8), gantryPillarMat);
    gPillarL.position.set(-4, 4, 110);
    const gPillarR = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 8), gantryPillarMat);
    gPillarR.position.set(4, 4, 110);
    const gBeam = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.35, 0.5), gantryPillarMat);
    gBeam.position.set(0, 8, 110);
    gantry.add(gPillarL, gPillarR, gBeam);

    // Green Departure Signal Light
    const signalLight = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 16), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
    signalLight.position.set(0, 7.5, 110.3);
    gantry.add(signalLight);
    scene.add(gantry);

    // Render loop
    let animId = 0;
    let departureTime = 0;

    const render = () => {
      animId = requestAnimationFrame(render);

      // Handle Departure Animation Sequence
      if (isDeparting) {
        departureTime += 0.016;

        // Animate rolling door open for selected bay
        const selectedDoor = bayDoorsRef.current.get(selectedTrainIdx);
        if (selectedDoor && selectedDoor.position.y < 9.5) {
          selectedDoor.position.y += 0.08;
        }

        // Animate train moving forward out of warehouse and down the switch turnout!
        const selectedTrainData = trainMeshesRef.current.get(selectedTrainId);
        if (selectedTrainData) {
          const tGroup = selectedTrainData.group;
          const origX = (selectedTrainIdx - 4.5) * SPACING;

          if (departureTime < 1.4) {
            // Stage 1: Rolling out of bay door
            tGroup.position.z += 0.28;
          } else if (departureTime < 3.2) {
            // Stage 2: Funneling onto turnout switch curve toward x = 0
            const progress = (departureTime - 1.4) / 1.8;
            tGroup.position.x = THREE.MathUtils.lerp(origX, 0, progress);
            tGroup.position.z += 0.45;
            tGroup.rotation.y = THREE.MathUtils.lerp(0, -Math.sign(origX) * 0.12, Math.sin(progress * Math.PI));
          } else {
            // Stage 3: Accelerating forward down the main line!
            tGroup.position.x = 0;
            tGroup.rotation.y = 0;
            tGroup.position.z += 0.75;

            if (departureTime > 3.8) {
              onDepartureComplete();
            }
          }

          // Dynamic Camera Tracking train departure
          camera.position.set(tGroup.position.x + 8, 7, tGroup.position.z - 18);
          camera.lookAt(tGroup.position.x, 2.5, tGroup.position.z + 14);
        }
      } else {
        // Normal interactive camera positioning based on viewMode
        const targetX = (selectedTrainIdx - (totalBays - 1) / 2) * SPACING;

        if (viewMode === 'bay') {
          // Focus close-up on selected bay & train
          camera.position.lerp(new THREE.Vector3(targetX + 6.5, 4.2, -14), 0.06);
          camera.lookAt(targetX, 2.2, -26);
        } else if (viewMode === 'overview') {
          // High panoramic depot view
          camera.position.lerp(new THREE.Vector3(0, 42, 60), 0.06);
          camera.lookAt(0, 3, -15);
        } else if (viewMode === 'turnout') {
          // View of switch tracks & departure signal
          camera.position.lerp(new THREE.Vector3(14, 10, 115), 0.06);
          camera.lookAt(0, 2, 40);
        }
      }

      renderer.render(scene, camera);
    };

    render();

    // Handle Resize
    const handleResize = () => {
      if (!container || !renderer || !camera) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 450;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      if (renderer.domElement.parentElement) {
        renderer.domElement.parentElement.removeChild(renderer.domElement);
      }
    };
  }, [selectedTrainIdx, selectedTrainId, isDeparting, onDepartureComplete]);

  // Live update colors on 3D meshes when customized
  useEffect(() => {
    for (const trainDef of TRAIN_FLEET) {
      const data = trainMeshesRef.current.get(trainDef.id);
      if (data) {
        const active = fleetState.activeColors[trainDef.id];
        const bodyHex = active?.bodyHex ?? trainDef.defaultBodyColor;
        const doorHex = active?.doorHex ?? trainDef.defaultDoorColor;
        data.bodyMat.color.set(bodyHex);
        data.doorMat.color.set(doorHex);
      }
    }
  }, [fleetState.activeColors]);

  return (
    <div className="relative w-full h-[280px] sm:h-[360px] md:h-[400px] rounded-2xl overflow-hidden border border-white/15 bg-black/60 shadow-2xl">
      {/* Three.js Canvas Mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Camera View Switcher Buttons */}
      <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 bg-[#0D121D]/80 backdrop-blur-md p-1 rounded-xl border border-white/10 text-xs">
        <button
          type="button"
          onClick={() => setViewMode('bay')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all ${
            viewMode === 'bay'
              ? 'bg-[#0070BD] text-white shadow'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Camera className="h-3.5 w-3.5" />
          <span>股道特寫</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('overview')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all ${
            viewMode === 'overview'
              ? 'bg-[#0070BD] text-white shadow'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          <span>廠區全景</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('turnout')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all ${
            viewMode === 'turnout'
              ? 'bg-[#0070BD] text-white shadow'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Video className="h-3.5 w-3.5" />
          <span>道岔匯流視角</span>
        </button>
      </div>

      {/* Selected Bay Indicator Badge */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-2 bg-[#0D121D]/80 backdrop-blur-md px-3.5 py-1.5 rounded-xl border border-white/10 text-xs font-bold text-sky-300">
        <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
        <span>當前停放：股道 {String(selectedTrainIdx + 1).padStart(2, '0')} ({TRAIN_FLEET[selectedTrainIdx]?.code || 'TRAIN'})</span>
      </div>

      {/* Departing Cutscene Overlay */}
      {isDeparting && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-end p-6 bg-gradient-to-t from-black/90 via-black/30 to-transparent pointer-events-none">
          <div className="flex items-center gap-3 bg-[#0B101B]/90 border border-emerald-400/50 px-6 py-3 rounded-2xl shadow-2xl animate-bounce">
            <span className="h-3 w-3 rounded-full bg-emerald-400 animate-ping" />
            <span className="text-sm font-bold text-white tracking-wide">
              庫門已開啟 · 列車自股道 0{selectedTrainIdx + 1} 出庫匯流對接正線出發中...
            </span>
          </div>
          <button
            type="button"
            onClick={onDepartureComplete}
            className="pointer-events-auto mt-3 flex items-center gap-1.5 text-xs text-slate-400 hover:text-white underline underline-offset-4"
          >
            <FastForward className="h-3.5 w-3.5" />
            <span>略過動畫直接前往駕駛室</span>
          </button>
        </div>
      )}
    </div>
  );
};
