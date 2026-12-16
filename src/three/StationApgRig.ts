import * as THREE from 'three';
import { RouteStationInstance, ActiveRoute } from '../data/taipeiMetroData';

export interface DetailedNpcRig {
  group: THREE.Group;
  mouthMesh?: THREE.Mesh;
  mouthBaseScaleY: number;
  leftArm?: THREE.Mesh;
  rightArm?: THREE.Mesh;
  isChatting: boolean;
  phaseOffset: number;
  role: 'board' | 'alight' | 'queue' | 'chat' | 'stroll';
  doorZ: number;
  sideSign: number;
  waitX: number;
  waitZ: number;
  exitX: number;
  exitZ: number;
}

export interface ApgDoorBay {
  group: THREE.Group;
  leafL: THREE.Mesh;
  leafR: THREE.Mesh;
  baseZL: number;
  baseZR: number;
  lampMesh: THREE.Mesh;
  lampMaterial: THREE.MeshBasicMaterial;
}

export interface DriverPlatformMonitorRig {
  group: THREE.Group;
  monitorMesh: THREE.Mesh;
  monitorTexture: THREE.CanvasTexture;
  safetyLoopLampMat: THREE.MeshBasicMaterial; // 【安全迴路燈】Green / Red
  psdAllClosedLampMat: THREE.MeshBasicMaterial; // 【月台門燈】Green / Blinking Amber
  carDoorsClosedLampMat: THREE.MeshBasicMaterial; // 【車廂門燈】Green / Blinking Amber
  departureSignalLampMat: THREE.MeshBasicMaterial;
  upperTestLampsMat: THREE.MeshBasicMaterial; // 月台門運轉測試箱 上 12 顆燈 (全閉時亮綠燈)
  lowerTestLampsMat: THREE.MeshBasicMaterial; // 月台門運轉測試箱 下 12 顆燈 (開啟時亮紅燈)
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  redraw: (
    doorStatusOrBool: 'CLOSED' | 'OPENING' | 'OPEN' | 'CLOSING' | boolean,
    isSafetyLoopOk: boolean,
    gateUnlocked: boolean,
    doorProgress?: number,
    elapsedSec?: number
  ) => void;
}

export interface StaffSecurityGateRig {
  group: THREE.Group;
  gateLeaf: THREE.Group;
  keypadMesh: THREE.Mesh;
}

/**
 * Procedural texture: Half-Height Platform Screen Gate (APG) Sliding Door Leaf
 * Faithfully mimics Taipei Metro warning signs (Photo 1, 4, 6, 8):
 * - Left Leaf: "小心月台間隙 Mind the platform gap" + train door gap illustration with red highlight circle
 * - Right Leaf: "關門時勿強行進出 Please stay clear of closing doors" + red slashed circle over person
 * - Both Leaves: The vertical "小心夾手 Mind your hands!" crying child sticker (Photo 1 & 4) on glass!
 */
export function createApgDoorTexture(leafType: 'left' | 'right' = 'left'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Clear glass background
  ctx.clearRect(0, 0, 384, 512);
  ctx.fillStyle = 'rgba(215, 238, 255, 0.20)';
  ctx.fillRect(8, 8, 368, 496);

  // Bottom stainless steel casing panel (from y = 290 to 512)
  const gradBase = ctx.createLinearGradient(0, 290, 0, 512);
  gradBase.addColorStop(0, '#CBD5E1');
  gradBase.addColorStop(0.5, '#E2E8F0');
  gradBase.addColorStop(1, '#94A3B8');
  ctx.fillStyle = gradBase;
  ctx.fillRect(8, 290, 368, 214);

  // Horizontal brushed grooves on stainless panel
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
  ctx.lineWidth = 1.5;
  for (let gy = 310; gy < 490; gy += 14) {
    ctx.beginPath();
    ctx.moveTo(16, gy);
    ctx.lineTo(368, gy);
    ctx.stroke();
  }

  // Dark vertical rubber weatherstripping / seal frame
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(8, 8, 20, 496); // left stile
  ctx.fillRect(356, 8, 20, 496); // right stile
  ctx.fillRect(8, 280, 368, 12); // transition rail

  // Top Prominent Bright Yellow Caution Warning Header Band (Photo 6 & 8)
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(24, 38, 336, 108);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(24, 38, 336, 108);

  if (leafType === 'left') {
    // Left leaf: "小心月台間隙" + train door gap illustration (Photo 6)
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 24px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('小心月台間隙', 36, 52);

    ctx.font = '700 13px sans-serif';
    ctx.fillText('Mind the platform gap', 36, 84);

    // Graphic on right side of yellow banner: Passenger stepping into train door with red circle at gap
    const gx = 252;
    const gy = 48;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.strokeRect(gx, gy, 94, 88);

    // Train doorway outline
    ctx.fillStyle = '#64748B';
    ctx.fillRect(gx + 46, gy + 8, 42, 72);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(gx + 50, gy + 14, 34, 60);

    // Stepping stickman figure
    ctx.fillStyle = '#0F172A';
    // Head
    ctx.beginPath();
    ctx.arc(gx + 26, gy + 24, 6.5, 0, Math.PI * 2);
    ctx.fill();
    // Body & stepping legs
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(gx + 26, gy + 30);
    ctx.lineTo(gx + 26, gy + 52);
    ctx.lineTo(gx + 54, gy + 66); // foot onto train
    ctx.moveTo(gx + 26, gy + 52);
    ctx.lineTo(gx + 14, gy + 70); // back leg on platform
    ctx.stroke();

    // Red warning circle highlighting the foot gap!
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(gx + 42, gy + 66, 14, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Right leaf: "關門時勿強行進出" + slashed closing doors icon (Photo 6)
    // Graphic on left side of banner
    const gx = 32;
    const gy = 48;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.strokeRect(gx, gy, 86, 88);

    // Two sliding doors
    ctx.fillStyle = '#475569';
    ctx.fillRect(gx + 6, gy + 10, 26, 68);
    ctx.fillRect(gx + 54, gy + 10, 26, 68);

    // Person in middle
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(gx + 43, gy + 26, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(gx + 43, gy + 32);
    ctx.lineTo(gx + 43, gy + 56);
    ctx.lineTo(gx + 34, gy + 72);
    ctx.moveTo(gx + 43, gy + 56);
    ctx.lineTo(gx + 52, gy + 72);
    ctx.stroke();

    // Red Prohibition Slash Circle (🚫)
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(gx + 43, gy + 45, 21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx + 28, gy + 30);
    ctx.lineTo(gx + 58, gy + 60);
    ctx.stroke();

    // Text on right side
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 23px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('關門時勿強行進出', 128, 52);

    ctx.font = '700 12px sans-serif';
    ctx.fillText('Please stay clear of closing doors', 128, 84);
  }

  // --- Vertical "小心夾手 Mind your hands!" Sticker on Glass (Photo 1 & 4 & 8) ---
  const stickerX = leafType === 'left' ? 275 : 30;
  const stickerY = 160;
  const stickerW = 78;
  const stickerH = 158;

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(stickerX, stickerY, stickerW, stickerH, 18);
  ctx.fill();
  ctx.stroke();
  ctx.clip();

  // Top black section
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(stickerX, stickerY, stickerW, 46);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 7px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('請家長留意小孩', stickerX + stickerW / 2, stickerY + 11);
  ctx.fillText('的手勿靠在門上', stickerX + stickerW / 2, stickerY + 20);
  ctx.fillText('避免夾傷。', stickerX + stickerW / 2, stickerY + 29);

  ctx.font = '600 4.5px sans-serif';
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText("Keep children's hands", stickerX + stickerW / 2, stickerY + 37);
  ctx.fillText('clear of the doors.', stickerX + stickerW / 2, stickerY + 43);

  // Middle section: Crying cartoon child face (Photo 1)
  const faceY = stickerY + 68;
  ctx.fillStyle = '#FED7AA'; // skin
  ctx.beginPath();
  ctx.arc(stickerX + stickerW / 2, faceY, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#EA580C';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Closed crying eyes (∧ ∧) & tears
  ctx.strokeStyle = '#431407';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(stickerX + stickerW / 2 - 6, faceY - 3, 3, Math.PI * 0.9, Math.PI * 1.9);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(stickerX + stickerW / 2 + 6, faceY - 3, 3, Math.PI * 1.1, Math.PI * 2.1);
  ctx.stroke();

  // Blue tears (💧)
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(stickerX + stickerW / 2 - 12, faceY - 2, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(stickerX + stickerW / 2 + 12, faceY - 2, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Wide open crying mouth
  ctx.fillStyle = '#EA580C';
  ctx.beginPath();
  ctx.arc(stickerX + stickerW / 2, faceY + 4, 6, 0, Math.PI);
  ctx.fill();

  // Orange Box: "小心夾手 / Mind your hands!"
  const boxY = stickerY + 90;
  ctx.fillStyle = '#EA580C';
  ctx.beginPath();
  ctx.roundRect(stickerX + 4, boxY, stickerW - 8, 26, 5);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 12px "Noto Sans TC", sans-serif';
  ctx.fillText('小心夾手', stickerX + stickerW / 2, boxY + 13);
  ctx.font = '700 6px sans-serif';
  ctx.fillText('Mind your hands!', stickerX + stickerW / 2, boxY + 22);

  // Bottom section: Yellow background with cartoon hand and red ">>" arrows (Photo 1)
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(stickerX, stickerY + 118, stickerW, 40);

  // Cartoon hand
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#431407';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(stickerX + 22, stickerY + 134, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hand fingers
  ctx.fillStyle = '#EA580C';
  ctx.fillRect(stickerX + 26, stickerY + 128, 14, 12);

  // Red chevron arrows ">>"
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(stickerX + 48, stickerY + 130);
  ctx.lineTo(stickerX + 54, stickerY + 135);
  ctx.lineTo(stickerX + 48, stickerY + 140);

  ctx.moveTo(stickerX + 56, stickerY + 130);
  ctx.lineTo(stickerX + 62, stickerY + 135);
  ctx.lineTo(stickerX + 56, stickerY + 140);
  ctx.stroke();

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural texture: APG Stanchion Pillar Signs (Photo 8: Blue Car Number square "車廂 6 Car 6" + Door Plaque)
 */
export function createApgPillarTexture(carNumber: number, doorNumber: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 128, 256);

  // Blue Square Car Number Sign (Photo 8: "車廂 6 Car 6")
  ctx.fillStyle = '#0070BD';
  ctx.beginPath();
  ctx.roundRect(8, 16, 112, 112, 10);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 24px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('車廂', 64, 48);

  ctx.font = '700 50px "Noto Sans TC", sans-serif';
  ctx.fillText(String(carNumber), 64, 95);

  ctx.font = '700 13px sans-serif';
  ctx.fillText(`Car ${carNumber}`, 64, 116);

  // Small White Door Plaque below (Photo 6: "07 號門 Platform Door 07")
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(14, 148, 100, 48, 6);
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 16px "Noto Sans TC", sans-serif';
  const doorStr = String(doorNumber).padStart(2, '0');
  ctx.fillText(`${doorStr} 號門`, 64, 172);

  ctx.font = '600 9px sans-serif';
  ctx.fillStyle = '#64748B';
  ctx.fillText(`DOOR ${doorStr}`, 64, 187);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural texture: Half-Height Fixed Gate Panel with Line Route Schematic Map (Image 3)
 */
export function createApgFixedTexture(lineColor: string, stationNameZh = '土城'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Clear glass top
  ctx.clearRect(0, 0, 512, 512);
  ctx.fillStyle = 'rgba(215, 238, 255, 0.20)';
  ctx.fillRect(10, 10, 492, 492);

  // Top line-color cap profile
  ctx.fillStyle = lineColor;
  ctx.fillRect(10, 10, 492, 38);

  // Stainless steel bottom panel
  const grad = ctx.createLinearGradient(0, 280, 0, 512);
  grad.addColorStop(0, '#CBD5E1');
  grad.addColorStop(0.5, '#F1F5F9');
  grad.addColorStop(1, '#94A3B8');
  ctx.fillStyle = grad;
  ctx.fillRect(10, 280, 492, 222);

  // Frame stiles
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(10, 10, 20, 492);
  ctx.fillRect(482, 10, 20, 492);
  ctx.fillRect(10, 270, 492, 14);

  // Route map diagram placard sticker on glass (as in Image 3 Tucheng station)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(36, 68, 440, 110);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 68, 440, 110);

  // Blue / Line route horizontal track line
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(56, 122);
  ctx.lineTo(456, 122);
  ctx.stroke();

  // Station dots along route
  for (let i = 0; i < 9; i++) {
    const sx = 72 + i * 44;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(sx, 122, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 16px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`路線運行圖 · ${stationNameZh}`, 256, 94);

  // Red circular caution sticker: 請勿倚靠 (Do not lean)
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(80, 230, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 12px sans-serif';
  ctx.fillText('禁止倚靠', 80, 234);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural texture: Under-platform Exhaust Grills (Image 1 "月台下排氣系統")
 */
export function createUnderPlatformExhaustTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Concrete dark background
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 512, 128);

  // Yellow dashed safety line along platform edge ("月台層結構")
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 8;
  ctx.setLineDash([24, 16]);
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.lineTo(512, 12);
  ctx.stroke();
  ctx.setLineDash([]);

  // Recessed rectangular ventilation exhaust grills ("月台下排氣系統")
  for (let i = 0; i < 2; i++) {
    const gx = 48 + i * 240;
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(gx, 34, 175, 68);
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, 34, 175, 68);

    // Grill horizontal slats
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 3;
    for (let sy = 44; sy < 96; sy += 10) {
      ctx.beginPath();
      ctx.moveTo(gx + 6, sy);
      ctx.lineTo(gx + 169, sy);
      ctx.stroke();
    }

    // Text label: 月台下排氣系統
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('月台下排氣系統', gx + 87, 118);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Procedural texture: Waiting Line Floor Tile (候車線與輪椅標示)
 */
export function createWaitingLineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, 256, 256);

  // Diagonal bright yellow waiting line chevron arrows
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(20, 20, 216, 28);
  ctx.fillRect(20, 208, 216, 28);

  ctx.fillStyle = '#1E293B';
  ctx.font = '700 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Waiting Line', 128, 128);

  // Tactile dots
  ctx.fillStyle = '#EAB308';
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.beginPath();
      ctx.arc(36 + c * 26, 68 + r * 26, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural texture: Driver Security Gate Placard (Image 2 - 禁止進入 / 違者最高可罰新台幣壹佰萬元)
 */
export function createSecurityGatePlacardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Clear frosted acrylic background
  ctx.fillStyle = 'rgba(241, 245, 249, 0.95)';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#0284C7';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 246);

  // Red No-Entry Circular Sign
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(128, 72, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(100, 66, 56, 12); // white horizontal bar

  // Warning text
  ctx.fillStyle = '#DC2626';
  ctx.font = '700 24px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('禁止進入', 128, 142);

  ctx.font = '700 13px sans-serif';
  ctx.fillText('NO ENTRY', 128, 162);

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 14px "Noto Sans TC", sans-serif';
  ctx.fillText('違者最高可罰新台幣', 128, 196);
  ctx.fillStyle = '#DC2626';
  ctx.font = '700 20px "Noto Sans TC", sans-serif';
  ctx.fillText('壹佰萬元', 128, 224);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural texture: Industrial APG Test & Operation Cabinet (月台門運轉測試箱 - Image 1)
 */
export function createApgTestPanelTexture(lineColor: string = '#0070BD'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Stainless steel / industrial enamel dark chassis
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, 512, 512);

  // Beveled border
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 500, 500);

  // Top header banner with Line Color
  ctx.fillStyle = lineColor;
  ctx.fillRect(16, 16, 480, 68);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 28px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('月台門運轉測試', 256, 54);
  ctx.font = '600 13px sans-serif';
  ctx.fillText('APG SYSTEM TEST & OPERATION PANEL', 256, 74);

  // 4 Rows of Status Indicator LEDs (as shown in user photo)
  const rows = [
    { label: 'PSL 迴路', color: '#22C55E' },
    { label: '月台門全閉', color: '#22C55E' },
    { label: '互鎖解除', color: '#F59E0B' },
    { label: '系統故障', color: '#EF4444' },
  ];

  ctx.font = '700 12px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'left';

  rows.forEach((r, rIdx) => {
    const ry = 118 + rIdx * 54;
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(r.label, 30, ry + 12);

    for (let c = 0; c < 12; c++) {
      const lx = 145 + c * 28;
      ctx.beginPath();
      ctx.arc(lx, ry + 8, 7, 0, Math.PI * 2);
      ctx.fillStyle = rIdx === 3 && c > 1 ? '#451A03' : r.color;
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Highlight
      ctx.beginPath();
      ctx.arc(lx - 2, ry + 6, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.fill();
    }
  });

  // Operating Key Switches & Push Buttons Area
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(24, 340, 464, 110);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 340, 464, 110);

  // Green OPEN Button
  ctx.beginPath();
  ctx.arc(90, 395, 26, 0, Math.PI * 2);
  ctx.fillStyle = '#22C55E';
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('開門', 90, 400);

  // Red CLOSE Button
  ctx.beginPath();
  ctx.arc(175, 395, 26, 0, Math.PI * 2);
  ctx.fillStyle = '#EF4444';
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('關門', 175, 400);

  // Rotary Key Switch
  ctx.beginPath();
  ctx.arc(275, 395, 22, 0, Math.PI * 2);
  ctx.fillStyle = '#64748B';
  ctx.fill();
  ctx.fillRect(271, 375, 8, 40);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 10px sans-serif';
  ctx.fillText('AUTO/MANUAL', 275, 435);

  // Large Emergency Mushroom Button
  ctx.beginPath();
  ctx.arc(410, 395, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#DC2626';
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 12px sans-serif';
  ctx.fillText('EMERGENCY', 410, 399);

  // Bottom Caution Zebra Hazard Stripes
  for (let s = 0; s < 512; s += 32) {
    ctx.fillStyle = s % 64 === 0 ? '#FACC15' : '#0F172A';
    ctx.beginPath();
    ctx.moveTo(s, 470);
    ctx.lineTo(s + 32, 470);
    ctx.lineTo(s + 16, 502);
    ctx.lineTo(s - 16, 502);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural texture: 3D Platform Driver 4-Split CCTV Monitor Screen with REAL perspective camera feeds
 */
export function createPlatformMonitorTexture(
  stationNameZh: string
): {
  texture: THREE.CanvasTexture;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  redraw: (
    doorStatus: 'CLOSED' | 'OPENING' | 'OPEN' | 'CLOSING' | boolean,
    isSafetyLoopOk: boolean,
    gateUnlocked: boolean,
    doorProgress?: number,
    elapsedSec?: number
  ) => void;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  const ctx = canvas.getContext('2d')!;

  const renderFrame = (
    doorStatusOrBool: 'CLOSED' | 'OPENING' | 'OPEN' | 'CLOSING' | boolean,
    isSafetyLoopOk: boolean,
    gateUnlocked: boolean,
    doorProgress: number = 0,
    elapsedSec: number = 0
  ) => {
    const isDoorsOpen = typeof doorStatusOrBool === 'boolean'
      ? doorStatusOrBool
      : doorStatusOrBool !== 'CLOSED';
    const isClosing = typeof doorStatusOrBool === 'string' && doorStatusOrBool === 'CLOSING';
    const effectiveProg = doorProgress > 0 ? doorProgress : (isDoorsOpen ? 1.0 : 0);

    // Outer monitor bezel
    ctx.fillStyle = '#050B14';
    ctx.fillRect(0, 0, 512, 288);

    // ==========================================
    // CAM-01: 後方車門線與間隙 (PLATFORM DOOR LINE & LIVE PASSENGERS)
    // ==========================================
    const renderCam01 = (x: number, y: number, w: number, h: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();

      // Station tunnel/ceiling perspective
      ctx.fillStyle = '#0B1120';
      ctx.fillRect(x, y, w, h);

      // Fluorescent ceiling lights receding into distance
      for (let i = 0; i < 6; i++) {
        const lx = x + 155 - i * 15;
        const ly = y + 10 + i * 5;
        const lw = 26 - i * 3.2;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.fillRect(lx, ly, lw, 3);
      }

      // Train car body on the left receding into vanishing point
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(x + 10, y + 12);
      ctx.lineTo(x + 105, y + 42);
      ctx.lineTo(x + 105, y + h);
      ctx.lineTo(x + 10, y + h);
      ctx.closePath();
      ctx.fill();

      // Train line color accent stripe (blue/red)
      ctx.fillStyle = '#0284C7';
      ctx.beginPath();
      ctx.moveTo(x + 10, y + 38);
      ctx.lineTo(x + 105, y + 54);
      ctx.lineTo(x + 105, y + 60);
      ctx.lineTo(x + 10, y + 44);
      ctx.closePath();
      ctx.fill();

      // 3 Train door bays along the side with real animated sliding door leaves
      const doorOpenings = [
        { x0: 20, x1: 44, yTop: 45, idx: 0 },
        { x0: 54, x1: 74, yTop: 52, idx: 1 },
        { x0: 82, x1: 96, yTop: 58, idx: 2 },
      ];

      doorOpenings.forEach(({ x0, x1, yTop, idx }) => {
        const doorW = x1 - x0;
        const openGap = doorW * effectiveProg;
        const halfLeafW = doorW * 0.5;

        // Interior illumination behind doors
        ctx.fillStyle = effectiveProg > 0.05 ? '#FEF08A' : '#1E293B';
        ctx.fillRect(x + x0, y + yTop, doorW, h - yTop);

        // Warm interior glow
        if (effectiveProg > 0.1) {
          const warmGrad = ctx.createLinearGradient(x + x0, y + yTop, x + x1, y + yTop);
          warmGrad.addColorStop(0, 'rgba(254, 240, 138, 0.9)');
          warmGrad.addColorStop(1, 'rgba(253, 224, 71, 0.55)');
          ctx.fillStyle = warmGrad;
          ctx.fillRect(x + x0, y + yTop, doorW, h - yTop);

          // Interior passenger silhouettes inside train
          ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
          ctx.fillRect(x + x0 + 4, y + yTop + 8, 4, 18);
          ctx.fillRect(x + x0 + 12, y + yTop + 10, 4, 16);
        }

        // Left sliding door leaf
        const leafLX = x0 - (openGap * 0.48);
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(x + leafLX, y + yTop, halfLeafW, h - yTop);
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(x + leafLX + 2, y + yTop + 6, Math.max(1, halfLeafW - 4), 14);

        // Right sliding door leaf
        const leafRX = x0 + halfLeafW + (openGap * 0.48);
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(x + leafRX, y + yTop, halfLeafW, h - yTop);
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(x + leafRX + 2, y + yTop + 6, Math.max(1, halfLeafW - 4), 14);

        // Visible live passenger boarding & alighting dynamics in CAM-01
        if (effectiveProg > 0.3) {
          const walkPhase = elapsedSec * 6 + idx * 1.8;
          const legSwing = Math.sin(walkPhase) * 3;
          const bobY = Math.abs(Math.sin(walkPhase * 2)) * 2;

          // Alighting passenger stepping OUT from doorway onto platform
          const alightProg = (Math.sin(elapsedSec * 2.2 + idx) + 1) * 0.5; // 0..1
          const paxOutX = x0 + 4 + alightProg * 24;
          const paxOutY = yTop + 12 + bobY + alightProg * 6;

          // Head
          ctx.fillStyle = '#FED7AA';
          ctx.beginPath();
          ctx.arc(x + paxOutX + 3, y + paxOutY - 5, 2.8, 0, Math.PI * 2);
          ctx.fill();
          // Torso (clothing color)
          ctx.fillStyle = idx === 0 ? '#38BDF8' : idx === 1 ? '#F43F5E' : '#10B981';
          ctx.fillRect(x + paxOutX, y + paxOutY - 2, 6, 12);
          // Moving legs
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(x + paxOutX + 1 + legSwing, y + paxOutY + 10, 2, 8);
          ctx.fillRect(x + paxOutX + 3 - legSwing, y + paxOutY + 10, 2, 8);

          // Boarding passenger stepping IN from platform to train door
          const boardProg = (Math.cos(elapsedSec * 2.5 + idx * 2) + 1) * 0.5;
          const paxInX = x0 + 26 - boardProg * 20;
          const paxInY = yTop + 14 + bobY;

          ctx.fillStyle = '#FED7AA';
          ctx.beginPath();
          ctx.arc(x + paxInX + 3, y + paxInY - 5, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = idx === 0 ? '#A855F7' : '#F59E0B';
          ctx.fillRect(x + paxInX, y + paxInY - 2, 6, 12);
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(x + paxInX + 1 - legSwing, y + paxInY + 10, 2, 8);
          ctx.fillRect(x + paxInX + 3 + legSwing, y + paxInY + 10, 2, 8);
        }
      });

      // Platform floor deck in perspective
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(x + 105, y + 42);
      ctx.lineTo(x + w, y + 25);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + 105, y + h);
      ctx.closePath();
      ctx.fill();

      // Bright yellow tactile safety line along edge
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x + 112, y + 44);
      ctx.lineTo(x + 112, y + h);
      ctx.stroke();

      // Tactile dots
      ctx.fillStyle = '#EAB308';
      for (let dotY = y + 48; dotY < y + h; dotY += 12) {
        ctx.beginPath();
        ctx.arc(x + 118, dotY, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Waiting passengers on platform behind yellow line
      const queuePax = [
        { qx: 132, qy: 52, col: '#38BDF8' },
        { qx: 155, qy: 65, col: '#FB7185' },
        { qx: 182, qy: 78, col: '#34D399' },
        { qx: 212, qy: 88, col: '#FBBF24' },
      ];
      queuePax.forEach(({ qx, qy, col }) => {
        // Head
        ctx.fillStyle = '#FED7AA';
        ctx.beginPath();
        ctx.arc(x + qx, y + qy, 3, 0, Math.PI * 2);
        ctx.fill();
        // Body
        ctx.fillStyle = col;
        ctx.fillRect(x + qx - 3, y + qy + 3, 6, 11);
        // Legs
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(x + qx - 2, y + qy + 14, 2, 8);
        ctx.fillRect(x + qx + 1, y + qy + 14, 2, 8);
      });

      ctx.restore();
    };

    // ==========================================
    // CAM-02: 月台候車客流 (WAITING PASSENGERS & APG GATES)
    // ==========================================
    const renderCam02 = (x: number, y: number, w: number, h: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();

      // Platform concourse floor
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(x, y, w, h);

      // Floor tile perspective grid
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      for (let tx = x + 20; tx < x + w; tx += 35) {
        ctx.beginPath();
        ctx.moveTo(tx, y);
        ctx.lineTo(tx, y + h);
        ctx.stroke();
      }
      for (let ty = y + 20; ty < y + h; ty += 22) {
        ctx.beginPath();
        ctx.moveTo(x, ty);
        ctx.lineTo(x + w, ty);
        ctx.stroke();
      }

      // Glass APG barriers on right side
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.fillRect(x + w - 48, y + 15, 42, h - 25);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + w - 48, y + 15, 42, h - 25);

      // APG Door leaf indicator in CAM-02
      if (effectiveProg > 0.05) {
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(x + w - 42, y + 16, 30, 4);
      } else {
        ctx.fillStyle = '#22C55E';
        ctx.fillRect(x + w - 42, y + 16, 30, 4);
      }

      // Moving & waiting passengers (with live walking animation!)
      const paxWalkPhase = elapsedSec * 5.0;
      const walkShift = isDoorsOpen ? Math.sin(paxWalkPhase) * 12 : 0;

      const passengers = [
        { px: 38 + (isDoorsOpen ? walkShift : 0), py: 42, col: '#0284C7', moving: isDoorsOpen },
        { px: 85 - (isDoorsOpen ? walkShift * 0.8 : 0), py: 50, col: '#D97706', moving: isDoorsOpen },
        { px: 130 + (isDoorsOpen ? walkShift * 0.6 : 0), py: 38, col: '#059669', moving: isDoorsOpen },
        { px: 168 - (isDoorsOpen ? walkShift : 0), py: 54, col: '#7C3AED', moving: isDoorsOpen },
        { px: 195, py: 62, col: '#EC4899', moving: false },
      ];

      passengers.forEach(({ px, py, col, moving }) => {
        const legAnim = moving ? Math.sin(elapsedSec * 8 + px) * 2.5 : 0;
        // Head
        ctx.fillStyle = '#FBD38D';
        ctx.beginPath();
        ctx.arc(x + px, y + py, 5, 0, Math.PI * 2);
        ctx.fill();
        // Body / Jacket
        ctx.fillStyle = col;
        ctx.fillRect(x + px - 5, y + py + 5, 10, 18);
        // Legs (animated stride when moving)
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(x + px - 4 + legAnim, y + py + 23, 3, 14);
        ctx.fillRect(x + px + 1 - legAnim, y + py + 23, 3, 14);
      });

      // Hanging station sign
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(x + 70, y + 6, 80, 18);
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 70, y + 6, 80, 18);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 9px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(stationNameZh, x + 110, y + 19);

      ctx.restore();
    };

    // ==========================================
    // CAM-03: 端牆門管制區 (END WALL SAFETY GATE AREA)
    // ==========================================
    const renderCam03 = (x: number, y: number, w: number, h: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();

      ctx.fillStyle = '#0F172A';
      ctx.fillRect(x, y, w, h);

      // Floor apron with hazard markings
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 10, y + 30, w - 20, h - 35);

      // Yellow/Black diagonal safety stripes
      for (let s = x + 15; s < x + w - 15; s += 24) {
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(s, y + h - 18, 12, 12);
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(s + 12, y + h - 18, 12, 12);
      }

      // End Wall Gate representation
      const gateX = x + 75;
      const gateY = y + 25;
      const gateW = 68;
      const gateH = 65;

      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 4;
      ctx.strokeRect(gateX, gateY, gateW, gateH);

      // Gate leaf state
      if (gateUnlocked) {
        // Opened 90 degrees outward
        ctx.fillStyle = 'rgba(34, 197, 94, 0.35)';
        ctx.fillRect(gateX, gateY, gateW, gateH);
        ctx.fillStyle = '#22C55E';
        ctx.font = '700 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('OPEN 90°', gateX + gateW / 2, gateY + 36);
        ctx.font = '600 8px sans-serif';
        ctx.fillText('端牆門已旋轉解鎖', gateX + gateW / 2, gateY + 50);
      } else {
        // Closed with warning placard
        ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
        ctx.fillRect(gateX, gateY, gateW, gateH);
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(gateX + gateW / 2, gateY + 28, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(gateX + gateW / 2 - 9, gateY + 26, 18, 4);
        ctx.font = '700 8px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('禁止進入', gateX + gateW / 2, gateY + 54);
      }

      // Test control cabinet representation on right
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 165, y + 36, 48, 52);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 165, y + 36, 48, 52);
      ctx.fillStyle = '#F59E0B';
      ctx.font = '700 7px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('運轉測試', x + 189, y + 46);

      ctx.restore();
    };

    // ==========================================
    // CAM-04: 出發閉塞號誌與前方軌道 (FORWARD TRACK & SIGNAL)
    // ==========================================
    const renderCam04 = (x: number, y: number, w: number, h: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();

      // Dark tunnel mouth
      ctx.fillStyle = '#020617';
      ctx.fillRect(x, y, w, h);

      // Tunnel arch opening in distance
      ctx.fillStyle = '#0B1120';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + 48, 38, Math.PI, 0, false);
      ctx.lineTo(x + w / 2 + 38, y + h);
      ctx.lineTo(x + w / 2 - 38, y + h);
      ctx.closePath();
      ctx.fill();

      // Twin steel rails receding into tunnel
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2.5;
      // Left rail
      ctx.beginPath();
      ctx.moveTo(x + 60, y + h);
      ctx.lineTo(x + w / 2 - 12, y + 54);
      ctx.stroke();
      // Right rail
      ctx.beginPath();
      ctx.moveTo(x + w - 60, y + h);
      ctx.lineTo(x + w / 2 + 12, y + 54);
      ctx.stroke();

      // 3rd power rail with yellow guard cover
      ctx.strokeStyle = '#EAB308';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 40, y + h);
      ctx.lineTo(x + w / 2 - 20, y + 56);
      ctx.stroke();

      // Departure Signal Mast
      const sigX = x + w - 50;
      const sigY = y + 26;
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(sigX - 7, sigY, 14, 46);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sigX - 7, sigY, 14, 46);

      // Top green lamp (when safety loop ok)
      ctx.beginPath();
      ctx.arc(sigX, sigY + 14, 5, 0, Math.PI * 2);
      ctx.fillStyle = isSafetyLoopOk ? '#22C55E' : '#14532D';
      ctx.fill();

      // Bottom red lamp
      ctx.beginPath();
      ctx.arc(sigX, sigY + 32, 5, 0, Math.PI * 2);
      ctx.fillStyle = isSafetyLoopOk ? '#7F1D1D' : '#EF4444';
      ctx.fill();

      ctx.restore();
    };

    // Generic OSD Border & Header for Each Window
    const drawOsdHeader = (
      x: number,
      y: number,
      w: number,
      h: number,
      camId: string,
      label: string,
      statusMsg: string,
      statusCol: string
    ) => {
      // Top title bar
      ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.fillRect(x, y, w, 18);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, w, h);

      ctx.fillStyle = '#38BDF8';
      ctx.font = '700 9px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(camId, x + 5, y + 13);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = '600 8.5px "Noto Sans TC", sans-serif';
      ctx.fillText(label, x + 50, y + 13);

      // Bottom status bar
      ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.fillRect(x, y + h - 16, w, 16);
      ctx.fillStyle = statusCol;
      ctx.font = '700 8.5px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(statusMsg, x + w / 2, y + h - 4);
    };

    // Render 4 Cameras
    // Top-Left: CAM-01
    renderCam01(2, 28, 252, 112);
    drawOsdHeader(
      2,
      28,
      252,
      112,
      'CAM-01',
      '後方車門線與間隙',
      isDoorsOpen
        ? (isClosing ? '⚠️ 關門中 · 旅客注意間隙' : '⚠️ 旅客上下車中 · 監視間隙')
        : '🟢 車門全閉 · 間隙清空',
      isDoorsOpen ? '#FBBF24' : '#4ADE80'
    );

    // Top-Right: CAM-02
    renderCam02(258, 28, 252, 112);
    drawOsdHeader(
      258,
      28,
      252,
      112,
      'CAM-02',
      '月台候車客流',
      isDoorsOpen ? '乘降客流移動中...' : '🟢 月台警戒線內正常',
      isDoorsOpen ? '#FBBF24' : '#38BDF8'
    );

    // Bottom-Left: CAM-03
    renderCam03(2, 144, 252, 112);
    drawOsdHeader(
      2,
      144,
      252,
      112,
      'CAM-03',
      '月台端牆管制門',
      gateUnlocked ? '🟢 門鎖開啟 (90°)' : '🔴 門鎖安全閉鎖',
      gateUnlocked ? '#4ADE80' : '#EF4444'
    );

    // Bottom-Right: CAM-04
    renderCam04(258, 144, 252, 112);
    drawOsdHeader(
      258,
      144,
      252,
      112,
      'CAM-04',
      '出發號誌與前方閉塞',
      isSafetyLoopOk ? '🟢 出發閉塞綠燈 · 准予發車' : '🔴 安全迴路中斷 · 動力切斷',
      isSafetyLoopOk ? '#4ADE80' : '#EF4444'
    );

    // Master Header Bar
    ctx.fillStyle = '#0B132B';
    ctx.fillRect(0, 0, 512, 26);
    ctx.fillStyle = '#38BDF8';
    ctx.font = '700 12px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`CCTV 4-SPLIT · ${stationNameZh} 月台端部即時視訊監視`, 10, 18);

    ctx.fillStyle = '#4ADE80';
    ctx.font = '700 10px monospace';
    ctx.textAlign = 'right';
    ctx.fillText('LIVE 60FPS ● REC', 502, 18);

    // Master Footer Bar
    ctx.fillStyle = '#0B132B';
    ctx.fillRect(0, 260, 512, 28);
    ctx.fillStyle = isSafetyLoopOk ? '#4ADE80' : '#FBBF24';
    ctx.font = '700 11px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      isSafetyLoopOk
        ? '✓ 旅客上下車完畢 · 安全迴路綠燈 · 動力鎖定已解除'
        : '⚠️ 旅客上下車中 · 確認月台門/車門全閉轉綠燈後發車',
      256,
      278
    );
  };

  renderFrame('CLOSED', true, false, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const redraw = (
    doorStatusOrBool: 'CLOSED' | 'OPENING' | 'OPEN' | 'CLOSING' | boolean,
    isSafetyLoopOk: boolean,
    gateUnlocked: boolean,
    doorProgress: number = 0,
    elapsedSec: number = 0
  ) => {
    renderFrame(doorStatusOrBool, isSafetyLoopOk, gateUnlocked, doorProgress, elapsedSec);
    texture.needsUpdate = true;
  };

  return { texture, canvas, ctx, redraw };
}

export function buildDetailedNpcMesh(
  disposables: Array<{ dispose: () => void }>,
  indexOrStyle: number | 'ponytail' | 'twintails' | 'bangs' | 'short' = 0,
  isChatting = false
): DetailedNpcRig {
  const styles: Array<'ponytail' | 'twintails' | 'bangs' | 'short'> = [
    'ponytail',
    'twintails',
    'bangs',
    'short',
  ];
  const outfitPalette = [0x1E3A8A, 0x0F766E, 0x991B1B, 0x334155, 0xB45309, 0x4338CA];
  const pantsPalette = [0x1E293B, 0x334155, 0x475569, 0x0F172A];
  const hairPalette = [0x171717, 0x451A03, 0x78350F, 0x1E1E1E];

  const seed = typeof indexOrStyle === 'number' ? indexOrStyle : 0;
  const hairStyle =
    typeof indexOrStyle === 'string'
      ? indexOrStyle
      : styles[Math.abs(seed) % styles.length];
  const outfitHex = outfitPalette[Math.abs(seed) % outfitPalette.length];
  const pantsHex = pantsPalette[Math.abs(seed) % pantsPalette.length];
  const hairHex = hairPalette[Math.abs(seed) % hairPalette.length];

  const group = new THREE.Group();

  // Materials
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xFBD38D });
  const hairMat = new THREE.MeshLambertMaterial({ color: hairHex });
  const outfitMat = new THREE.MeshLambertMaterial({ color: outfitHex });
  const pantsMat = new THREE.MeshLambertMaterial({ color: pantsHex });
  const shoeMat = new THREE.MeshLambertMaterial({ color: 0x1E293B });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0F172A });
  const mouthMat = new THREE.MeshBasicMaterial({ color: 0xBE123C });
  disposables.push(skinMat, hairMat, outfitMat, pantsMat, shoeMat, eyeMat, mouthMat);

  // 1. Head
  const headGeo = new THREE.SphereGeometry(0.13, 10, 10);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.set(0, 1.25, 0);
  group.add(head);
  disposables.push(headGeo);

  // Ears
  const earGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.015, 8);
  disposables.push(earGeo);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.13, 1.25, 0);
  earL.rotation.z = Math.PI / 2;
  group.add(earL);

  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(0.13, 1.25, 0);
  earR.rotation.z = -Math.PI / 2;
  group.add(earR);

  // Eyes
  const eyeGeo = new THREE.SphereGeometry(0.02, 6, 6);
  disposables.push(eyeGeo);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.045, 1.27, 0.115);
  group.add(eyeL);

  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.045, 1.27, 0.115);
  group.add(eyeR);

  // Mouth (animated when chatting!)
  const mouthGeo = new THREE.BoxGeometry(0.042, 0.018, 0.01);
  disposables.push(mouthGeo);
  const mouth = new THREE.Mesh(mouthGeo, mouthMat);
  mouth.position.set(0, 1.19, 0.125);
  group.add(mouth);

  // 2. Hair styles
  const hairCapGeo = new THREE.SphereGeometry(0.138, 10, 10, 0, Math.PI * 2, 0, Math.PI * 0.6);
  disposables.push(hairCapGeo);
  const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
  hairCap.position.set(0, 1.27, 0);
  group.add(hairCap);

  if (hairStyle === 'ponytail') {
    const tailGeo = new THREE.CylinderGeometry(0.038, 0.015, 0.32, 8);
    disposables.push(tailGeo);
    const tail = new THREE.Mesh(tailGeo, hairMat);
    tail.position.set(0, 1.22, -0.15);
    tail.rotation.x = 0.45;
    group.add(tail);
  } else if (hairStyle === 'twintails') {
    const pigtailGeo = new THREE.CylinderGeometry(0.025, 0.012, 0.28, 8);
    disposables.push(pigtailGeo);
    const ptL = new THREE.Mesh(pigtailGeo, hairMat);
    ptL.position.set(-0.13, 1.18, -0.04);
    ptL.rotation.z = 0.35;
    group.add(ptL);

    const ptR = new THREE.Mesh(pigtailGeo, hairMat);
    ptR.position.set(0.13, 1.18, -0.04);
    ptR.rotation.z = -0.35;
    group.add(ptR);
  } else if (hairStyle === 'bangs') {
    const bangsGeo = new THREE.BoxGeometry(0.14, 0.06, 0.05);
    disposables.push(bangsGeo);
    const bangs = new THREE.Mesh(bangsGeo, hairMat);
    bangs.position.set(0, 1.34, 0.11);
    group.add(bangs);
  }

  // 3. Torso / Shirt / Jacket
  const torsoGeo = new THREE.BoxGeometry(0.32, 0.44, 0.2);
  disposables.push(torsoGeo);
  const torso = new THREE.Mesh(torsoGeo, outfitMat);
  torso.position.set(0, 0.88, 0);
  group.add(torso);

  // Collar
  const collarGeo = new THREE.BoxGeometry(0.16, 0.04, 0.08);
  disposables.push(collarGeo);
  const collar = new THREE.Mesh(collarGeo, skinMat);
  collar.position.set(0, 1.11, 0.07);
  group.add(collar);

  // 4. Arms
  const armGeo = new THREE.CapsuleGeometry(0.045, 0.28, 4, 6);
  disposables.push(armGeo);
  const armL = new THREE.Mesh(armGeo, outfitMat);
  armL.position.set(-0.21, 0.84, isChatting ? 0.06 : 0);
  armL.rotation.x = isChatting ? -0.35 : 0;
  group.add(armL);

  const armR = new THREE.Mesh(armGeo, outfitMat);
  armR.position.set(0.21, 0.84, isChatting ? 0.08 : 0);
  armR.rotation.x = isChatting ? -0.45 : 0;
  group.add(armR);

  // 5. Legs & Pants
  const legGeo = new THREE.CapsuleGeometry(0.06, 0.42, 4, 6);
  disposables.push(legGeo);
  const legL = new THREE.Mesh(legGeo, pantsMat);
  legL.position.set(-0.085, 0.42, 0);
  group.add(legL);

  const legR = new THREE.Mesh(legGeo, pantsMat);
  legR.position.set(0.085, 0.42, 0);
  group.add(legR);

  // 6. Shoes
  const shoeGeo = new THREE.BoxGeometry(0.09, 0.07, 0.16);
  disposables.push(shoeGeo);
  const shoeL = new THREE.Mesh(shoeGeo, shoeMat);
  shoeL.position.set(-0.085, 0.035, 0.025);
  group.add(shoeL);

  const shoeR = new THREE.Mesh(shoeGeo, shoeMat);
  shoeR.position.set(0.085, 0.035, 0.025);
  group.add(shoeR);

  return {
    group,
    mouthMesh: mouth,
    mouthBaseScaleY: 1.0,
    leftArm: armL,
    rightArm: armR,
    isChatting,
    phaseOffset: Math.random() * Math.PI * 2,
    role: isChatting ? 'chat' : 'queue',
    doorZ: 0,
    sideSign: 1,
    waitX: 0,
    waitZ: 0,
    exitX: 0,
    exitZ: 0,
  };
}

/**
 * Builds 3D Platform Driver CCTV Monitor + Wall Indicator Panel + Staff Security Gate (Image 2)
 */
/**
 * Procedural texture: Indicator Plaque Labels (安全迴路、月台門、車廂門、出發號誌)
 */
export function createIndicatorLabelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 256, 512);

  const labels = [
    { zh: '安全迴路', en: 'SAFETY LOOP', y: 64 },
    { zh: '月台門', en: 'APG / PSD', y: 184 },
    { zh: '車廂門', en: 'CAR DOORS', y: 304 },
    { zh: '出發號誌', en: 'DEPART SIGNAL', y: 424 },
  ];

  ctx.textAlign = 'center';
  labels.forEach(({ zh, en, y }) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 32px "Noto Sans TC", sans-serif';
    ctx.fillText(zh, 128, y);
    ctx.fillStyle = '#38BDF8';
    ctx.font = '700 16px monospace';
    ctx.fillText(en, 128, y + 28);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds 3D Platform Driver CCTV Monitor + Wall Indicator Panel + Staff Security Gate (Image 2 & Image 1)
 */
export function buildDriverMonitorAndIndicatorPanel(
  station: RouteStationInstance,
  sideSign: number,
  disposables: Array<{ dispose: () => void }>,
  lineColor: string = '#0070BD'
): {
  rig: DriverPlatformMonitorRig;
  gateRig: StaffSecurityGateRig;
} {
  const group = new THREE.Group();

  // Position at front of platform facing the stopped driver's window (z ≈ -1.5)
  const px = sideSign * 2.35;
  const pz = -1.5;
  group.position.set(px, 1.05, pz);
  group.rotation.y = sideSign === -1 ? Math.PI * 0.45 : -Math.PI * 0.45;

  // 1. Heavy-duty Steel Stanchion Post (Height 2.15m: cleanly clears 4.75m ceiling conduits with >1.5m clearance)
  const postGeo = new THREE.BoxGeometry(0.18, 2.15, 0.18);
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.28,
    metalness: 0.75,
  });
  disposables.push(postGeo, steelMat);
  const post = new THREE.Mesh(postGeo, steelMat);
  post.position.set(0, 1.075, 0);
  group.add(post);

  // Cantilever mounting bracket holding monitor securely below ceiling
  const armGeo = new THREE.BoxGeometry(0.12, 0.12, 0.38);
  disposables.push(armGeo);
  const arm = new THREE.Mesh(armGeo, steelMat);
  arm.position.set(0, 1.65, 0.18);
  group.add(arm);

  // 2. Suspended 42-inch Multi-split CCTV Monitor Screen
  // Monitor size: 1.18m wide x 0.70m high, positioned at y = 1.65 (world height = 2.70m, directly in driver line of sight)
  const monitorData = createPlatformMonitorTexture(station.nameZh);
  const screenMat = new THREE.MeshBasicMaterial({
    map: monitorData.texture,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x0F172A,
    roughness: 0.4,
    metalness: 0.6,
  });
  disposables.push(monitorData.texture, screenMat, bezelMat);

  const bezelGeo = new THREE.BoxGeometry(1.18, 0.70, 0.06);
  const screenGeo = new THREE.PlaneGeometry(1.12, 0.64);
  disposables.push(bezelGeo, screenGeo);

  const monitorGroup = new THREE.Group();
  monitorGroup.position.set(0, 1.65, 0.36);

  const bezel = new THREE.Mesh(bezelGeo, bezelMat);
  monitorGroup.add(bezel);

  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.set(0, 0, 0.035);
  monitorGroup.add(screen);
  group.add(monitorGroup);

  // 3. Wall Signal Indicator Panel with Status Lamps & Bilingual Plaques (positioned cleanly on stanchion at y = 0.85)
  const indBoxGeo = new THREE.BoxGeometry(0.78, 0.95, 0.12);
  const indBoxMat = new THREE.MeshStandardMaterial({
    color: 0x0F172A,
    roughness: 0.35,
    metalness: 0.65,
  });
  disposables.push(indBoxGeo, indBoxMat);
  const indBox = new THREE.Mesh(indBoxGeo, indBoxMat);
  indBox.position.set(0.14, 0.85, 0.12);
  group.add(indBox);

  // Colored Indicator Lamps
  const lampLensGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16);
  disposables.push(lampLensGeo);

  // 1) 【安全迴路燈 (Safety Loop)】: All closed -> Green 🟢; Any open/unconfirmed -> Red 🔴
  const safetyLoopLampMat = new THREE.MeshBasicMaterial({ color: 0x22C55E });
  const lampSafetyLoop = new THREE.Mesh(lampLensGeo, safetyLoopLampMat);
  lampSafetyLoop.position.set(-0.20, 1.15, 0.19);
  lampSafetyLoop.rotation.x = Math.PI / 2;
  group.add(lampSafetyLoop);

  // 2) 【月台門燈 (APG/PSD)】: All closed -> Green 🟢; Open/moving -> Blinking Amber 🟡; Skip Station -> Blinking Amber 🟡
  const psdClosedLampMat = new THREE.MeshBasicMaterial({ color: 0x22C55E });
  const lampPsd = new THREE.Mesh(lampLensGeo, psdClosedLampMat);
  lampPsd.position.set(-0.20, 0.95, 0.19);
  lampPsd.rotation.x = Math.PI / 2;
  group.add(lampPsd);

  // 3) 【車廂門燈 (Car Doors)】: All closed -> Green 🟢; Open/moving -> Blinking Amber 🟡
  const carDoorsClosedLampMat = new THREE.MeshBasicMaterial({ color: 0x22C55E });
  const lampDoors = new THREE.Mesh(lampLensGeo, carDoorsClosedLampMat);
  lampDoors.position.set(-0.20, 0.75, 0.19);
  lampDoors.rotation.x = Math.PI / 2;
  group.add(lampDoors);

  // 4) Departure Aspect Green Signal
  const departureSignalLampMat = new THREE.MeshBasicMaterial({ color: 0x22C55E });
  const lampDepart = new THREE.Mesh(lampLensGeo, departureSignalLampMat);
  lampDepart.position.set(-0.20, 0.55, 0.19);
  lampDepart.rotation.x = Math.PI / 2;
  group.add(lampDepart);

  // Engraved Bilingual Nameplate Plaque directly beside lamps
  const labelTex = createIndicatorLabelTexture();
  const labelMat = new THREE.MeshBasicMaterial({
    map: labelTex,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  disposables.push(labelTex, labelMat);
  const labelGeo = new THREE.PlaneGeometry(0.44, 0.86);
  disposables.push(labelGeo);
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.position.set(0.16, 0.85, 0.19);
  group.add(labelMesh);

  disposables.push(safetyLoopLampMat, psdClosedLampMat, carDoorsClosedLampMat, departureSignalLampMat);

  // 4. End Wall Security Barrier Gate & Dedicated Inspection Space (端牆門與指差確認獨立空間)
  const gateGroup = new THREE.Group();
  // Situated at z = 3.2 on platform deck across walkway, NOT sticking into track gap!
  gateGroup.position.set(sideSign * 2.15, 1.05, 3.2);

  // Floor Deck Apron for the Driver Berth / Isolation Zone
  const deckGeo = new THREE.BoxGeometry(2.1, 0.35, 5.0);
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.8,
    metalness: 0.1,
  });
  disposables.push(deckGeo, deckMat);
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.position.set(sideSign * 0.95, -0.175, -1.2);
  gateGroup.add(deckMesh);

  // Gate pivot post on inner platform edge
  const gatePostGeo = new THREE.BoxGeometry(0.14, 1.85, 0.14);
  const gatePost = new THREE.Mesh(gatePostGeo, steelMat);
  gatePost.position.set(0, 0.92, 0);
  gateGroup.add(gatePost);
  disposables.push(gatePostGeo);

  // Swinging gate leaf (pivots outward 90° into isolation space along walkway)
  const gateLeaf = new THREE.Group();
  gateLeaf.position.set(0, 0.92, 0);

  // Line-colored frame and top header cap!
  const gateFrameGeo = new THREE.BoxGeometry(0.06, 1.45, 1.25);
  const gateFrameMat = new THREE.MeshStandardMaterial({
    color: lineColor,
    roughness: 0.3,
    metalness: 0.6,
  });
  const gateFrame = new THREE.Mesh(gateFrameGeo, gateFrameMat);
  gateFrame.position.set(sideSign * 0.625, 0, 0);
  gateLeaf.add(gateFrame);

  // Top Line-Colored Accent Cap (matching photo red/line cap!)
  const gateCapGeo = new THREE.BoxGeometry(0.10, 0.08, 1.35);
  const gateCapMat = new THREE.MeshStandardMaterial({
    color: lineColor,
    roughness: 0.2,
    metalness: 0.5,
  });
  disposables.push(gateCapGeo, gateCapMat);
  const gateCap = new THREE.Mesh(gateCapGeo, gateCapMat);
  gateCap.position.set(sideSign * 0.625, 0.74, 0);
  gateLeaf.add(gateCap);

  // Placard with "禁止進入 / 違者最高可罰新台幣壹佰萬元" (Image 2)
  const placardTex = createSecurityGatePlacardTexture();
  const placardMat = new THREE.MeshBasicMaterial({ map: placardTex, transparent: true });
  disposables.push(gateFrameGeo, gateFrameMat, placardTex, placardMat);

  const placardGeo = new THREE.PlaneGeometry(0.85, 0.85);
  disposables.push(placardGeo);
  const placard = new THREE.Mesh(placardGeo, placardMat);
  placard.position.set(sideSign * 0.625, 0, 0.04);
  gateLeaf.add(placard);

  gateGroup.add(gateLeaf);

  // Digital Keypad Lock Box on post (密碼鎖面板)
  const keypadGeo = new THREE.BoxGeometry(0.12, 0.24, 0.12);
  const keypadMat = new THREE.MeshLambertMaterial({ color: 0x0F172A });
  disposables.push(keypadGeo, keypadMat);
  const keypad = new THREE.Mesh(keypadGeo, keypadMat);
  keypad.position.set(0, 1.05, 0.08);
  gateGroup.add(keypad);

  // 5. Industrial APG Operation/Test Cabinet ("月台門運轉測試箱" - Image 1 circled in red)
  const apgCabinetTex = createApgTestPanelTexture(lineColor);
  const apgCabinetMat = new THREE.MeshBasicMaterial({ map: apgCabinetTex });
  disposables.push(apgCabinetTex, apgCabinetMat);

  const cabBoxGeo = new THREE.BoxGeometry(0.82, 1.15, 0.45);
  const cabBoxMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.4,
    metalness: 0.6,
  });
  disposables.push(cabBoxGeo, cabBoxMat);

  const cabinetGroup = new THREE.Group();
  cabinetGroup.position.set(sideSign * 1.05, 0.58, -1.8);

  const cabBox = new THREE.Mesh(cabBoxGeo, cabBoxMat);
  cabinetGroup.add(cabBox);

  // Slanted top rain hood with Line Color trim (Image 1 top red/colored hood!)
  const hoodGeo = new THREE.BoxGeometry(0.86, 0.08, 0.50);
  const hoodMat = new THREE.MeshStandardMaterial({
    color: lineColor,
    roughness: 0.3,
    metalness: 0.5,
  });
  disposables.push(hoodGeo, hoodMat);
  const hood = new THREE.Mesh(hoodGeo, hoodMat);
  hood.position.set(0, 0.60, 0.02);
  hood.rotation.x = -0.15;
  cabinetGroup.add(hood);

  // Front face with test panel texture
  const panelFaceGeo = new THREE.PlaneGeometry(0.78, 1.05);
  disposables.push(panelFaceGeo);
  const panelFace = new THREE.Mesh(panelFaceGeo, apgCabinetMat);
  panelFace.position.set(0, 0, 0.228);
  cabinetGroup.add(panelFace);

  // 24 Physical LED Status Lamps on Test Cabinet (User requested: 上 12 顆、下 12 顆)
  // When closed: Upper 12 all bright GREEN (0x22C55E), Lower 12 dim red (0x450A0A)
  // When open: Lower 12 all bright RED (0xEF4444), Upper 12 dim green (0x052E16)
  const upperTestLampsMat = new THREE.MeshBasicMaterial({ color: 0x22C55E });
  const lowerTestLampsMat = new THREE.MeshBasicMaterial({ color: 0x450A0A });
  disposables.push(upperTestLampsMat, lowerTestLampsMat);

  const testLampGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.015, 12);
  testLampGeo.rotateX(Math.PI / 2);
  disposables.push(testLampGeo);

  for (let c = 0; c < 12; c++) {
    const lx = -0.28 + c * 0.051;
    // Upper row 12 lamps
    const lampUp = new THREE.Mesh(testLampGeo, upperTestLampsMat);
    lampUp.position.set(lx, 0.22, 0.236);
    cabinetGroup.add(lampUp);

    // Lower row 12 lamps
    const lampLow = new THREE.Mesh(testLampGeo, lowerTestLampsMat);
    lampLow.position.set(lx, 0.12, 0.236);
    cabinetGroup.add(lampLow);
  }

  gateGroup.add(cabinetGroup);

  return {
    rig: {
      group,
      monitorMesh: screen,
      monitorTexture: monitorData.texture,
      safetyLoopLampMat,
      psdAllClosedLampMat: psdClosedLampMat,
      carDoorsClosedLampMat,
      departureSignalLampMat,
      upperTestLampsMat,
      lowerTestLampsMat,
      canvas: monitorData.canvas,
      ctx: monitorData.ctx,
      redraw: monitorData.redraw,
    },
    gateRig: {
      group: gateGroup,
      gateLeaf,
      keypadMesh: keypad,
    },
  };
}

/**
 * Builds the 3D Maintenance Depot Garage facility at s = -260 to -140
 */
export function buildDepotFacilityGroup(
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const group = new THREE.Group();
  // Placed at z ≈ 200m (s ≈ -200)
  group.position.set(0, 0, 200);

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.8,
    metalness: 0.1,
  });
  const steelTrussMat = new THREE.MeshStandardMaterial({
    color: 0xEAB308, // industrial safety yellow
    roughness: 0.3,
    metalness: 0.7,
  });
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x1E293B });
  const bayDoorMat = new THREE.MeshStandardMaterial({
    color: 0x64748B,
    roughness: 0.4,
    metalness: 0.6,
  });
  disposables.push(concreteMat, steelTrussMat, wallMat, bayDoorMat);

  // 1. Concrete floor apron with inspection pit
  const floorGeo = new THREE.BoxGeometry(32, 0.5, 120);
  disposables.push(floorGeo);
  const floor = new THREE.Mesh(floorGeo, concreteMat);
  floor.position.set(0, -0.25, 0);
  group.add(floor);

  // 2. Industrial Steel Columns & Trusses
  const colGeo = new THREE.BoxGeometry(0.65, 8.5, 0.65);
  const trussGeo = new THREE.BoxGeometry(32, 0.5, 0.5);
  disposables.push(colGeo, trussGeo);

  for (let z = -50; z <= 50; z += 25) {
    const colL = new THREE.Mesh(colGeo, steelTrussMat);
    colL.position.set(-15, 4.25, z);
    group.add(colL);

    const colR = new THREE.Mesh(colGeo, steelTrussMat);
    colR.position.set(15, 4.25, z);
    group.add(colR);

    const truss = new THREE.Mesh(trussGeo, steelTrussMat);
    truss.position.set(0, 8.25, z);
    group.add(truss);
  }

  // 3. Overhead Gantry Crane Girder
  const craneGeo = new THREE.BoxGeometry(29, 0.8, 1.2);
  disposables.push(craneGeo);
  const crane = new THREE.Mesh(craneGeo, steelTrussMat);
  crane.position.set(0, 7.2, 0);
  group.add(crane);

  // 4. Warehouse Front Wall with Rolled-Up Bay Door (at z = -58, facing main line)
  const wallFrontGeo = new THREE.BoxGeometry(12, 8.5, 0.4);
  disposables.push(wallFrontGeo);
  const wL = new THREE.Mesh(wallFrontGeo, wallMat);
  wL.position.set(-9.5, 4.25, -58);
  group.add(wL);

  const wR = new THREE.Mesh(wallFrontGeo, wallMat);
  wR.position.set(9.5, 4.25, -58);
  group.add(wR);

  // Rolled-up bay door above track 01 (open!)
  const rolledDoorGeo = new THREE.CylinderGeometry(0.65, 0.65, 6.5, 12);
  disposables.push(rolledDoorGeo);
  const rolledDoor = new THREE.Mesh(rolledDoorGeo, bayDoorMat);
  rolledDoor.position.set(0, 6.8, -58);
  rolledDoor.rotation.z = Math.PI / 2;
  group.add(rolledDoor);

  // High-bay LED floodlights inside depot
  const floodlightGeo = new THREE.BoxGeometry(1.2, 0.2, 2.4);
  const floodlightMat = new THREE.MeshBasicMaterial({ color: 0xF8FAFC });
  disposables.push(floodlightGeo, floodlightMat);

  for (let fz = -40; fz <= 40; fz += 20) {
    const light = new THREE.Mesh(floodlightGeo, floodlightMat);
    light.position.set(0, 8.0, fz);
    group.add(light);
  }

  // Turnout departure signal lamp (at z = -62, showing green departure aspect!)
  const sigGeo = new THREE.BoxGeometry(0.3, 0.8, 0.2);
  const sigMat = new THREE.MeshLambertMaterial({ color: 0x0F172A });
  const sigLampGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.04, 16);
  const greenAspectMat = new THREE.MeshBasicMaterial({ color: 0x22C55E });
  disposables.push(sigGeo, sigMat, sigLampGeo, greenAspectMat);

  const sigBox = new THREE.Mesh(sigGeo, sigMat);
  sigBox.position.set(2.4, 2.2, -62);
  const sigLamp = new THREE.Mesh(sigLampGeo, greenAspectMat);
  sigLamp.position.set(2.4, 2.2, -61.9);
  sigLamp.rotation.x = Math.PI / 2;
  group.add(sigBox);
  group.add(sigLamp);

  return group;
}
