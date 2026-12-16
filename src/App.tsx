import { useCallback, useEffect, useRef, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { AlertTriangle, ArrowLeft, Award, Download, Key, Play, Trophy } from 'lucide-react';
import { metroAudio } from './audio/metroAudio';
import { BroadcastBanner, CabHud, ControlMode, ToastNotice } from './components/CabHud';
import { CompanionMentor } from './components/CompanionMentor';
import { LICENSE_TITLES, LicenseExamModal, LicenseLevel } from './components/LicenseExamModal';
import { AchievementModal } from './components/AchievementModal';
import { DepotYardScreen } from './components/DepotYardScreen';
import { EndWallMonitorSystem } from './components/EndWallMonitorSystem';
import { MetroCoinIcon, MetroLogo } from './components/MetroCoinIcon';
import { SettingsModal } from './components/SettingsModal';
import {
  ActiveRoute,
  buildActiveRoute,
  Direction,
  LineId,
  TAIPEI_METRO_LINES,
} from './data/taipeiMetroData';
import { pickL5ExamRoute } from './data/taipeiMetroData';
import {
  AchievementProgress,
  claimAchievementReward,
  claimAllAchievementRewards,
  loadAchievementsProgress,
  unlockOrUpdateAchievement,
} from './sim/achievements';
import {
  createInitialScoreState,
  DriverScoreState,
  penalizeScore,
  recordStationStopScore,
} from './sim/driverScoring';
import {
  awardCoins,
  awardSecretCodeCoins,
  awardStationCoins,
  buySkipMode,
  calculateRefuelCost,
  deductRefuelCost,
  getActiveTrainColors,
  getTrainUnlockPin,
  isSuvOrSpecialTrain,
  loadFleetState,
  PlayerFleetState,
  saveFleetState,
  TRAIN_FLEET,
} from './sim/economy';
import {
  buildTrackProfile,
  createInitialSimState,
  DoorSide,
  Notch,
  NOTCH_ORDER,
  refuelTrain,
  repairTrain,
  SkipMode,
  stepTrainSimulation,
  TrackGeometryProfile,
  TrainSimState,
} from './sim/trainPhysics';
import { MetroWorld3D } from './three/MetroWorld3D';

type AppScreen = 'title' | 'select' | 'depot' | 'drive';

const FOCUSABLE_IDS = [
  'focus-ato',
  'focus-cruise',
  'focus-headlights',
  'focus-wipers',
  'focus-doors-left',
  'focus-doors-right',
  'focus-doors-close',
  'focus-eb',
  'focus-skip',
  'focus-horn',
  'focus-settings',
];

const FOCUSABLE_FALLBACK_COORDS: Record<string, { x: number; y: number }> = {
  'focus-settings': { x: 0.95, y: 0.05 },
  'focus-doors-left': { x: 0.68, y: 0.70 },
  'focus-doors-close': { x: 0.76, y: 0.70 },
  'focus-doors-right': { x: 0.84, y: 0.70 },
  'focus-eb': { x: 0.94, y: 0.70 },
  'focus-ato': { x: 0.68, y: 0.84 },
  'focus-cruise': { x: 0.76, y: 0.84 },
  'focus-headlights': { x: 0.84, y: 0.84 },
  'focus-wipers': { x: 0.94, y: 0.84 },
  'focus-skip': { x: 0.80, y: 0.95 },
  'focus-horn': { x: 0.92, y: 0.95 },
};

function getNextSpatialFocus(curId: string, stickX: number, stickY: number): string {
  const mag = Math.hypot(stickX, stickY);
  if (mag < 0.45) return curId;

  const normX = stickX / mag;
  const normY = stickY / mag;

  let curX = 0;
  let curY = 0;
  const curEl = typeof document !== 'undefined' ? document.getElementById(curId) : null;
  if (curEl) {
    const r = curEl.getBoundingClientRect();
    curX = r.left + r.width / 2;
    curY = r.top + r.height / 2;
  } else if (FOCUSABLE_FALLBACK_COORDS[curId]) {
    curX = FOCUSABLE_FALLBACK_COORDS[curId].x * 1000;
    curY = FOCUSABLE_FALLBACK_COORDS[curId].y * 1000;
  }

  let bestId = curId;
  let bestScore = -Infinity;

  for (const candId of FOCUSABLE_IDS) {
    if (candId === curId) continue;
    let candX = 0;
    let candY = 0;
    const candEl = typeof document !== 'undefined' ? document.getElementById(candId) : null;
    if (candEl) {
      const r = candEl.getBoundingClientRect();
      candX = r.left + r.width / 2;
      candY = r.top + r.height / 2;
    } else if (FOCUSABLE_FALLBACK_COORDS[candId]) {
      candX = FOCUSABLE_FALLBACK_COORDS[candId].x * 1000;
      candY = FOCUSABLE_FALLBACK_COORDS[candId].y * 1000;
    }

    const dx = candX - curX;
    const dy = candY - curY;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) continue;

    const dirX = dx / dist;
    const dirY = dy / dist;
    const dot = normX * dirX + normY * dirY;

    if (dot > 0.35) {
      const score = (dot * dot * dot) / Math.sqrt(Math.max(30, dist));
      if (score > bestScore) {
        bestScore = score;
        bestId = candId;
      }
    }
  }

  return bestId;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<MetroWorld3D | null>(null);
  const cam01Ref = useRef<HTMLCanvasElement | null>(null);
  const cam02Ref = useRef<HTMLCanvasElement | null>(null);

  const [screen, setScreen] = useState<AppScreen>('title');

  // Route & Physics refs for 60fps loop without React re-render lag
  const initialRoute = buildActiveRoute('BL', 'forward');
  const routeRef = useRef<ActiveRoute>(initialRoute);
  const profileRef = useRef<TrackGeometryProfile>(buildTrackProfile(initialRoute));
  const simRef = useRef<TrainSimState>(createInitialSimState(initialRoute, false));

  // React UI state
  const [route, setRoute] = useState<ActiveRoute>(initialRoute);
  const [simUi, setSimUi] = useState<TrainSimState>(simRef.current);
  const [webglError, setWebglError] = useState(false);

  // Settings & Achievements Modals
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [achievementModalOpen, setAchievementModalOpen] = useState(false);
  const isSettingsOpenRef = useRef(false);
  isSettingsOpenRef.current = settingsModalOpen;

  const [achievementsProgress, setAchievementsProgress] = useState<Record<string, AchievementProgress>>(() =>
    loadAchievementsProgress()
  );
  const [scoreState, setScoreState] = useState<DriverScoreState>(createInitialScoreState());
  const [volume, setVolumeState] = useState<number>(() => metroAudio.getVolume());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => !metroAudio.isMuted());
  const [speechEnabled, setSpeechEnabled] = useState<boolean>(() => metroAudio.isSpeechEnabled());
  const visitedLinesRef = useRef<Set<LineId>>(new Set(['BL']));

  // Metro Coins Fleet & Customization State
  const [fleetState, setFleetState] = useState<PlayerFleetState>(() => loadFleetState());
  const fleetStateRef = useRef(fleetState);
  fleetStateRef.current = fleetState;

  // Controller Mode & Virtual Focus Reticle State
  const [controlMode, setControlMode] = useState<ControlMode>('keyboard');
  const controlModeRef = useRef<ControlMode>(controlMode);
  controlModeRef.current = controlMode;

  const [activeFocusId, setActiveFocusId] = useState<string>('focus-ato');
  const activeFocusIdRef = useRef(activeFocusId);
  activeFocusIdRef.current = activeFocusId;
  const lastGamepadActionRef = useRef(0);

  // 2.5 小時 (9,000,000 ms) 駕駛職稱自動歸零時限
  const TITLE_EXPIRY_MS = 2.5 * 60 * 60 * 1000;

  // License Exam state: ALWAYS starts at 0 on fresh page load or after 2.5 hours
  const [licenseLevel, setLicenseLevel] = useState<LicenseLevel>(() => {
    try {
      const ts = localStorage.getItem('metro_title_timestamp');
      if (ts && Date.now() - Number(ts) >= 2.5 * 60 * 60 * 1000) {
        return 0;
      }
    } catch {}
    return 0;
  });
  const [reviewMode, setReviewMode] = useState(false);
  const [justPassedL5, setJustPassedL5] = useState(false);
  const [licenseModalOpen, setLicenseModalOpen] = useState(false);
  const [lowLicenseWarningOpen, setLowLicenseWarningOpen] = useState(false);

  // Secret Easter Egg Key States (Triple Click "開車" + DJ66)
  const [secretKeyModalOpen, setSecretKeyModalOpen] = useState(false);
  const [secretKeyInput, setSecretKeyInput] = useState('');
  const [secretKeyError, setSecretKeyError] = useState<string | null>(null);
  const startDrivingClickTimesRef = useRef<number[]>([]);
  const singleClickTimerRef = useRef<number | null>(null);

  // Secret Developer Mode (awarded via Dj.yn666, expires every 2.5 hours)
  const [isDeveloper, setIsDeveloper] = useState<boolean>(() => {
    try {
      const ts = localStorage.getItem('metro_title_timestamp');
      if (ts && Date.now() - Number(ts) >= 2.5 * 60 * 60 * 1000) {
        localStorage.removeItem('metro_is_dev');
        localStorage.removeItem('metro_title_timestamp');
        return false;
      }
      return localStorage.getItem('metro_is_dev') === 'true';
    } catch {
      return false;
    }
  });

  // 360 Cab Look & Platform Walking Inspection States
  const [cameraViewMode, setCameraViewMode] = useState<'cab' | 'chase' | 'platform'>('cab');
  const [endWallModalOpen, setEndWallModalOpen] = useState(false);
  const [isInspectingPlatform, setIsInspectingPlatform] = useState(false);
  const isInspectingPlatformRef = useRef(false);
  isInspectingPlatformRef.current = isInspectingPlatform;
  const [platformWalkProgress, setPlatformWalkProgress] = useState(0);
  const platformWalkProgressRef = useRef(0);
  platformWalkProgressRef.current = platformWalkProgress;
  const [staffGateUnlocked, setStaffGateUnlocked] = useState(false);
  const [cabLookAngles, setCabLookAngles] = useState({ yaw: 0, pitch: 0 });
  const cabLookAnglesRef = useRef({ yaw: 0, pitch: 0 });

  // Mobile Landscape Detection
  const [isPortrait, setIsPortrait] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerHeight > window.innerWidth && window.innerWidth < 900;
  });
  const [dismissPortraitPrompt, setDismissPortraitPrompt] = useState(false);

  useEffect(() => {
    const checkOrientation = () => {
      setIsPortrait(window.innerHeight > window.innerWidth && window.innerWidth < 900);
    };
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  // Pre-departure safety notice modal (mandatory 3s before closing)
  const [pendingDepart, setPendingDepart] = useState<{ lineId: LineId; direction: Direction } | null>(null);
  const [preDepartCountdown, setPreDepartCountdown] = useState(0);

  // HUD UI Controls
  const [menuOpen, setMenuOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [broadcastBanner, setBroadcastBanner] = useState<BroadcastBanner | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const broadcastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, variant: 'info' | 'warning' | 'success' = 'info') => {
      const id = Date.now();
      setToast({ id, message, variant });
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      // IRONCLAD RULE: Slide-in banner stays 3 seconds
      toastTimerRef.current = window.setTimeout(() => {
        setToast((cur) => (cur?.id === id ? null : cur));
      }, 3000);
    },
    []
  );

  const showBroadcast = useCallback(
    (
      zh: string,
      en: string,
      options?: Omit<BroadcastBanner, 'zh' | 'en'> & { durationMs?: number }
    ) => {
      const { durationMs = 6500, ...rest } = options ?? {};
      setBroadcastBanner({ zh, en, ...rest });
      if (broadcastTimerRef.current !== null) {
        window.clearTimeout(broadcastTimerRef.current);
      }
      broadcastTimerRef.current = window.setTimeout(() => {
        setBroadcastBanner(null);
      }, durationMs);
    },
    []
  );

  const resetRouteRun = useCallback(
    (newRoute: ActiveRoute, isL5Strict: boolean, autoStartP4 = false, fromDepot = false) => {
      routeRef.current = newRoute;
      profileRef.current = buildTrackProfile(newRoute);
      const nextSim = createInitialSimState(newRoute, isL5Strict, fromDepot);
      if (autoStartP4 && !fromDepot) {
        nextSim.notch = 'P4';
      }
      simRef.current = nextSim;
      visitedLinesRef.current.add(newRoute.lineId);
      setScoreState(createInitialScoreState());
      setRoute(newRoute);
      setSimUi(nextSim);
      setBroadcastBanner(null);
      setIsInspectingPlatform(false);
      setPlatformWalkProgress(0);
      setStaffGateUnlocked(false);
      cabLookAnglesRef.current = { yaw: 0, pitch: 0 };
      setCabLookAngles({ yaw: 0, pitch: 0 });
      worldRef.current?.resetCabLook();
      worldRef.current?.setPlatformWalkState(false, 0, false);
      worldRef.current?.loadRoute(newRoute, profileRef.current);
    },
    []
  );

  // Mount Three.js World ONLY when screen === 'drive' so title & route selection are instant and zero-lag
  useEffect(() => {
    if (screen !== 'drive') return;
    const mount = canvasMountRef.current;
    if (!mount) return;

    let frameId = 0;
    let disposed = false;
    let onPointerDown: ((e: PointerEvent) => void) | null = null;
    let onPointerMove: ((e: PointerEvent) => void) | null = null;
    let onPointerUp: ((e: PointerEvent) => void) | null = null;

    try {
      const world = new MetroWorld3D(mount, {
        onContextLost: () => setWebglError(true),
        onContextRestored: () => setWebglError(false),
      });
      worldRef.current = world;
      world.loadRoute(routeRef.current, profileRef.current);
      const initialColors = getActiveTrainColors(fleetStateRef.current);
      const curTrainDef = TRAIN_FLEET.find((t) => t.id === fleetStateRef.current.selectedTrainId);
      world.setTrainCustomColors(initialColors.bodyHex, initialColors.doorHex, curTrainDef?.accentColor);

      mount.style.touchAction = 'none';
      mount.style.userSelect = 'none';

      let isPointerDragging = false;
      let startPointerX = 0;
      let startPointerY = 0;
      let lastPointerX = 0;
      let lastPointerY = 0;

      onPointerDown = (e: PointerEvent) => {
        if ((e.target as HTMLElement)?.closest('button, input, select, textarea, [role="button"], a')) return;
        isPointerDragging = true;
        try {
          mount.setPointerCapture(e.pointerId);
        } catch {}
        startPointerX = e.clientX;
        startPointerY = e.clientY;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
      };

      onPointerMove = (e: PointerEvent) => {
        if (!isPointerDragging) return;
        const dx = e.clientX - lastPointerX;
        const dy = e.clientY - lastPointerY;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;

        // Natural camera swipe: drag up looks up, drag down looks down, drag left turns left, drag right turns right
        const cur = cabLookAnglesRef.current;
        const newYaw = Math.max(-1.45, Math.min(1.45, cur.yaw - dx * 0.0035));
        const newPitch = Math.max(-0.65, Math.min(0.65, cur.pitch - dy * 0.0025));
        cabLookAnglesRef.current = { yaw: newYaw, pitch: newPitch };
        // Directly update Three.js camera rotation without triggering React component re-render
        worldRef.current?.setCabLookAngles(newYaw, newPitch);
      };

      onPointerUp = (e: PointerEvent) => {
        if (isPointerDragging) {
          try {
            mount.releasePointerCapture(e.pointerId);
          } catch {}
          const dist = Math.hypot(e.clientX - startPointerX, e.clientY - startPointerY);
          if (dist < 8 && isInspectingPlatformRef.current && platformWalkProgressRef.current > 0.25) {
            setEndWallModalOpen(true);
          }
        }
        isPointerDragging = false;
      };

      if (onPointerMove) window.addEventListener('pointermove', onPointerMove);
      if (onPointerUp) window.addEventListener('pointerup', onPointerUp);
      if (onPointerDown) mount.addEventListener('pointerdown', onPointerDown);

      let lastTime = performance.now();
      let elapsedSec = 0;
      let uiSyncAccum = 0;

      const tick = () => {
        if (disposed) return;
        const now = performance.now();

        // When Settings modal is open, pause physics simulation and freeze train
        if (isSettingsOpenRef.current) {
          lastTime = now;
          world.renderFrame(simRef.current, 0, elapsedSec);
          metroAudio.updateRunningSound(0, 0, simRef.current.positionMeters);
          frameId = requestAnimationFrame(tick);
          return;
        }

        // Nintendo Switch Gamepad Input Polling
        if (controlModeRef.current === 'gamepad') {
          const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
          const gp = gamepads[0] || gamepads[1];
          if (gp) {
            const nowMs = performance.now();
            // D-Pad Up (Button 12) -> Shift notch up (W / Up)
            if (gp.buttons[12]?.pressed && nowMs - lastGamepadActionRef.current > 220) {
              lastGamepadActionRef.current = nowMs;
              const idx = NOTCH_ORDER.indexOf(simRef.current.notch);
              if (idx < NOTCH_ORDER.length - 1) handleSetNotch(NOTCH_ORDER[idx + 1]);
            }
            // D-Pad Down (Button 13) -> Shift notch down (S / Down)
            else if (gp.buttons[13]?.pressed && nowMs - lastGamepadActionRef.current > 220) {
              lastGamepadActionRef.current = nowMs;
              const idx = NOTCH_ORDER.indexOf(simRef.current.notch);
              if (idx > 0) handleSetNotch(NOTCH_ORDER[idx - 1]);
            }
            // D-Pad Left (Button 14) -> Open left doors
            else if (gp.buttons[14]?.pressed && nowMs - lastGamepadActionRef.current > 350) {
              lastGamepadActionRef.current = nowMs;
              handleOpenDoors('left');
            }
            // D-Pad Right (Button 15) -> Open right doors
            else if (gp.buttons[15]?.pressed && nowMs - lastGamepadActionRef.current > 350) {
              lastGamepadActionRef.current = nowMs;
              handleOpenDoors('right');
            }
            // ZL (Button 6) or ZR (Button 7) -> Close doors
            else if ((gp.buttons[6]?.pressed || gp.buttons[7]?.pressed) && nowMs - lastGamepadActionRef.current > 350) {
              lastGamepadActionRef.current = nowMs;
              handleCloseDoors();
            }
            // Switch B button (Button 0 on standard gamepad mapping) -> Trigger virtual focus box!
            else if (gp.buttons[0]?.pressed && nowMs - lastGamepadActionRef.current > 280) {
              lastGamepadActionRef.current = nowMs;
              handleTriggerFocusedElement(activeFocusIdRef.current);
            }

            // Left Stick X/Y spatial focus navigation with accurate diagonal angle calculation
            const stickX = gp.axes[0] ?? 0;
            const stickY = gp.axes[1] ?? 0;
            const stickMag = Math.hypot(stickX, stickY);
            if (stickMag > 0.48 && nowMs - lastGamepadActionRef.current > 200) {
              lastGamepadActionRef.current = nowMs;
              const nextFocus = getNextSpatialFocus(activeFocusIdRef.current, stickX, stickY);
              if (nextFocus !== activeFocusIdRef.current) {
                setActiveFocusId(nextFocus);
              }
            }

            // Right Stick X/Y: Pan/Tilt Cab Camera View
            const lookX = gp.axes[2] ?? 0;
            const lookY = gp.axes[3] ?? 0;
            if (Math.hypot(lookX, lookY) > 0.18) {
              const cur = cabLookAnglesRef.current;
              const newYaw = Math.max(-1.45, Math.min(1.45, cur.yaw - lookX * 0.035));
              const newPitch = Math.max(-0.65, Math.min(0.65, cur.pitch - lookY * 0.025));
              cabLookAnglesRef.current = { yaw: newYaw, pitch: newPitch };
              world.setCabLookAngles(newYaw, newPitch);
            }
          }
        }

        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        elapsedSec += dt;

        const { next, events } = stepTrainSimulation(simRef.current, routeRef.current, dt);
        simRef.current = next;

        const tractionEffort = next.notch.startsWith('P')
          ? 0.9
          : next.notch.startsWith('B')
            ? -0.7
            : 0;
        metroAudio.updateRunningSound(next.speedKmh, tractionEffort, next.positionMeters);

        // Speed achievement triggers
        if (next.speedKmh >= 100) {
          setAchievementsProgress((cur) => {
            const { updated, newlyUnlocked } = unlockOrUpdateAchievement(cur, 'speed_demon_100', 1);
            if (newlyUnlocked) {
              showToast(`🏆 成就解鎖：【${newlyUnlocked.title}】！`, 'success');
            }
            return updated;
          });
        }
        if (next.speedKmh >= 300) {
          setAchievementsProgress((cur) => {
            const { updated, newlyUnlocked } = unlockOrUpdateAchievement(cur, 'speed_demon_300', 1);
            if (newlyUnlocked) {
              showToast(`🏆 成就解鎖：【${newlyUnlocked.title}】！`, 'success');
            }
            return updated;
          });
        }

        for (const ev of events) {
          if (ev.type === 'DEPARTURE_10M') {
            const isInitialOrTerminal =
              ev.stationIndex === 1 ||
              ev.stationIndex === routeRef.current.stations.length - 1;
            const msg = metroAudio.announceDeparture10m(
              ev.station,
              routeRef.current.destinationZh,
              routeRef.current.destinationEn,
              routeRef.current.lineId,
              isInitialOrTerminal
            );
            showBroadcast(msg.zh, msg.en, {
              kind: 'departure',
              transfers: ev.station.transfers,
            });
          } else if (ev.type === 'APPROACH_150M' || ev.type === 'TRANSFER_150M') {
            const msg = metroAudio.announceApproach150m(
              ev.station,
              routeRef.current.lineId
            );
            showBroadcast(msg.zh, msg.en, {
              kind: 'transfer',
              transfers: ev.station.transfers,
              doorSide: ev.station.doorSide,
              durationMs: 8500,
            });
          } else if (ev.type === 'FORCED_EB_10M') {
            metroAudio.playBrakeHiss(true);
            metroAudio.playAtpAlarm();
            setScoreState((s) => penalizeScore(s, 120, 'EB'));
            showToast(
              `10m 強制防護觸發！距離 ${ev.station.nameZh} 小於 10m 且車速超過 100 km/h，已強制緊急煞車 (-300 km/h/s)。`,
              'warning'
            );
          } else if (ev.type === 'STATION_ARRIVED') {
            metroAudio.playArrivalMusic(routeRef.current.lineId);
            const errM = simRef.current.positionMeters - ev.station.stopMeters;
            const sideText = ev.station.doorSide === 'left' ? '左側' : '右側';
            const hasTransfers = ev.station.transfers.length > 0;
            if (hasTransfers) {
              const msg = metroAudio.announceArrivalTransfer(ev.station);
              showBroadcast(msg.zh, msg.en, {
                kind: 'transfer',
                transfers: ev.station.transfers,
                doorSide: ev.station.doorSide,
                durationMs: 7500,
              });
            }
            const transferHint = hasTransfers
              ? ` · 轉乘${ev.station.transfers.map((t) => t.nameZh).join('、')}的旅客，請在本站換車`
              : '';

            // Update driver performance score and record stop accuracy
            setScoreState((s) => {
              const { next: nextScore } = recordStationStopScore(
                s,
                ev.station.code,
                ev.station.nameZh,
                errM
              );
              if (nextScore.grade === 'SSS') {
                setAchievementsProgress((ap) => {
                  const { updated, newlyUnlocked } = unlockOrUpdateAchievement(ap, 'grade_sss', 1);
                  if (newlyUnlocked) {
                    showToast(`🏆 成就解鎖：【${newlyUnlocked.title}】！`, 'success');
                  }
                  return updated;
                });
              }
              return nextScore;
            });

            // Check precision stop achievements (<= 20 cm)
            if (Math.abs(errM) <= 0.2) {
              setAchievementsProgress((cur) => {
                let res = unlockOrUpdateAchievement(cur, 'accurate_stop_1', 1);
                if (res.newlyUnlocked) {
                  showToast(`🏆 成就解鎖：【${res.newlyUnlocked.title}】！`, 'success');
                }
                res = unlockOrUpdateAchievement(res.updated, 'accurate_stop_10', 1);
                if (res.newlyUnlocked) {
                  showToast(`🏆 成就解鎖：【${res.newlyUnlocked.title}】！`, 'success');
                }
                return res.updated;
              });
            }

            // Check Taoyuan Airport MRT route achievement
            if (routeRef.current.lineId === 'A') {
              setAchievementsProgress((cur) => {
                const { updated, newlyUnlocked } = unlockOrUpdateAchievement(cur, 'airport_mrt_explorer', 1);
                if (newlyUnlocked) {
                  showToast(`🏆 成就解鎖：【${newlyUnlocked.title}】！`, 'success');
                }
                return updated;
              });
            }

            // Check Sanying Line route achievement
            if (routeRef.current.lineId === 'LB') {
              setAchievementsProgress((cur) => {
                const { updated, newlyUnlocked } = unlockOrUpdateAchievement(cur, 'sanying_line_explorer', 1);
                if (newlyUnlocked) {
                  showToast(`🏆 成就解鎖：【${newlyUnlocked.title}】！`, 'success');
                }
                return updated;
              });
            }

            // Check Wenhu Line route achievement
            if (routeRef.current.lineId === 'BR') {
              setAchievementsProgress((cur) => {
                const { updated, newlyUnlocked } = unlockOrUpdateAchievement(cur, 'wenhu_line_explorer', 1);
                if (newlyUnlocked) {
                  showToast(`🏆 成就解鎖：【${newlyUnlocked.title}】！`, 'success');
                }
                return updated;
              });
            }

            // Award 30 Metro Coins for station stop wage (經過一站停工資為 30 塊)
            setFleetState((cur) => awardCoins(cur, 30));

            showToast(
              `已停靠 ${ev.station.code} ${ev.station.nameZh}（${sideText}開門${transferHint} · 誤差 ${errM >= 0 ? '+' : ''}${Math.round(errM * 100)} cm · 🪙 工資 +30 捷運幣）${
                simRef.current.atoEnabled ? ' — ATO 待機中，請手動開門' : ''
              }`,
              'success'
            );
          } else if (ev.type === 'STATION_SKIPPED_PASSED') {
            // Award 15 Metro Coins for skipped station wage (如果不停的話薪資減半為 15 塊)
            setFleetState((cur) => awardCoins(cur, 15));
            showToast(
              `列車通過 ${ev.station.code} ${ev.station.nameZh}（過站不停 · 🪙 工資 +15 捷運幣）`,
              'info'
            );
          } else if (ev.type === 'DOOR_CLOSING_START') {
            metroAudio.playDoorClosingBeeps(4, routeRef.current.lineId);
            showToast('月台關門警示音響起！請立即按下「關門」。', 'warning');
          } else if (ev.type === 'DOOR_CLOSED_ATO_DEPART') {
            metroAudio.playDepartureWarningChime(routeRef.current.lineId);
            showToast('車門已閉鎖，ATO 自動發車加速中。', 'info');
          } else if (ev.type === 'L5_FAILED') {
            metroAudio.playAtpAlarm();
            showToast(ev.reason || 'L5 實戰考核未通過。', 'warning');
          } else if (ev.type === 'L5_PASSED') {
            metroAudio.playArrivalMusic(routeRef.current.lineId);
            setLicenseLevel(5);
            setReviewMode(true);
            setJustPassedL5(true);
            try {
              localStorage.setItem('metro_title_timestamp', String(Date.now()));
            } catch {}
            setAchievementsProgress((cur) => {
              const { updated, newlyUnlocked } = unlockOrUpdateAchievement(cur, 'licensed_expert', 1);
              if (newlyUnlocked) {
                showToast(`🏆 成就解鎖：【${newlyUnlocked.title}】！`, 'success');
              }
              return updated;
            });
            showToast('恭喜通過 L5 考核！已晉升「行車專員」並獲得密碼 142857。', 'success');
          } else if (ev.type === 'ROUTE_COMPLETED') {
            metroAudio.playArrivalMusic(routeRef.current.lineId);
            visitedLinesRef.current.add(routeRef.current.lineId);
            setAchievementsProgress((cur) => {
              let res = unlockOrUpdateAchievement(cur, 'all_lines_explorer', visitedLinesRef.current.size);
              if (res.newlyUnlocked) {
                showToast(`🏆 成就解鎖：【${res.newlyUnlocked.title}】！`, 'success');
              }
              if (scoreState.flawlessRun) {
                const res2 = unlockOrUpdateAchievement(res.updated, 'flawless_full_route', 1);
                if (res2.newlyUnlocked) {
                  showToast(`🏆 成就解鎖：【${res2.newlyUnlocked.title}】！`, 'success');
                }
                return res2.updated;
              }
              return res.updated;
            });
            showToast(`恭喜完成路線全程營運！綜合評分等級：【${scoreState.grade}】`, 'success');
          }
        }

        if (next.doorStatus !== 'CLOSED') {
          world.setCctvCanvases(cam01Ref.current, cam02Ref.current);
        } else {
          world.setCctvCanvases(null, null);
        }

        world.renderFrame(next, dt, elapsedSec);

        uiSyncAccum += dt;
        if (events.length > 0 || uiSyncAccum >= 0.1) {
          uiSyncAccum = 0;
          setSimUi(next);
        }

        frameId = requestAnimationFrame(tick);
      };

      frameId = requestAnimationFrame(tick);
    } catch {
      setWebglError(true);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      if (onPointerMove) window.removeEventListener('pointermove', onPointerMove);
      if (onPointerUp) window.removeEventListener('pointerup', onPointerUp);
      if (onPointerDown) mount.removeEventListener('pointerdown', onPointerDown);
      worldRef.current?.dispose();
      worldRef.current = null;
      metroAudio.updateRunningSound(0, 0, 0);
    };
  }, [screen, showBroadcast, showToast]);

  // 檢查駕駛職稱有效時限（每 2.5 小時自動歸零重置）
  const checkTitleExpiration = useCallback(() => {
    try {
      const ts = localStorage.getItem('metro_title_timestamp');
      if (ts) {
        const elapsed = Date.now() - Number(ts);
        if (elapsed >= TITLE_EXPIRY_MS) {
          setLicenseLevel(0);
          setIsDeveloper(false);
          setReviewMode(false);
          localStorage.removeItem('metro_title_timestamp');
          localStorage.removeItem('metro_is_dev');
          showToast('⏱️ 駕駛職稱已達 2.5 小時有效時限，系統已自動重新歸零！請重新考取或登入。', 'info');
          return true;
        }
      }
    } catch {}
    return false;
  }, [showToast, TITLE_EXPIRY_MS]);

  // 手動重新歸零職稱（重置後可隨時重新考試或測試點擊三次開車的神秘機關）
  const handleResetDriverTitle = useCallback(() => {
    setLicenseLevel(0);
    setIsDeveloper(false);
    setReviewMode(false);
    try {
      localStorage.removeItem('metro_title_timestamp');
      localStorage.removeItem('metro_is_dev');
    } catch {}
    metroAudio.playButtonClick();
    showToast('🔄 駕駛職稱已重新歸零！目前為未授權實習狀態。', 'info');
  }, [showToast]);

  useEffect(() => {
    checkTitleExpiration();
    const timer = window.setInterval(checkTitleExpiration, 20000);
    return () => window.clearInterval(timer);
  }, [checkTitleExpiration]);

  // Title Screen "開始開車" -> check L3 license, or trigger secret key Easter egg on triple click
  const handleTitleStartClick = useCallback(() => {
    metroAudio.ensureUnlocked();
    metroAudio.playButtonClick();

    // 檢查 2.5 小時職稱時限是否過期
    const expired = checkTitleExpiration();

    const now = Date.now();
    startDrivingClickTimesRef.current = startDrivingClickTimesRef.current.filter((t) => now - t <= 1500);
    startDrivingClickTimesRef.current.push(now);

    // 神秘機關：連續快速點擊三次「開始開車」，關閉未考駕照提示框，打開輸入鑰匙欄（輸入 DJ66 獲得 6666 幣）
    if (startDrivingClickTimesRef.current.length >= 3) {
      if (singleClickTimerRef.current !== null) {
        clearTimeout(singleClickTimerRef.current);
        singleClickTimerRef.current = null;
      }
      startDrivingClickTimesRef.current = [];
      setLowLicenseWarningOpen(false);
      setSecretKeyModalOpen(true);
      metroAudio.playButtonClick(true);
      return;
    }

    // 若具備合格職稱 (L3+ 或 開發人員) 且未過期：正常進入路線選擇
    if (!expired && (licenseLevel >= 3 || isDeveloper)) {
      setScreen('select');
      return;
    }

    // 未考駕照單次點擊：依使用者指示稍微緩衝 0.6 秒後才彈出提示，避免妨礙快速三擊
    if (singleClickTimerRef.current !== null) {
      clearTimeout(singleClickTimerRef.current);
    }
    singleClickTimerRef.current = window.setTimeout(() => {
      singleClickTimerRef.current = null;
      setLowLicenseWarningOpen(true);
    }, 600);
  }, [licenseLevel, isDeveloper, checkTitleExpiration]);

  // Achievement Coin Reward Claims
  const handleClaimAchievementReward = useCallback(
    (achId: string) => {
      metroAudio.ensureUnlocked();
      setAchievementsProgress((prev) => {
        const { updated, reward, achievement } = claimAchievementReward(prev, achId);
        if (reward > 0 && achievement) {
          setFleetState((fs) => awardCoins(fs, reward));
          metroAudio.playBuzzer();
          showToast(`🎉 成功領取【${achievement.title}】成就福利：+${reward} 捷運幣！`, 'success');
        }
        return updated;
      });
    },
    [showToast]
  );

  const handleClaimAllAchievementRewards = useCallback(() => {
    metroAudio.ensureUnlocked();
    setAchievementsProgress((prev) => {
      const { updated, totalReward, claimedCount } = claimAllAchievementRewards(prev);
      if (totalReward > 0) {
        setFleetState((fs) => awardCoins(fs, totalReward));
        metroAudio.playBuzzer();
        showToast(`🎉 一鍵領取完成！共 ${claimedCount} 項成就福利，獲取 +${totalReward} 捷運幣！`, 'success');
      }
      return updated;
    });
  }, [showToast]);

  useEffect(() => {
    if (!pendingDepart || preDepartCountdown <= 0) return;
    const timer = window.setTimeout(() => {
      setPreDepartCountdown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [pendingDepart, preDepartCountdown]);

  // Select one of the route directions -> go to Train Depot (機廠) to select and customize train!
  const handleSelectRouteAndGoToDepot = useCallback(
    (lineId: LineId, direction: Direction) => {
      metroAudio.ensureUnlocked();
      if (licenseLevel < 3) {
        setLowLicenseWarningOpen(true);
        return;
      }
      const newRoute = buildActiveRoute(lineId, direction);
      setRoute(newRoute);
      routeRef.current = newRoute;
      profileRef.current = buildTrackProfile(newRoute);

      // If choosing Sanying Line (LB), automatically pre-select the new Sanying train!
      if (lineId === 'LB') {
        setFleetState((prev) => ({
          ...prev,
          selectedTrainId: 'train_lb_hitachi',
        }));
      }

      // If choosing Wenhu Line (BR), automatically pre-select the Wenhu Bombardier train!
      if (lineId === 'BR') {
        setFleetState((prev) => ({
          ...prev,
          selectedTrainId: 'train_bt_innovia',
        }));
      }

      setScreen('depot');
    },
    [licenseLevel]
  );

  const handleConfirmPreDepart = useCallback(() => {
    if (!pendingDepart) return;
    const { lineId, direction } = pendingDepart;
    setPendingDepart(null);
    handleSelectRouteAndGoToDepot(lineId, direction);
  }, [handleSelectRouteAndGoToDepot, pendingDepart]);

  // In Depot: Confirm selected train -> enter cab directly inside the maintenance garage bay (-260m)
  const handleConfirmDepartFromDepot = useCallback(
    (trainId: string, fromDepot = true) => {
      metroAudio.ensureUnlocked();
      setFleetState((prev) => ({ ...prev, selectedTrainId: trainId }));
      const newRoute = buildActiveRoute(routeRef.current.lineId, routeRef.current.direction);
      resetRouteRun(newRoute, false, false, fromDepot);
      setMenuOpen(false);
      setScreen('drive');
      const colors = getActiveTrainColors({ ...fleetStateRef.current, selectedTrainId: trainId });
      const trainDef = TRAIN_FLEET.find((t) => t.id === trainId);
      worldRef.current?.setTrainCustomColors(colors.bodyHex, colors.doorHex, trainDef?.accentColor);
      showToast(
        `已指派【${trainDef?.nameZh || '電聯車'}】就定位！請手動推進 P1~P4 檔位駛出檢修車庫，前往第一站 ${newRoute.stations[0]?.nameZh || '端點站'}`,
        'success'
      );
    },
    [resetRouteRun, showToast]
  );


  // Switch line from inside the cab dropdown
  const handleSelectLineInCab = useCallback(
    (lineId: LineId, direction: Direction) => {
      metroAudio.ensureUnlocked();
      const newRoute = buildActiveRoute(lineId, direction);
      resetRouteRun(newRoute, false, false);
      setMenuOpen(false);
      showToast(`已切換至 ${newRoute.lineNameZh}（往 ${newRoute.destinationZh}）`, 'info');
    },
    [resetRouteRun, showToast]
  );

  const handleSetNotch = useCallback(
    (notch: Notch) => {
      metroAudio.ensureUnlocked();
      const cur = simRef.current;
      if (cur.doorStatus !== 'CLOSED' && notch.startsWith('P')) {
        showToast('車門尚未完全閉鎖，無法推進牽引加速檔位！', 'warning');
        return;
      }
      metroAudio.playButtonClick(notch === 'EB' || notch.startsWith('P'));
      if (notch === 'EB') {
        metroAudio.playBrakeHiss(true);
        metroAudio.triggerTrainShudderFeedback('eb');
      } else if (notch.startsWith('B')) {
        metroAudio.triggerTrainShudderFeedback('brake');
        if (!cur.notch.startsWith('B')) {
          metroAudio.playBrakeHiss(false);
        }
      } else if (notch.startsWith('P')) {
        metroAudio.triggerTrainShudderFeedback('depart');
      }
      const updated: TrainSimState = {
        ...cur,
        notch,
        atoEnabled: false,
        cruiseEnabled: false,
      };
      simRef.current = updated;
      setSimUi(updated);
    },
    [showToast]
  );

  const handleCabStartDriving = useCallback(() => {
    metroAudio.ensureUnlocked();
    if (licenseLevel < 3) {
      setLowLicenseWarningOpen(true);
      return;
    }
    const cur = simRef.current;
    if (cur.doorStatus !== 'CLOSED') {
      showToast('車門尚未關閉，請先關門後再開始開車！', 'warning');
      return;
    }
    setMenuOpen(false);
    const updated: TrainSimState = {
      ...cur,
      atoEnabled: false,
      cruiseEnabled: false,
      notch: 'P4',
    };
    simRef.current = updated;
    setSimUi(updated);
    showToast('已推至 P4 滿檔加速出發！', 'success');
  }, [licenseLevel, showToast]);

  const handleOpenDoors = useCallback(
    (side: DoorSide) => {
      metroAudio.ensureUnlocked();
      const cur = simRef.current;
      if (cur.speedKmh > 1) {
        showToast('車速超過 1 km/h，車門處於行車安全鎖定狀態！', 'warning');
        return;
      }
      if (cur.doorStatus !== 'CLOSED') return;

      const updated: TrainSimState = {
        ...cur,
        doorStatus: 'OPENING',
        openedDoorSide: side,
        notch: cur.notch.startsWith('P') ? 'N' : cur.notch,
      };
      simRef.current = updated;
      setSimUi(updated);

      const dockedSt =
        cur.dockedStationIndex !== null
          ? routeRef.current.stations[cur.dockedStationIndex]
          : null;
      if (dockedSt && dockedSt.doorSide !== side) {
        setScoreState((s) => penalizeScore(s, 80, 'WRONG_DOOR'));
        const expectedText = dockedSt.doorSide === 'left' ? '左側' : '右側';
        showToast(
          `開錯側門！${dockedSt.nameZh} 月台位於【${expectedText}】，請關門並開啟正確側車門！`,
          'warning'
        );
      } else {
        if (dockedSt && dockedSt.doorSide === side) {
          setAchievementsProgress((ap) => {
            const { updated: upProgress, newlyUnlocked } = unlockOrUpdateAchievement(ap, 'door_master', 1);
            if (newlyUnlocked) {
              showToast(`🏆 成就解鎖：【${newlyUnlocked.title}】！`, 'success');
            }
            return upProgress;
          });
        }
        showToast(
          `開啟${side === 'left' ? '左' : '右'}側車門與月台門，CAM-01 / CAM-02 即時監視器已啟動。`,
          'info'
        );
      }
    },
    [showToast]
  );

  const handleCloseDoors = useCallback(() => {
    metroAudio.ensureUnlocked();
    const cur = simRef.current;
    if (cur.doorStatus === 'CLOSED' || cur.doorStatus === 'CLOSING') return;

    const msg = metroAudio.announceDoorsClosing(routeRef.current.lineId);
    showBroadcast(msg.zh, msg.en);

    const updated: TrainSimState = {
      ...cur,
      doorStatus: 'CLOSING',
    };
    simRef.current = updated;
    setSimUi(updated);
  }, [showBroadcast]);

  const handleToggleAto = useCallback(() => {
    metroAudio.ensureUnlocked();
    const cur = simRef.current;
    if (cur.l5.active) return;

    if (!cur.atoEnabled && licenseLevel < 3) {
      setLowLicenseWarningOpen(true);
      return;
    }
    const nextAto = !cur.atoEnabled;
    const updated: TrainSimState = {
      ...cur,
      atoEnabled: nextAto,
      cruiseEnabled: false,
    };
    simRef.current = updated;
    setSimUi(updated);
    showToast(
      nextAto
        ? 'ATO 自動駕駛已啟用（進站停妥後進入待機，手動開關門後自動發車）'
        : '已切換為手動控制模式',
      'info'
    );
  }, [licenseLevel, showToast]);

  const handleToggleCruise = useCallback(() => {
    metroAudio.ensureUnlocked();
    const cur = simRef.current;
    if (cur.cruiseEnabled) {
      const updated = { ...cur, cruiseEnabled: false };
      simRef.current = updated;
      setSimUi(updated);
      showToast('已解除定速巡航', 'info');
      return;
    }
    if (cur.speedKmh < 5) {
      showToast('時速低於 5 km/h，無法啟動定速巡航！', 'warning');
      return;
    }
    const updated: TrainSimState = {
      ...cur,
      cruiseEnabled: true,
      cruiseTargetKmh: cur.speedKmh,
      atoEnabled: false,
    };
    simRef.current = updated;
    setSimUi(updated);
    showToast(`定速巡航已鎖定：${cur.speedKmh.toFixed(1)} km/h`, 'success');
  }, [showToast]);

  const handleEmergencyBrake = useCallback(() => {
    metroAudio.ensureUnlocked();
    metroAudio.playBrakeHiss(true);
    setScoreState((s) => penalizeScore(s, 100, 'EB'));
    const cur = simRef.current;
    const updated: TrainSimState = {
      ...cur,
      notch: 'EB',
      atoEnabled: false,
      cruiseEnabled: false,
    };
    simRef.current = updated;
    setSimUi(updated);
    showToast('緊急煞車 (EB) 已觸發！(-300 km/h/s)', 'warning');
  }, [showToast]);

  // 3-Stage Skip Mode Button: 各站皆停 -> 各站皆跳過 (450 幣) -> 選擇是否跳站 (600 幣)
  const handleCycleSkipMode = useCallback(() => {
    metroAudio.ensureUnlocked();
    const cur = simRef.current;
    let candidate: SkipMode = 'ALL_STOP';
    if (cur.skipMode === 'ALL_STOP') candidate = 'SKIP_ALL';
    else if (cur.skipMode === 'SKIP_ALL') candidate = 'ASK_EACH';
    else candidate = 'ALL_STOP';

    if (candidate === 'SKIP_ALL' && !fleetState.unlockedSkipModes.SKIP_ALL) {
      if (fleetState.coins >= 450) {
        const res = buySkipMode(fleetState, 'SKIP_ALL');
        if (res.success) {
          setFleetState(res.next);
          showToast('🪙 已花費 450 捷運幣解鎖「各站皆跳過 (過站不停)」功能！', 'success');
        }
      } else {
        showToast(
          `「各站皆跳過 (過站不停)」需要 450 捷運幣解鎖（目前持有 ${fleetState.coins} 幣）。請多載客停靠賺取捷運幣！`,
          'warning'
        );
        return;
      }
    } else if (candidate === 'ASK_EACH' && !fleetState.unlockedSkipModes.ASK_EACH) {
      if (fleetState.coins >= 600) {
        const res = buySkipMode(fleetState, 'ASK_EACH');
        if (res.success) {
          setFleetState(res.next);
          showToast('🪙 已花費 600 捷運幣解鎖「選擇是否跳站 (500m 提示)」功能！', 'success');
        }
      } else {
        showToast(
          `「選擇是否跳站」需要 600 捷運幣解鎖（目前持有 ${fleetState.coins} 幣）。請多載客停靠賺取捷運幣！`,
          'warning'
        );
        return;
      }
    }

    const updated: TrainSimState = {
      ...cur,
      skipMode: candidate,
    };
    simRef.current = updated;
    setSimUi(updated);

    const labels: Record<SkipMode, string> = {
      ALL_STOP: '各站皆停',
      SKIP_ALL: '各站皆跳過 (過站不停)',
      ASK_EACH: '選擇是否跳站 (500m 提示)',
    };
    showToast(`已切換跳站模式：【${labels[candidate]}】`, 'info');
  }, [fleetState, showToast]);

  const handleTriggerFocusedElement = useCallback(
    (targetId: string) => {
      switch (targetId) {
        case 'focus-ato':
          handleToggleAto();
          break;
        case 'focus-cruise':
          handleToggleCruise();
          break;
        case 'focus-headlights': {
          const updated = { ...simRef.current, headlightsOn: !simRef.current.headlightsOn };
          simRef.current = updated;
          setSimUi(updated);
          break;
        }
        case 'focus-wipers': {
          const updated = { ...simRef.current, wipersOn: !simRef.current.wipersOn };
          simRef.current = updated;
          setSimUi(updated);
          break;
        }
        case 'focus-doors-left':
          handleOpenDoors('left');
          break;
        case 'focus-doors-right':
          handleOpenDoors('right');
          break;
        case 'focus-doors-close':
          handleCloseDoors();
          break;
        case 'focus-eb':
          handleEmergencyBrake();
          break;
        case 'focus-skip':
          handleCycleSkipMode();
          break;
        case 'focus-horn':
          metroAudio.playHorn();
          break;
        case 'focus-settings':
          setSettingsModalOpen(true);
          break;
        default:
          break;
      }
    },
    [
      handleCloseDoors,
      handleCycleSkipMode,
      handleEmergencyBrake,
      handleOpenDoors,
      handleToggleAto,
      handleToggleCruise,
    ]
  );

  const handleSkipDecision = useCallback(
    (skip: boolean) => {
      const cur = simRef.current;
      const idx = cur.pendingSkipPromptStationIdx;
      if (idx === null) return;
      const updated: TrainSimState = {
        ...cur,
        pendingSkipPromptStationIdx: null,
        skippedStations: {
          ...cur.skippedStations,
          [idx]: skip,
        },
      };
      simRef.current = updated;
      setSimUi(updated);
      const st = routeRef.current.stations[idx];
      showToast(
        skip
          ? `已確認跳過「${st?.nameZh}」，將高速通過月台！`
          : `已確認停靠「${st?.nameZh}」，請準備減速對位進站。`,
        'info'
      );
    },
    [showToast]
  );

  // Platform inspection and cab free-look handlers
  const handleResetCabLook = useCallback(() => {
    cabLookAnglesRef.current = { yaw: 0, pitch: 0 };
    setCabLookAngles({ yaw: 0, pitch: 0 });
    worldRef.current?.resetCabLook();
  }, []);

  const handleToggleLookPlatform = useCallback(() => {
    const dockedIdx = simRef.current.dockedStationIndex ?? simRef.current.currentStationIndex;
    const st = routeRef.current.stations[dockedIdx];
    const isLeft = st?.doorSide === 'left' || st?.platformType === 'island';
    const targetYaw = isLeft ? -1.25 : 1.25;

    const curYaw = cabLookAnglesRef.current.yaw;
    const newYaw = Math.abs(curYaw - targetYaw) < 0.25 ? 0 : targetYaw;
    cabLookAnglesRef.current = { yaw: newYaw, pitch: 0 };
    setCabLookAngles({ yaw: newYaw, pitch: 0 });
    worldRef.current?.setCabLookAngles(newYaw, 0);
  }, []);

  const handleCameraViewChange = useCallback((mode: 'cab' | 'chase' | 'platform') => {
    setCameraViewMode(mode);
    worldRef.current?.setCameraViewMode(mode);
    if (mode === 'platform') {
      setIsInspectingPlatform(true);
      worldRef.current?.setPlatformWalkState(true, platformWalkProgress, staffGateUnlocked);
    } else {
      setIsInspectingPlatform(false);
      worldRef.current?.setPlatformWalkState(false, platformWalkProgress, staffGateUnlocked);
    }
  }, [platformWalkProgress, staffGateUnlocked]);

  const handleTogglePlatformInspection = useCallback(() => {
    metroAudio.ensureUnlocked();
    if (simRef.current.speedKmh > 0.5) {
      showToast('列車行駛中無法開啟駕駛室車門下車！請先停妥列車。', 'warning');
      return;
    }
    setIsInspectingPlatform((prev) => {
      const next = !prev;
      if (next) {
        showToast('已開啟駕駛室側門走上月台。可使用按鈕巡視 42 吋月台螢幕與端牆門。', 'info');
        setPlatformWalkProgress(0);
        setCameraViewMode('platform');
        worldRef.current?.setCameraViewMode('platform');
        worldRef.current?.setPlatformWalkState(true, 0, staffGateUnlocked);
      } else {
        showToast('已返回駕駛室並關閉車門。', 'info');
        setCameraViewMode('cab');
        worldRef.current?.setCameraViewMode('cab');
        worldRef.current?.setPlatformWalkState(false, 0, staffGateUnlocked);
      }
      return next;
    });
  }, [showToast, staffGateUnlocked]);

  const handleStepPlatformWalk = useCallback(
    (delta: number) => {
      setPlatformWalkProgress((prev) => {
        const next = Math.max(0, Math.min(1, prev + delta));
        worldRef.current?.setPlatformWalkState(isInspectingPlatform, next, staffGateUnlocked);
        return next;
      });
    },
    [isInspectingPlatform, staffGateUnlocked]
  );

  const handleUnlockStaffGate = useCallback(
    (inputCode: string) => {
      const currentTrain =
        TRAIN_FLEET.find((t) => t.id === fleetStateRef.current.selectedTrainId) || TRAIN_FLEET[0];
      const correctPin = getTrainUnlockPin(currentTrain);
      const cleanInput = inputCode.trim().toUpperCase();
      const validCodes = [
        correctPin,
        currentTrain.code.toUpperCase(),
        currentTrain.id.replace('train_', '').toUpperCase(),
        currentTrain.nameZh.toUpperCase(),
        'C' + currentTrain.code.toUpperCase(),
      ];

      const matched = validCodes.some((code) => cleanInput.includes(code) || code.includes(cleanInput));
      if (cleanInput === '142857') {
        setStaffGateUnlocked(true);
        worldRef.current?.setPlatformWalkState(isInspectingPlatform, platformWalkProgress, true);
        setFleetState((prev) => awardSecretCodeCoins(prev, 3000));
        showToast('🎉 使用免試密碼通過！端牆門開啟，額外贈送 3,000 捷運幣！', 'success');
        return true;
      }

      if (
        matched ||
        cleanInput === correctPin ||
        cleanInput === '2000' ||
        cleanInput === '1000' ||
        cleanInput === '381' ||
        cleanInput === '371' ||
        cleanInput === '301'
      ) {
        setStaffGateUnlocked(true);
        worldRef.current?.setPlatformWalkState(isInspectingPlatform, platformWalkProgress, true);
        showToast(
          `端牆門車號密碼驗證通過（${currentTrain.nameZh} · 代碼 ${correctPin}），安全門已旋轉 90° 開啟！`,
          'success'
        );
        return true;
      }
      return false;
    },
    [isInspectingPlatform, platformWalkProgress, showToast]
  );

  const handlePointAndCallConfirm = useCallback(() => {
    metroAudio.playBuzzer();
    showToast('👉 指差確認完成！三項安全指示燈號均為綠燈，准予發車。', 'success');
  }, [showToast]);

  const handleRefuelTrain = useCallback(() => {
    metroAudio.ensureUnlocked();
    const curSim = simRef.current;
    const curTrain = TRAIN_FLEET.find((t) => t.id === fleetStateRef.current.selectedTrainId);
    const isSpecial = isSuvOrSpecialTrain(curTrain);
    const cost = calculateRefuelCost(curSim.fuelLevel, isSpecial);

    if (fleetStateRef.current.coins < cost) {
      showToast(`捷運幣不足！需要 ${cost} 幣進行儲能充電（現有 ${fleetStateRef.current.coins} 幣）`, 'warning');
      return;
    }

    setFleetState((prev) => deductRefuelCost(prev, cost));
    simRef.current = refuelTrain(simRef.current);
    setSimUi(simRef.current);
    showToast(`⚡ 動力儲能充電完成！扣除 ${cost} 捷運幣，能源已恢復 100%。`, 'success');
  }, [showToast]);

  const handleRepairTrain = useCallback(() => {
    metroAudio.ensureUnlocked();
    simRef.current = repairTrain(simRef.current);
    setSimUi(simRef.current);
    showToast('🔧 機務整備保養完成！列車耐久度已完全修復至 100%。', 'success');
  }, [showToast]);

  // Settings Modal Handlers
  const handleVolumeChange = useCallback((vol: number) => {
    setVolumeState(vol);
    metroAudio.setVolume(vol);
  }, []);

  const handleToggleSound = useCallback((enabled: boolean) => {
    setSoundEnabled(enabled);
    metroAudio.setMuted(!enabled);
    setMuted(!enabled);
  }, []);

  const handleToggleSpeech = useCallback((enabled: boolean) => {
    setSpeechEnabled(enabled);
    metroAudio.setSpeechEnabled(enabled);
  }, []);

  const handleSkipModeChangeInSettings = useCallback((mode: SkipMode) => {
    const cur = simRef.current;
    const updated: TrainSimState = {
      ...cur,
      skipMode: mode,
    };
    simRef.current = updated;
    setSimUi(updated);
  }, []);

  const handleSelectRouteInSettings = useCallback(
    (lineId: LineId, direction: Direction) => {
      setSettingsModalOpen(false);
      handleSelectLineInCab(lineId, direction);
    },
    [handleSelectLineInCab]
  );

  const handleReturnToTitle = useCallback(() => {
    setSettingsModalOpen(false);
    setAchievementModalOpen(false);
    setScreen('title');
  }, []);

  // Keyboard bindings (active during driving)
  useEffect(() => {
    if (screen !== 'drive') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const key = e.key.toLowerCase();
      if (key === 'w' || e.key === 'ArrowUp') {
        e.preventDefault();
        const idx = NOTCH_ORDER.indexOf(simRef.current.notch);
        if (idx < NOTCH_ORDER.length - 1) {
          handleSetNotch(NOTCH_ORDER[idx + 1]);
        }
      } else if (key === 's' || e.key === 'ArrowDown') {
        e.preventDefault();
        const idx = NOTCH_ORDER.indexOf(simRef.current.notch);
        if (idx > 0) {
          handleSetNotch(NOTCH_ORDER[idx - 1]);
        }
      } else if (key === 'x') {
        handleSetNotch('N');
      } else if (e.code === 'Space') {
        e.preventDefault();
        handleEmergencyBrake();
      } else if (key === 'q') {
        handleOpenDoors('left');
      } else if (key === 'e') {
        handleOpenDoors('right');
      } else if (key === 'c') {
        handleCloseDoors();
      } else if (key === 'b') {
        metroAudio.playHorn();
      } else if (key === 'l') {
        const updated = { ...simRef.current, headlightsOn: !simRef.current.headlightsOn };
        simRef.current = updated;
        setSimUi(updated);
      } else if (key === 'r') {
        const updated = { ...simRef.current, wipersOn: !simRef.current.wipersOn };
        simRef.current = updated;
        setSimUi(updated);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        setDockCollapsed((v) => !v);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, handleCloseDoors, handleEmergencyBrake, handleOpenDoors, handleSetNotch]);

  const handleStartL5Practical = () => {
    metroAudio.ensureUnlocked();
    const l5Route = pickL5ExamRoute();
    setLicenseModalOpen(false);
    setMenuOpen(false);
    resetRouteRun(l5Route, true, false);
    setScreen('drive');
    showToast(
      `L5 考核啟動！請手動駕駛淡水信義線：${l5Route.stations.map((s) => s.nameZh).join(' → ')}`,
      'info'
    );
  };

  // Companion Mentor is ONLY shown during License Exam (modal open OR L5 practical exam)
  const mentorVisible = licenseModalOpen || (screen === 'drive' && simUi.l5.active);

  return (
    <div className="fixed inset-0 h-[100dvh] w-screen overflow-hidden bg-[#0B0F17]">
      {/* SCREEN 1: Full-Screen Animated Rainbow Gradient Title Screen */}
      {screen === 'title' && (
        <div className="bg-rainbow-animated relative flex h-full w-full flex-col items-center justify-center p-6 text-center">
          <div className="max-w-xl rounded-2xl border border-white/25 bg-black/55 px-8 py-10 sm:px-10 sm:py-12 shadow-2xl backdrop-blur-md">
            <div className="flex justify-center mb-3">
              <MetroLogo className="h-16 w-16 drop-shadow-lg" />
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white drop-shadow">
              捷運航天站
            </h1>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tracking-wider text-sky-300 drop-shadow">
              第一人稱軌道駕駛模擬器
            </h2>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm font-medium text-white/85">
              <span>目前駕照職稱：</span>
              {isDeveloper ? (
                <span className="font-bold text-amber-300 underline decoration-amber-400">
                  👑 開發人員 (已解鎖全權限)
                </span>
              ) : (
                <span className="font-semibold text-slate-100">{LICENSE_TITLES[licenseLevel]}</span>
              )}
              {(licenseLevel > 0 || isDeveloper) && (
                <button
                  type="button"
                  onClick={handleResetDriverTitle}
                  className="rounded-md border border-white/20 bg-white/10 px-2 py-0.5 text-[11px] font-bold text-slate-300 hover:bg-white/20 hover:text-white active:scale-95 transition-all shadow-sm"
                  title="手動重新歸零職稱（重置後為未授權狀態，可考照或測試連續三擊開始開車的神秘機關）"
                >
                  🔄 重新歸零
                </button>
              )}
            </div>

            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/20 px-4 py-1.5 text-xs sm:text-sm font-bold text-amber-300 shadow">
              <MetroCoinIcon size={18} />
              <span>持有捷運幣：{fleetState.coins} 🪙</span>
            </div>

            <div className="mt-7 flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={handleTitleStartClick}
                className="flex w-64 items-center justify-center gap-2 rounded-xl bg-white px-8 py-3.5 text-base sm:text-lg font-bold text-slate-900 shadow-lg transition-transform hover:scale-[1.02] active:scale-95"
              >
                <Play className="h-5 w-5 fill-slate-900" />
                <span>開始開車</span>
              </button>

              <button
                type="button"
                onClick={() => setAchievementModalOpen(true)}
                className="flex w-64 items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/20 px-6 py-3 text-sm font-semibold text-amber-200 transition-transform hover:bg-amber-500/30 active:scale-95 shadow"
              >
                <Trophy className="h-4 w-4 text-amber-400" />
                <span>🏆 駕駛成就榮譽榜</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  metroAudio.ensureUnlocked();
                  setLicenseModalOpen(true);
                }}
                className="flex w-64 items-center justify-center gap-2 rounded-xl border border-white/35 bg-black/45 px-6 py-2.5 text-xs sm:text-sm font-semibold text-white transition-transform hover:bg-black/65 active:scale-95"
              >
                <Award className="h-4 w-4 text-amber-300" />
                <span>{reviewMode ? 'L1 到 L5 駕照考試複習' : '列車員駕照考試'}</span>
              </button>

              <a
                href="/taipei_metro_offline.html"
                download="捷運航天站_離線單檔版.html"
                className="flex w-64 items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/20 px-6 py-2.5 text-xs sm:text-sm font-semibold text-sky-200 transition-transform hover:bg-sky-500/30 active:scale-95 shadow"
                title="單一完整 HTML 檔案，包含 3D 渲染引擎與音效，無須伺服器與網路即可直接雙擊離線遊玩"
              >
                <Download className="h-4 w-4 text-sky-400" />
                <span>💾 下載單機離線 HTML 版</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* SCREEN 2: Five-Box Route & Terminal Station Selection Screen */}
      {screen === 'select' && (
        <div className="flex h-full w-full flex-col justify-between overflow-y-auto bg-[#0B0F17] p-4 sm:p-6">
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setScreen('title')}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#161D2A] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-[#1E2738] active:scale-95"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>返回主畫面</span>
            </button>

            <div className="text-center">
              <h2 className="text-base sm:text-xl font-bold text-white">選擇營運路線與行駛方向</h2>
              <p className="text-[11px] text-slate-400">點選方向後將進入「列車調度機廠」指派車輛出發</p>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-[#161D2A] px-3 py-1.5 text-xs font-bold text-amber-300">
                <MetroCoinIcon size={16} />
                <span>{fleetState.coins} 幣</span>
              </div>
              <button
                type="button"
                onClick={() => setAchievementModalOpen(true)}
                className="flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-[#161D2A] px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-[#1E2738] active:scale-95"
                title="成就榮譽榜"
              >
                <Trophy className="h-4 w-4 text-amber-400" />
                <span className="hidden md:inline">成就</span>
              </button>
              <button
                type="button"
                onClick={() => setLicenseModalOpen(true)}
                className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#161D2A] px-3.5 py-2 text-xs font-semibold text-slate-100 hover:bg-[#1E2738] active:scale-95"
              >
                <Award className="h-4 w-4 text-amber-400" />
                <span>
                  {isDeveloper
                    ? '駕照 (開發人員)'
                    : reviewMode
                      ? '考試複習'
                      : `駕照 (${LICENSE_TITLES[licenseLevel]})`}
                </span>
              </button>
            </div>
          </div>

          {/* 7 Boxes for the 7 Lines (BL, R, G, O, BR, A, LB) */}
          <div className="mx-auto my-auto grid w-full max-w-7xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 py-6">
            {(['BL', 'R', 'G', 'O', 'BR', 'A', 'LB'] as LineId[]).map((id) => {
              const line = TAIPEI_METRO_LINES[id];
              return (
                <div
                  key={id}
                  className="flex flex-col justify-between rounded-2xl border border-white/15 bg-[#121824] p-5 shadow-xl transition-all hover:border-white/30"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span
                        className="inline-block h-3.5 w-3.5 rounded-full shadow"
                        style={{ backgroundColor: line.color }}
                      />
                      <span className="text-base sm:text-lg font-bold text-white">{line.nameZh}</span>
                      <span className="font-mono-tabular text-xs font-bold text-slate-400">
                        ({line.id})
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mb-5 line-clamp-1">
                      {line.nameEn} · 共 {line.stations.length} 站
                    </p>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleSelectRouteAndGoToDepot(id, 'reverse')}
                      className="w-full rounded-xl border border-white/15 bg-[#1B2436] px-3.5 py-3 text-xs sm:text-sm font-bold text-white transition-transform hover:bg-[#243048] active:scale-95 text-left flex items-center justify-between"
                    >
                      <span>往 {line.reverseTerminalZh}</span>
                      <span className="text-[10px] text-slate-400 font-normal">機廠選車 →</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectRouteAndGoToDepot(id, 'forward')}
                      className="w-full rounded-xl px-3.5 py-3 text-xs sm:text-sm font-bold text-white transition-transform hover:brightness-110 active:scale-95 text-left flex items-center justify-between shadow"
                      style={{ backgroundColor: line.color }}
                    >
                      <span>往 {line.forwardTerminalZh}</span>
                      <span className="text-[10px] text-white/90 font-normal">機廠選車 →</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="text-center text-xs text-slate-500">
            全路線均支援 12 節編組列車與大站島式月台 · 選擇行駛方向後前往機廠整飭出發
          </div>
        </div>
      )}

      {/* SCREEN DEPOT: Train Depot & Yard Customizer */}
      {screen === 'depot' && (
        <DepotYardScreen
          route={route}
          fleetState={fleetState}
          onUpdateFleetState={(next) => {
            setFleetState(next);
            saveFleetState(next);
          }}
          onConfirmDepart={handleConfirmDepartFromDepot}
          onBackToRouteSelect={() => setScreen('select')}
          onShowToast={showToast}
        />
      )}

      {/* SCREEN 3: 3D First-Person Cab View & HUD */}
      {screen === 'drive' && (
        <>
          <div ref={canvasMountRef} className="absolute inset-0 h-full w-full touch-none select-none" />

          {/* Ambient Background Dimming Scrim when Settings or other Modals are open */}
          <div
            className={`pointer-events-none absolute inset-0 z-[15] transition-opacity duration-300 ${
              settingsModalOpen || licenseModalOpen || achievementModalOpen || endWallModalOpen || secretKeyModalOpen
                ? 'bg-black/65 opacity-100'
                : 'bg-black/0 opacity-0'
            }`}
          />

          {webglError && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#0B0F17] text-center p-6">
              <div className="max-w-md rounded-xl border border-white/15 bg-[#121824] p-6">
                <h2 className="text-lg font-bold text-white mb-2">3D 渲染引擎初始化受限</h2>
                <p className="text-sm text-slate-300">
                  偵測到 WebGL 環境暫時中斷或不可用，請重新整理頁面以恢復第一人稱駕駛視野。
                </p>
              </div>
            </div>
          )}

          <CabHud
            route={route}
            sim={simUi}
            scoreState={scoreState}
            coins={fleetState.coins}
            controlMode={controlMode}
            onChangeControlMode={setControlMode}
            activeFocusId={activeFocusId}
            licenseLevel={licenseLevel}
            isDeveloper={isDeveloper}
            reviewMode={reviewMode}
            dockCollapsed={dockCollapsed}
            broadcastBanner={broadcastBanner}
            toast={toast}
            lowLicenseWarningOpen={false}
            cam01Ref={cam01Ref}
            cam02Ref={cam02Ref}
            isInspectingPlatform={isInspectingPlatform}
            platformWalkProgress={platformWalkProgress}
            staffGateUnlocked={staffGateUnlocked}
            onTogglePlatformInspection={handleTogglePlatformInspection}
            onStepPlatformWalk={handleStepPlatformWalk}
            onUnlockStaffGate={handleUnlockStaffGate}
            onResetCabLook={handleResetCabLook}
            onToggleLookPlatform={handleToggleLookPlatform}
            onRefuelTrain={handleRefuelTrain}
            onRepairTrain={handleRepairTrain}
            cameraViewMode={cameraViewMode}
            onChangeCameraViewMode={handleCameraViewChange}
            onOpenEndWallSystem={() => setEndWallModalOpen(true)}
            currentTrainCode={
              TRAIN_FLEET.find((t) => t.id === fleetState.selectedTrainId)?.code || 'C381'
            }
            onOpenSettings={() => setSettingsModalOpen(true)}
            onCycleSkipMode={handleCycleSkipMode}
            onToggleDock={() => setDockCollapsed((v) => !v)}
            onOpenLicenseModal={() => setLicenseModalOpen(true)}
            onStartDriving={handleCabStartDriving}
            onSetNotch={handleSetNotch}
            onToggleAto={handleToggleAto}
            onToggleCruise={handleToggleCruise}
            onEmergencyBrake={handleEmergencyBrake}
            onOpenDoors={handleOpenDoors}
            onCloseDoors={handleCloseDoors}
            onToggleHeadlights={() => {
              const updated = { ...simRef.current, headlightsOn: !simRef.current.headlightsOn };
              simRef.current = updated;
              setSimUi(updated);
            }}
            onToggleWipers={() => {
              const updated = { ...simRef.current, wipersOn: !simRef.current.wipersOn };
              simRef.current = updated;
              setSimUi(updated);
            }}
            onHorn={() => metroAudio.playHorn()}
            onCloseLowLicenseWarning={() => setLowLicenseWarningOpen(false)}
            onSkipDecision={handleSkipDecision}
            onRestartRun={() => {
              if (simUi.l5.active) {
                handleStartL5Practical();
              } else {
                resetRouteRun(routeRef.current, false, false);
              }
            }}
            onExitL5ToNormal={() => {
              setScreen('select');
              showToast('已離開 L5 實戰考核。', 'info');
            }}
          />

          <EndWallMonitorSystem
            isOpen={endWallModalOpen}
            onClose={() => setEndWallModalOpen(false)}
            route={route}
            sim={simUi}
            currentTrain={
              TRAIN_FLEET.find((t) => t.id === fleetState.selectedTrainId) || TRAIN_FLEET[0]
            }
            staffGateUnlocked={staffGateUnlocked}
            onUnlockStaffGate={handleUnlockStaffGate}
            onPointAndCallConfirm={handlePointAndCallConfirm}
            isInspectingPlatform={isInspectingPlatform}
          />
        </>
      )}

      {/* Global Slide-In Toast on Title / Select screens */}
      {screen !== 'drive' && toast && (
        <div
          className={`fixed left-1/2 top-5 z-[70] -translate-x-1/2 rounded-lg border px-4 py-2.5 text-xs font-semibold shadow-xl ${
            toast.variant === 'warning'
              ? 'border-red-400/50 bg-red-950/95 text-red-100'
              : toast.variant === 'success'
                ? 'border-emerald-400/50 bg-emerald-950/95 text-emerald-100'
                : 'border-sky-400/50 bg-[#121824]/95 text-slate-100'
          }`}
          role="status"
        >
          {toast.message}
        </div>
      )}

      {/* Pre-Departure Mandatory 3s Safety Notice Modal (行前通知) */}
      {pendingDepart && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-amber-400/40 bg-[#121824] p-7 shadow-2xl">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border-2 border-amber-400 bg-amber-500/20">
              <AlertTriangle className="h-8 w-8 text-amber-400" />
            </div>
            <h3 className="text-center text-xl font-bold tracking-wide text-white mb-4">
              行前通知
            </h3>
            <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#0B0F17] p-4 text-sm leading-relaxed text-slate-200 mb-6">
              <p>1. 本列車限時最高時速為500公里每小時。</p>
              <p>2. 本列車增設防呆裝置進站前-離站後-行進時，均無法開啟車門。</p>
              <p>3. 本列車為模擬駕駛，現實之中請勿模仿。</p>
            </div>
            <p className="text-center text-xs text-amber-300/90 mb-4 font-mono-tabular">
              {preDepartCountdown > 0
                ? `請詳閱行前通知，${preDepartCountdown} 秒後才可關閉與發車`
                : `即將出發：${TAIPEI_METRO_LINES[pendingDepart.lineId].nameZh} 往 ${
                    pendingDepart.direction === 'forward'
                      ? TAIPEI_METRO_LINES[pendingDepart.lineId].forwardTerminalZh
                      : TAIPEI_METRO_LINES[pendingDepart.lineId].reverseTerminalZh
                  }`}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={preDepartCountdown > 0}
                onClick={() => setPendingDepart(null)}
                className={`rounded-xl border px-4 py-3 text-sm font-bold transition-transform ${
                  preDepartCountdown > 0
                    ? 'border-white/10 bg-[#1A202C] text-slate-500 cursor-not-allowed'
                    : 'border-white/20 bg-[#1B2436] text-slate-200 hover:bg-[#243048] active:scale-95'
                }`}
              >
                返回
              </button>
              <button
                type="button"
                disabled={preDepartCountdown > 0}
                onClick={handleConfirmPreDepart}
                className={`rounded-xl px-4 py-3 text-sm font-bold transition-transform ${
                  preDepartCountdown > 0
                    ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                    : 'bg-[#0070BD] text-white hover:bg-[#0284C7] active:scale-95'
                }`}
              >
                {preDepartCountdown > 0 ? `我知道了 (${preDepartCountdown}s)` : '我知道了'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Glass HUD Low-License Warning (< L3) */}
      {lowLicenseWarningOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-md rounded-xl border border-white/20 bg-[#141B29]/95 p-6 text-center shadow-2xl">
            <AlertTriangle className="mx-auto h-10 w-10 text-amber-400 mb-3" />
            <h3 className="text-base font-bold text-white mb-2">駕照權限不足</h3>
            <p className="text-sm text-slate-200 leading-relaxed mb-5">
              親愛的駕駛員，您的駕照等級過低，無法進行實際演練哦。
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setLowLicenseWarningOpen(false)}
                className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 active:scale-95 transition-transform"
              >
                我知道了
              </button>
              <button
                type="button"
                onClick={() => {
                  setLowLicenseWarningOpen(false);
                  setLicenseModalOpen(true);
                }}
                className="rounded-lg bg-[#0070BD] px-4 py-2 text-xs font-bold text-white hover:bg-[#0284C7] active:scale-95 transition-transform"
              >
                前往駕照考試
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exam-Only Companion Mentor (ONLY appears during L1-L4 modal or L5 practical exam!) */}
      <CompanionMentor
        visible={mentorVisible}
        isL5Practical={screen === 'drive' && simUi.l5.active}
        speedKmh={simUi.speedKmh}
        distToNextStation={simUi.distToNextStation}
        doorStatus={simUi.doorStatus}
        l5ClosingWarning={simUi.l5.doorCloseWarningActive}
      />

      {/* L1-L5 License Exam & ZL Password Review Modal */}
      <LicenseExamModal
        isOpen={licenseModalOpen}
        currentLevel={licenseLevel}
        reviewMode={reviewMode}
        justPassedL5={justPassedL5}
        onClose={() => setLicenseModalOpen(false)}
        onPassTheoryLevel={(lvl) => {
          setIsDeveloper(false);
          try {
            localStorage.removeItem('metro_is_dev');
            localStorage.setItem('metro_title_timestamp', String(Date.now()));
          } catch {}
          setLicenseLevel((prev) => (lvl > prev ? lvl : prev));
        }}
        onStartL5Practical={handleStartL5Practical}
        onUnlockWithZlPassword={(isDev) => {
          setLicenseLevel(5);
          setReviewMode(true);
          try {
            localStorage.setItem('metro_title_timestamp', String(Date.now()));
          } catch {}
          if (isDev) {
            setIsDeveloper(true);
            try {
              localStorage.setItem('metro_is_dev', 'true');
            } catch {}
            setFleetState((prev) => awardSecretCodeCoins(prev, 8000));
            showToast('👑 特殊身分驗證成功：已授予【開發人員】稱號並獲取 8,000 捷運幣！（2.5 小時有效）', 'success');
          } else {
            setIsDeveloper(false);
            try {
              localStorage.removeItem('metro_is_dev');
            } catch {}
            setFleetState((prev) => awardSecretCodeCoins(prev, 3000));
            showToast('🌟 免試密碼 142857 驗證成功！已晉升【行車專員】，並獲贈 3,000 捷運幣！（2.5 小時有效）', 'success');
          }
        }}
        onShowToast={showToast}
      />

      {/* Settings Modal (Volume slider, Audio & Speech switches, Route selector, Skip modes) */}
      <SettingsModal
        isOpen={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        volume={volume}
        onVolumeChange={handleVolumeChange}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        speechEnabled={speechEnabled}
        onToggleSpeech={handleToggleSpeech}
        skipMode={simUi.skipMode}
        onSkipModeChange={handleSkipModeChangeInSettings}
        currentLineId={route.lineId}
        onSelectRoute={handleSelectRouteInSettings}
        onOpenAchievements={() => {
          setSettingsModalOpen(false);
          setAchievementModalOpen(true);
        }}
        onReturnToTitle={handleReturnToTitle}
      />

      {/* Achievements Honored Trophy Modal */}
      <AchievementModal
        isOpen={achievementModalOpen}
        onClose={() => setAchievementModalOpen(false)}
        progressData={achievementsProgress}
        onClaimReward={handleClaimAchievementReward}
        onClaimAllRewards={handleClaimAllAchievementRewards}
      />

      {/* Secret Easter Egg Key Modal (Triple click "開始開車" -> "DJ66" -> +6666 coins) */}
      {secretKeyModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-sky-400/40 bg-[#121824] p-6 shadow-2xl text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-sky-400/40 bg-sky-500/20 text-sky-300">
              <Key className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-white mb-1">
              內部指令金鑰終端
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              請輸入系統授權金鑰以執行特權指令
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const code = secretKeyInput.trim();
                if (code.toUpperCase() === 'DJ66') {
                  setFleetState((fs) => awardCoins(fs, 6666));
                  metroAudio.playBuzzer();
                  showToast('🎉 特權指令驗證成功！已成功獲得 6,666 捷運幣！', 'success');
                  setSecretKeyModalOpen(false);
                  setSecretKeyInput('');
                  setSecretKeyError(null);
                } else {
                  setSecretKeyError('金鑰驗證錯誤，權限未開放！');
                }
              }}
              className="space-y-4"
            >
              <div>
                <input
                  type="text"
                  autoFocus
                  placeholder="輸入金鑰"
                  value={secretKeyInput}
                  onChange={(e) => {
                    setSecretKeyInput(e.target.value);
                    setSecretKeyError(null);
                  }}
                  className="w-full rounded-xl border border-white/20 bg-[#0B0F17] px-4 py-2.5 text-center font-mono text-base font-bold tracking-widest text-white uppercase placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                />
                {secretKeyError && (
                  <p className="mt-1.5 text-xs font-semibold text-rose-400">{secretKeyError}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSecretKeyModalOpen(false);
                    setSecretKeyInput('');
                    setSecretKeyError(null);
                  }}
                  className="rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-slate-300 hover:bg-white/10 active:scale-95 transition-transform"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#0070BD] py-2.5 text-xs font-bold text-white hover:bg-[#0284C7] active:scale-95 transition-transform shadow"
                >
                  確認驗證
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mobile Landscape Orientation Prompt */}
      {isPortrait && !dismissPortraitPrompt && (
        <div className="fixed inset-x-4 top-4 z-[9999] flex items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-slate-950/95 p-3.5 text-white shadow-2xl backdrop-blur-md sm:hidden">
          <div className="flex items-center gap-3">
            <span className="text-2xl animate-pulse">🔄📱</span>
            <div className="text-left text-xs">
              <p className="font-bold text-amber-300">建議旋轉為橫屏模式</p>
              <p className="text-slate-300 text-[11px] leading-tight mt-0.5">
                請將手機旋轉為橫向以獲得最佳全景駕駛視野與完整儀表佈局！
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDismissPortraitPrompt(true)}
            className="shrink-0 rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/30 active:scale-95 border border-amber-400/30"
          >
            知道了
          </button>
        </div>
      )}
      <Analytics />
    </div>
  );
}
