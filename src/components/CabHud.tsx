import React from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  DoorClosed,
  DoorOpen,
  FastForward,
  Gamepad2,
  Gauge,
  Keyboard,
  Lightbulb,
  Lock,
  Navigation,
  Settings,
  ShieldAlert,
  Smartphone,
  Tv,
  Wind,
  Zap,
} from 'lucide-react';
import {
  ActiveRoute,
} from '../data/taipeiMetroData';
import {
  DoorSide,
  MAX_TRAIN_SPEED_KMH,
  Notch,
  NOTCH_ORDER,
  SkipMode,
  TrainSimState,
} from '../sim/trainPhysics';
import { DriverScoreState, getGradeBadgeColor } from '../sim/driverScoring';
import { calculateElectricalState } from '../sim/tractionElectrical';
import { LICENSE_TITLES, LicenseLevel } from './LicenseExamModal';
import { MetroCoinIcon } from './MetroCoinIcon';
import { calculateRefuelCost, isSuvOrSpecialTrain, TRAIN_FLEET } from '../sim/economy';
import { metroAudio } from '../audio/metroAudio';
import { MetroSiDisplay } from './MetroSiDisplay';

export interface ToastNotice {
  id: number;
  message: string;
  variant: 'info' | 'warning' | 'success';
}

export interface TransferItem {
  lineCode: string;
  nameZh: string;
  nameEn: string;
  color: string;
}

export interface BroadcastBanner {
  zh: string;
  en: string;
  kind?: 'departure' | 'transfer' | 'doors';
  transfers?: TransferItem[];
  doorSide?: 'left' | 'right';
}

export type ControlMode = 'gamepad' | 'keyboard' | 'touch';

interface CabHudProps {
  route: ActiveRoute;
  sim: TrainSimState;
  scoreState: DriverScoreState;
  coins: number;
  controlMode: ControlMode;
  onChangeControlMode: (mode: ControlMode) => void;
  activeFocusId: string;
  licenseLevel: LicenseLevel;
  isDeveloper?: boolean;
  reviewMode: boolean;
  dockCollapsed: boolean;
  broadcastBanner: BroadcastBanner | null;
  toast: ToastNotice | null;
  lowLicenseWarningOpen: boolean;
  cam01Ref?: React.RefObject<HTMLCanvasElement | null>;
  cam02Ref?: React.RefObject<HTMLCanvasElement | null>;
  // Platform inspection & free look
  isInspectingPlatform?: boolean;
  platformWalkProgress?: number;
  staffGateUnlocked?: boolean;
  onTogglePlatformInspection?: () => void;
  onStepPlatformWalk?: (delta: number) => void;
  onUnlockStaffGate?: (code: string) => boolean;
  onResetCabLook?: () => void;
  onToggleLookPlatform?: () => void;
  onRefuelTrain?: () => void;
  onRepairTrain?: () => void;
  currentTrainCode?: string;
  // Camera view modes (Cab 1st Person, Chase 3rd Person, Platform Walk)
  cameraViewMode?: 'cab' | 'chase' | 'platform';
  onChangeCameraViewMode?: (mode: 'cab' | 'chase' | 'platform') => void;
  onOpenEndWallSystem?: () => void;
  // Standard callbacks
  onOpenSettings: () => void;
  onCycleSkipMode: () => void;
  onToggleDock: () => void;
  onOpenLicenseModal: () => void;
  onStartDriving: () => void;
  onSetNotch: (notch: Notch) => void;
  onToggleAto: () => void;
  onToggleCruise: () => void;
  onEmergencyBrake: () => void;
  onOpenDoors: (side: DoorSide) => void;
  onCloseDoors: () => void;
  onToggleHeadlights: () => void;
  onToggleWipers: () => void;
  onHorn: () => void;
  onCloseLowLicenseWarning: () => void;
  onSkipDecision: (skip: boolean) => void;
  onRestartRun: () => void;
  onExitL5ToNormal: () => void;
}

export const CabHud: React.FC<CabHudProps> = ({
  route,
  sim,
  scoreState,
  coins,
  controlMode,
  onChangeControlMode,
  activeFocusId,
  licenseLevel,
  isDeveloper = false,
  reviewMode,
  dockCollapsed,
  broadcastBanner,
  toast,
  lowLicenseWarningOpen,
  cam01Ref,
  cam02Ref,
  isInspectingPlatform = false,
  platformWalkProgress = 0,
  staffGateUnlocked = false,
  onTogglePlatformInspection,
  onStepPlatformWalk,
  onUnlockStaffGate,
  onResetCabLook,
  onToggleLookPlatform,
  onRefuelTrain,
  onRepairTrain,
  currentTrainCode = 'C381',
  cameraViewMode = 'cab',
  onChangeCameraViewMode,
  onOpenEndWallSystem,
  onOpenSettings,
  onCycleSkipMode,
  onToggleDock,
  onOpenLicenseModal,
  onStartDriving,
  onSetNotch,
  onToggleAto,
  onToggleCruise,
  onEmergencyBrake,
  onOpenDoors,
  onCloseDoors,
  onToggleHeadlights,
  onToggleWipers,
  onHorn,
  onCloseLowLicenseWarning,
  onSkipDecision,
  onRestartRun,
  onExitL5ToNormal,
}) => {
  const [showGateUnlockModal, setShowGateUnlockModal] = React.useState(false);
  const [gateCodeInput, setGateCodeInput] = React.useState('');
  const [gateErrorMsg, setGateErrorMsg] = React.useState('');
  const nextStation = route.stations[sim.nextStationIndex];
  const dockedStation =
    sim.dockedStationIndex !== null ? route.stations[sim.dockedStationIndex] : null;
  const activeStation = dockedStation ?? nextStation;
  const platformSideLabel = activeStation?.doorSide === 'right' ? '右側開門' : '左側開門';
  const doorsLockedBySpeed = sim.speedKmh > 1;
  const doorsAreOpenOrMoving = sim.doorStatus !== 'CLOSED';
  const showCctv = sim.doorStatus !== 'CLOSED';
  const pendingSkipStation =
    sim.pendingSkipPromptStationIdx !== null
      ? route.stations[sim.pendingSkipPromptStationIdx]
      : null;

  const speedPct = Math.min(100, (sim.speedKmh / MAX_TRAIN_SPEED_KMH) * 100);

  const etaText = (() => {
    if (sim.distToNextStation <= 2) return '已到站';
    if (sim.speedKmh < 1) return '停靠/待機中';
    const secs = Math.ceil(sim.distToNextStation / (sim.speedKmh / 3.6));
    if (secs >= 60) {
      const mins = Math.floor(secs / 60);
      const rem = secs % 60;
      return `約 ${mins} 分 ${rem} 秒`;
    }
    return `約 ${secs} 秒`;
  })();

  const skipModeLabel = (() => {
    switch (sim.skipMode) {
      case 'SKIP_ALL':
        return { text: '各站皆跳過', color: 'text-amber-400 border-amber-400/40 bg-amber-500/15' };
      case 'ASK_EACH':
        return { text: '選擇是否跳站', color: 'text-sky-300 border-sky-400/40 bg-sky-500/15' };
      case 'ALL_STOP':
      default:
        return { text: '各站皆停', color: 'text-emerald-300 border-emerald-400/40 bg-emerald-500/15' };
    }
  })();

  const gradeColor = getGradeBadgeColor(scoreState.grade);
  const electrical = calculateElectricalState(sim.notch, sim.speedKmh);

  const currentTrainDef =
    TRAIN_FLEET.find((t) => t.code.toUpperCase() === currentTrainCode.toUpperCase()) || TRAIN_FLEET[0];
  const isSpecialTrain = isSuvOrSpecialTrain(currentTrainDef);
  const refuelCost = calculateRefuelCost(sim.fuelLevel ?? 100, isSpecialTrain);

  const getFocusClass = (id: string) => {
    if (controlMode === 'gamepad' && activeFocusId === id) {
      return 'ring-2 ring-amber-400 ring-offset-2 ring-offset-slate-900 shadow-[0_0_14px_rgba(251,191,36,0.85)] scale-[1.03] relative z-10 transition-transform';
    }
    return '';
  };

  const renderFocusBadge = (id: string) => {
    if (controlMode === 'gamepad' && activeFocusId === id) {
      return (
        <span className="absolute -top-2.5 -right-1 z-20 rounded bg-amber-400 px-1 py-0.5 text-[9px] font-mono-tabular font-bold text-slate-950 shadow-md">
          B
        </span>
      );
    }
    return null;
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between select-none">
      {/* CLEAN TOP TELEMETRY BAR: Next Station, Speed & ETA/Dist (Hidden when inspecting platform on foot) */}
      {!isInspectingPlatform && (
        <div
          className="pointer-events-auto flex flex-col"
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0D121B]/95 px-4 py-2.5">
          {/* Left: Line Badge & Current Route & Train Model Badge */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-2 rounded-lg border border-white/15 bg-[#161D2A] px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap shrink-0">
              <span
                className="inline-block h-3 w-3 rounded-sm"
                style={{ backgroundColor: route.lineColor }}
              />
              <span>
                {route.lineNameZh} ({route.lineId})
              </span>
              <span className="text-slate-400">· 往 {route.destinationZh}</span>
            </div>

            {/* Prominent Train Model Badge */}
            <div
              className="flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-[#162235] px-2.5 py-1.5 text-xs font-bold text-sky-200 whitespace-nowrap shadow-sm"
              title={`配屬車型：${currentTrainDef.nameZh} (${currentTrainDef.code})\n${currentTrainDef.description}`}
            >
              <div
                className="relative flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-xs border border-white/30 overflow-hidden"
                style={{ backgroundColor: currentTrainDef.defaultBodyColor }}
              >
                <div
                  className="absolute inset-y-0.5 w-1 rounded-xs"
                  style={{ backgroundColor: currentTrainDef.defaultDoorColor }}
                />
              </div>
              <span className="text-white font-bold">{currentTrainDef.nameZh}</span>
              <span className="font-mono-tabular text-[10px] text-sky-300 font-bold">[{currentTrainDef.code}]</span>
            </div>
          </div>

          {/* Center: Next Station · Speed · ETA & Dist · Live Grade */}
          <div className="flex flex-wrap items-center gap-3.5 text-xs sm:text-sm text-slate-200">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="text-slate-400">下一站</span>
              <span className="font-bold text-white">
                {nextStation?.code} {nextStation?.nameZh}
              </span>
              {activeStation && (
                <span className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[11px] font-semibold text-sky-300">
                  {platformSideLabel}
                </span>
              )}
              {activeStation && activeStation.transfers.length > 0 && (
                <span className="flex items-center gap-1">
                  {activeStation.transfers.map((tr) => (
                    <span
                      key={tr.lineCode}
                      title={`轉乘 ${tr.nameZh}`}
                      className="rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-950"
                      style={{ backgroundColor: tr.color }}
                    >
                      轉{tr.lineCode}
                    </span>
                  ))}
                </span>
              )}
            </div>

            <span className="text-slate-600" aria-hidden="true">|</span>

            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="text-slate-400">時速</span>
              <span className="font-mono-tabular font-bold text-white">
                {sim.speedKmh.toFixed(1)} km/h
              </span>
            </div>

            <span className="text-slate-600" aria-hidden="true">|</span>

            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="text-slate-400">預計到站</span>
              <span className="font-mono-tabular font-bold text-sky-300">
                {etaText}
              </span>
              <span className="font-mono-tabular text-xs text-slate-400">
                (Dist: {Math.round(sim.distToNextStation)} m)
              </span>
            </div>

            <span className="text-slate-600" aria-hidden="true">|</span>

            {/* Live Score & Grade Badge */}
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="text-slate-400">評分</span>
              <span className="font-mono-tabular font-bold text-white">
                {scoreState.currentScore}
              </span>
              <span
                className="font-bold text-xs px-2 py-0.5 rounded-md border shadow-sm font-mono-tabular"
                style={{
                  color: gradeColor,
                  borderColor: gradeColor,
                  backgroundColor: `${gradeColor}20`,
                }}
              >
                {scoreState.grade}
              </span>
            </div>
          </div>

          {/* Right: Driver Title, Metro Coins & Settings Button */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Driver License / Title Badge */}
            <div className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#161D2A] px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap">
              <Award className="h-3.5 w-3.5 text-amber-400" />
              <span className={isDeveloper ? "text-amber-300 font-bold" : "text-sky-300 font-bold"}>
                {isDeveloper ? '👑 開發人員' : (licenseLevel >= 5 ? '🏅 行車專員' : LICENSE_TITLES[licenseLevel] || '行車專員')}
              </span>
            </div>

            {/* Metro Coins Balance */}
            <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-[#161D2A] px-3 py-1.5 text-xs font-bold text-amber-300 shadow-sm">
              <MetroCoinIcon className="h-4 w-4" />
              <span className="font-mono-tabular">{coins} 幣</span>
            </div>

            <button
              type="button"
              onClick={onOpenSettings}
              className={`flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#161D2A] px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-[#202A3D] hover:text-white active:scale-95 transition-all ${getFocusClass('focus-settings')}`}
              aria-label="開啟系統設定"
              title="開啟系統設定（遊戲暫停）"
            >
              {renderFocusBadge('focus-settings')}
              <Settings className="h-4 w-4 text-sky-400" />
              <span>設定</span>
            </button>
          </div>
        </header>

        {/* L5 Strict Practical Status Strip */}
        {sim.l5.active && !sim.l5.failed && !sim.l5.passed && (
          <div className="flex items-center justify-between border-b border-red-500/30 bg-red-950/85 px-4 py-1.5 text-xs text-red-100">
            <div className="flex items-center gap-3">
              <span className="font-bold text-red-300">L5 實戰考核進行中（淡水信義線 3 站）</span>
              <span>
                路線：{route.stations.map((s) => s.nameZh).join(' → ')}
              </span>
              <span className="font-mono-tabular">
                已完成停站：{sim.l5.stopsCompleted}/{sim.l5.totalRequiredStops} · 限速 85 km/h
              </span>
            </div>
            <div className="flex items-center gap-3">
              {sim.l5.awaitingDoorOpen && (
                <span className="font-mono-tabular font-bold text-amber-300">
                  請於 {Math.max(0, Math.ceil(sim.l5.doorOpenDeadlineSec))} 秒內開門
                </span>
              )}
              {sim.l5.doorCloseWarningActive && (
                <span className="font-mono-tabular font-bold text-amber-300">
                  聽到警示音！請立即關門
                </span>
              )}
              <button
                type="button"
                onClick={onExitL5ToNormal}
                className="rounded border border-white/20 px-2 py-0.5 text-[11px] hover:bg-white/10 active:scale-95"
              >
                退出考核
              </button>
            </div>
          </div>
        )}


        {/* Authentic Taipei Metro In-Car SI Top LED Display (Replaces yellow popup banner) */}
        <div className="mx-auto mt-2 w-full max-w-4xl px-3 pointer-events-auto">
          <MetroSiDisplay
            route={route}
            sim={sim}
            broadcastBanner={broadcastBanner}
          />
        </div>
      </div>
      )}

      {/* MIDDLE VIEWPORT OVERLAYS: Toast, CCTV CAM-01/02, Glass Modals */}
      <div className="relative flex-1 pointer-events-none">
        {/* 3-Second Slide-In Toast Banner */}
        {toast && (
          <div
            className={`pointer-events-auto mx-auto mt-3 w-fit max-w-lg rounded-lg border px-4 py-2.5 text-xs font-semibold shadow-xl transition-all duration-200 ${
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

        {/* Driving View: Quick get-off & end wall monitor buttons (Only shown inside cab) */}
        {!isInspectingPlatform && (
          <div
            className="pointer-events-auto absolute left-4 top-16 flex flex-col gap-2"
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/20 bg-[#0D121B]/90 p-2 shadow-xl backdrop-blur-md">
              {/* Step out of cab onto platform deck (available when stopped at station) */}
              {sim.speedKmh < 0.5 && onTogglePlatformInspection && (
                <button
                  type="button"
                  onClick={onTogglePlatformInspection}
                  className="flex items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-600/90 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 active:scale-95 shadow transition-all"
                  title="列車已停妥，開啟駕駛室側門走上月台巡視"
                >
                  <DoorOpen className="h-4 w-4" />
                  <span>🚪 下車巡視月台</span>
                </button>
              )}

              {/* End Wall Gate & Driving CCTV Monitor Modal button */}
              {onOpenEndWallSystem && (
                <button
                  type="button"
                  onClick={onOpenEndWallSystem}
                  className="flex items-center gap-1.5 rounded-lg border border-indigo-400/50 bg-indigo-600/85 px-3 py-1.5 text-xs font-bold text-indigo-100 hover:bg-indigo-500 active:scale-95 transition-all shadow"
                  title="開啟月台端牆門密碼鎖、安全迴路指示燈與 4 分割 CCTV 監視系統"
                >
                  <Tv className="h-3.5 w-3.5 text-indigo-200" />
                  <span>📺 端牆門與監視器</span>
                </button>
              )}
            </div>
            <span className="text-[10px] text-slate-400/80 px-1 select-none">
              💡 手指滑動螢幕或手柄右搖桿可 360° 上下左右自由環視
            </span>
          </div>
        )}

        {/* Platform Walking & Inspection Control Bar (when stepping out on platform) */}
        {isInspectingPlatform && (
          <div
            className="pointer-events-auto fixed top-6 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2.5 rounded-2xl border border-sky-400/60 bg-[#0E1626]/95 p-4 shadow-2xl backdrop-blur-md"
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Navigation className="h-4 w-4 text-sky-400" />
              <span>月台現場實體巡視中 · 駕駛側門已開啟</span>
              <span className="rounded bg-sky-500/20 px-2 py-0.5 text-xs text-sky-300 font-mono-tabular">
                位置：{Math.round(platformWalkProgress * 100)}%
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onStepPlatformWalk?.(-0.2)}
                disabled={platformWalkProgress <= 0}
                className="rounded-lg border border-white/20 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-40 active:scale-95 transition-all"
              >
                ⬅️ 走回車廂門口
              </button>
              <div className="w-36 h-2 bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all duration-150"
                  style={{ width: `${Math.max(5, platformWalkProgress * 100)}%` }}
                />
              </div>
              <button
                type="button"
                onClick={() => onStepPlatformWalk?.(0.2)}
                disabled={platformWalkProgress >= 1}
                className="rounded-lg border border-white/20 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-40 active:scale-95 transition-all"
              >
                走向監視螢幕/管制門 ➡️
              </button>
            </div>

            {/* Actions on platform: Get-on button & End Wall Gate */}
            <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
              <button
                type="button"
                onClick={onTogglePlatformInspection}
                className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 active:scale-95 transition-all shadow border border-emerald-400/40"
              >
                🚶 上車回駕駛室
              </button>

              {staffGateUnlocked ? (
                <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 bg-emerald-500/20 px-3 py-1 rounded-lg border border-emerald-500/40">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  端牆門已解鎖（向外開啟 90°）
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenEndWallSystem) {
                      onOpenEndWallSystem();
                    } else {
                      setGateCodeInput('');
                      setGateErrorMsg('');
                      setShowGateUnlockModal(true);
                    }
                  }}
                  className="flex items-center gap-1.5 text-xs font-bold text-amber-300 bg-amber-500/20 px-3.5 py-1.5 rounded-lg border border-amber-400/50 hover:bg-amber-500/30 active:scale-95 transition-all shadow"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>端牆門鎖定中 · 點擊輸入車型編號解鎖</span>
                </button>
              )}

              {onOpenEndWallSystem && (
                <button
                  type="button"
                  onClick={onOpenEndWallSystem}
                  className="flex items-center gap-1.5 text-xs font-bold text-indigo-300 bg-indigo-500/20 px-3 py-1.5 rounded-lg border border-indigo-400/50 hover:bg-indigo-500/30 active:scale-95 transition-all shadow"
                >
                  <Tv className="h-3.5 w-3.5 text-indigo-300" />
                  <span>📺 端牆門監視面板 & 密碼解鎖</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Staff Security Gate Keypad Modal (Image 2: 輸入列車型號解鎖) */}
        {showGateUnlockModal && (
          <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-sky-400/40 bg-[#0E1626] p-5 shadow-2xl text-slate-100">
              <div className="flex items-center gap-2 text-sky-400 text-xs font-bold mb-1">
                <Lock className="h-4 w-4" />
                <span>站務管制門通行安全查驗</span>
              </div>
              <h3 className="text-base font-bold text-white mb-1">
                請輸入目前駕駛之列車型號
              </h3>
              <p className="text-xs text-slate-400 mb-3">
                依據捷運安全防護準則，需輸入正確車型代碼（例如：C381、C371、C301、1000型）以開啟月台端部防護阻隔門。
              </p>

              <input
                type="text"
                value={gateCodeInput}
                onChange={(e) => {
                  setGateCodeInput(e.target.value);
                  setGateErrorMsg('');
                }}
                placeholder={`請輸入車型（提示：${currentTrainCode}）`}
                className="w-full rounded-xl border border-white/20 bg-slate-900/90 px-3.5 py-2.5 text-sm font-mono-tabular font-bold text-white uppercase placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />

              {gateErrorMsg && (
                <div className="mt-2 text-xs font-semibold text-red-400">{gateErrorMsg}</div>
              )}

              <div className="mt-4 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowGateUnlockModal(false)}
                  className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/5 active:scale-95"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const ok = onUnlockStaffGate?.(gateCodeInput);
                    if (ok) {
                      setShowGateUnlockModal(false);
                    } else {
                      setGateErrorMsg(`列車型號不符！請輸入正確型號（例如：${currentTrainCode}）`);
                    }
                  }}
                  className="rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-bold text-white hover:bg-sky-400 active:scale-95 shadow"
                >
                  確認驗證並解鎖
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Station Approach Stop Accuracy Guide when < 120m */}
        {!sim.skippedStations[sim.nextStationIndex] &&
          sim.distToNextStation > 0 &&
          sim.distToNextStation < 120 &&
          sim.speedKmh > 0.2 && (
            <div className="mx-auto mt-4 w-fit min-w-72 rounded-lg border border-white/15 bg-[#0D121B]/90 px-4 py-2 text-center shadow-lg">
              <div className="text-[11px] text-slate-400">
                進站對位目標 · {nextStation?.nameZh}（{platformSideLabel}）
              </div>
              <div className="font-mono-tabular text-lg font-bold text-amber-300">
                剩餘 {sim.distToNextStation.toFixed(1)} m
              </div>
              {nextStation && nextStation.transfers.length > 0 && (
                <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-slate-200">
                  <span className="text-amber-300 font-semibold">轉乘</span>
                  {nextStation.transfers.map((tr) => (
                    <span
                      key={tr.lineCode}
                      className="rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-950"
                      style={{ backgroundColor: tr.color }}
                    >
                      {tr.lineCode} {tr.nameZh}
                    </span>
                  ))}
                  <span className="text-amber-200 font-semibold">請在本站換車</span>
                </div>
              )}
            </div>
          )}

        {/* ATO Standby / Manual Door Open-Close Prompt when stopped at station */}
        {sim.awaitingManualDoorCycle &&
          dockedStation &&
          !sim.routeCompleted &&
          !sim.l5.failed && (
            <div className="mx-auto mt-4 w-fit max-w-xl rounded-lg border border-amber-400/40 bg-[#0D121B]/95 px-4 py-2 text-center shadow-xl">
              {sim.doorStatus === 'CLOSED' ? (
                <div className="text-xs sm:text-sm font-bold text-amber-300">
                  {sim.atoEnabled ? 'ATO 待機中 · ' : `已停靠 ${dockedStation.nameZh} · `}
                  請手動開啟
                  <span className="mx-1 text-white underline underline-offset-4">
                    {dockedStation.doorSide === 'left' ? '左側車門 (Q)' : '右側車門 (E)'}
                  </span>
                </div>
              ) : sim.openedDoorSide && sim.openedDoorSide !== dockedStation.doorSide ? (
                <div className="text-xs sm:text-sm font-bold text-red-300">
                  開錯側門！本站月台位於
                  <span className="mx-1 text-white">
                    {dockedStation.doorSide === 'left' ? '左側 (Q)' : '右側 (E)'}
                  </span>
                  ，請先按下「關門 (C)」再開啟正確側車門！
                </div>
              ) : (
                <div className="text-xs sm:text-sm font-bold text-emerald-300">
                  已開啟{sim.openedDoorSide === 'left' ? '左' : '右'}側車門 · 確認月台監視器後請手動按下「關門 (C)」
                  {sim.atoEnabled && (
                    <span className="ml-1 text-sky-300">（關門後 ATO 將自動發車）</span>
                  )}
                </div>
              )}
              {dockedStation.transfers.length > 0 && (
                <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-slate-300">
                  <span>轉乘</span>
                  {dockedStation.transfers.map((tr) => (
                    <span
                      key={tr.lineCode}
                      className="rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-950"
                      style={{ backgroundColor: tr.color }}
                    >
                      {tr.lineCode} {tr.nameZh}
                    </span>
                  ))}
                  <span className="text-amber-300 font-semibold">請在本站換車</span>
                </div>
              )}
            </div>
          )}

        {/* Glass HUD Dialog: Low License Level Warning (< L3) */}
        {lowLicenseWarningOpen && (
          <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-md rounded-xl border border-white/20 bg-[#141B29]/95 p-6 text-center shadow-2xl">
              <AlertTriangle className="mx-auto h-10 w-10 text-amber-400 mb-3" />
              <h3 className="text-base font-bold text-white mb-2">駕照權限不足</h3>
              <p className="text-sm text-slate-200 leading-relaxed mb-5">
                親愛的駕駛員，您的駕照等級過低，無法進行實際演練哦。
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onCloseLowLicenseWarning}
                  className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 active:scale-95 transition-transform"
                >
                  我知道了
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseLowLicenseWarning();
                    onOpenLicenseModal();
                  }}
                  className="rounded-lg bg-[#0070BD] px-4 py-2 text-xs font-bold text-white hover:bg-[#0284C7] active:scale-95 transition-transform"
                >
                  前往駕照考試
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Glass HUD Dialog: 500m Skip-Station Prompt */}
        {pendingSkipStation && (
          <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
            <div className="w-full max-w-md rounded-xl border border-white/20 bg-[#141B29]/95 p-6 shadow-2xl">
              <div className="flex items-center gap-2 text-sky-400 text-xs font-bold mb-2">
                <Navigation className="h-4 w-4" />
                <span>前方 500 公尺進站調度確認</span>
              </div>
              <h3 className="text-lg font-bold text-white mb-2">
                即將抵達 {pendingSkipStation.code} {pendingSkipStation.nameZh}
              </h3>
              <p className="text-sm text-slate-300 mb-5">
                請問本班列車是否要直接過站不停（跳站高速通過）？
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onSkipDecision(true)}
                  className="rounded-lg border border-amber-400/40 bg-amber-500/20 px-4 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/30 active:scale-95 transition-transform"
                >
                  是，高速過站不停
                </button>
                <button
                  type="button"
                  onClick={() => onSkipDecision(false)}
                  className="rounded-lg bg-[#0070BD] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0284C7] active:scale-95 transition-transform"
                >
                  否，減速停靠本站
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Glass HUD Dialog: L5 Failed / Passed / Route Complete */}
        {(sim.l5.failed || sim.l5.passed || sim.routeCompleted) && (
          <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
            <div className="w-full max-w-md rounded-xl border border-white/20 bg-[#141B29]/95 p-6 text-center shadow-2xl">
              {sim.l5.failed ? (
                <>
                  <ShieldAlert className="mx-auto h-11 w-11 text-red-400 mb-3" />
                  <h3 className="text-lg font-bold text-white mb-2">L5 實戰考核未通過</h3>
                  <p className="text-sm text-red-200 mb-5">{sim.l5.failReason}</p>
                  <div className="flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={onExitL5ToNormal}
                      className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 active:scale-95"
                    >
                      返回一般駕駛
                    </button>
                    <button
                      type="button"
                      onClick={onRestartRun}
                      className="rounded-lg bg-[#E3002C] px-4 py-2 text-xs font-bold text-white hover:bg-[#F43F5E] active:scale-95"
                    >
                      重新挑戰 L5
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <Award className="mx-auto h-11 w-11 text-emerald-400 mb-3" />
                  <h3 className="text-lg font-bold text-white mb-2">
                    {sim.l5.passed ? '恭喜通過 L5 考核！晉升行車專員' : '本趟列車已抵達終點站'}
                  </h3>
                  {sim.l5.passed && (
                    <div className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-950/60 p-3 text-xs text-emerald-200">
                      您已獲得 ZL 免試通關密碼：
                      <span className="ml-1.5 font-mono-tabular text-sm font-bold text-white">
                        142857
                      </span>
                    </div>
                  )}
                  <p className="text-xs text-slate-300 mb-5">
                    感謝您的安全駕駛，所有旅客已平穩抵達目的地。
                  </p>
                  <div className="flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={onRestartRun}
                      className="rounded-lg bg-[#0070BD] px-5 py-2 text-xs font-bold text-white hover:bg-[#0284C7] active:scale-95"
                    >
                      重新發車行駛
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM CLASSIC CAB CONSOLE DOCK (Hidden when inspecting platform on foot) */}
      {!isInspectingPlatform && (
        <div
          className="pointer-events-auto flex flex-col items-center pb-3 px-3"
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          <button
          type="button"
          onClick={() => {
            metroAudio.playButtonClick();
            onToggleDock();
          }}
          className="mb-1 flex items-center gap-1 rounded-t-lg border border-b-0 border-white/20 bg-[#101726] px-3.5 py-1 text-[11px] font-semibold text-slate-300 hover:text-white active:scale-95 shadow-md"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>展開控制台</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>收合控制台</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="w-full max-w-[1140px] rounded-xl border border-white/20 bg-[#101726] px-4 py-3 shadow-2xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
              {/* Left (5 cols): Master Controller Notches */}
              <div className="lg:col-span-5 flex flex-col gap-2">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <span>主控制器推杆</span>
                    <span className="text-[10px] text-sky-300 font-bold">[{currentTrainDef.nameZh} · {currentTrainDef.code}]</span>
                  </div>
                  <span className="font-mono-tabular font-bold text-white">
                    檔位：{sim.notch}
                  </span>
                </div>
                <div className="grid grid-cols-[repeat(13,minmax(0,1fr))] gap-1">
                  {NOTCH_ORDER.map((n) => {
                    const active = sim.notch === n;
                    const isEb = n === 'EB';
                    const isBrake = n.startsWith('B');
                    const isPower = n.startsWith('P');
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          metroAudio.playButtonClick(isEb || isPower);
                          onSetNotch(n);
                        }}
                        className={`h-10 rounded text-[11px] font-mono-tabular font-bold transition-transform active:scale-90 ${
                          active
                            ? isEb
                              ? 'bg-red-600 text-white ring-2 ring-red-300'
                              : isBrake
                                ? 'bg-amber-500 text-slate-950 ring-2 ring-amber-200'
                                : isPower
                                  ? 'bg-[#0070BD] text-white ring-2 ring-sky-300'
                                  : 'bg-slate-200 text-slate-950'
                            : isEb
                              ? 'bg-red-950 text-red-300 hover:bg-red-900 border border-red-800'
                              : isBrake
                                ? 'bg-[#1D2536] text-amber-300 hover:bg-[#273248] border border-amber-500/20'
                                : isPower
                                  ? 'bg-[#1D2536] text-sky-300 hover:bg-[#27344D] border border-sky-500/20'
                                  : 'bg-[#1D2536] text-slate-200 hover:bg-[#2A354D] border border-white/10'
                        }`}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Center (4 cols): Speedometer & Virtual Traction Amps / Line Voltage Panel */}
              <div className="lg:col-span-4 flex flex-col rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2">
                {/* Speedometer */}
                <div className="flex items-baseline justify-between">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display font-mono-tabular text-3xl font-bold tracking-tight text-white">
                      {sim.speedKmh.toFixed(1)}
                    </span>
                    <span className="text-xs font-semibold text-slate-400">km/h</span>
                  </div>
                  <span
                    className={`text-[11px] font-bold ${
                      sim.atoEnabled && sim.awaitingManualDoorCycle
                        ? 'text-amber-300'
                        : sim.atoEnabled
                          ? 'text-emerald-300'
                          : sim.cruiseEnabled
                            ? 'text-sky-300'
                            : 'text-slate-400'
                    }`}
                  >
                    {sim.cruiseEnabled
                      ? `定速 ${sim.cruiseTargetKmh.toFixed(0)}`
                      : sim.atoEnabled
                        ? sim.awaitingManualDoorCycle
                          ? 'ATO 待機中'
                          : 'ATO 自動控速'
                        : '手動駕駛'}
                  </span>
                </div>

                <div className="mt-1 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full transition-[width] duration-75"
                    style={{
                      width: `${speedPct}%`,
                      backgroundColor:
                        sim.speedKmh > 100
                          ? '#F59E0B'
                          : route.lineColor,
                    }}
                  />
                </div>

                {/* VIRTUAL INSTRUMENT PANEL: Traction Current (Amps) & 3rd Rail Voltage (Volts) */}
                <div className="mt-2 grid grid-cols-2 gap-2 pt-2 border-t border-white/10 text-[10px]">
                  {/* Traction Current Amps */}
                  <div className="flex flex-col rounded bg-[#070A11] p-1.5 border border-white/10">
                    <div className="flex items-center justify-between text-slate-400 font-mono-tabular">
                      <span className="flex items-center gap-1">
                        <Activity className="h-3 w-3 text-amber-400" />
                        <span>牽引電流</span>
                      </span>
                      <span
                        className={`font-bold font-mono-tabular ${
                          electrical.mode === 'REGEN'
                            ? 'text-emerald-400'
                            : electrical.mode === 'TRACTION'
                              ? 'text-sky-300'
                              : 'text-slate-300'
                        }`}
                      >
                        {electrical.amps > 0 ? `+${electrical.amps.toFixed(0)}` : electrical.amps.toFixed(0)} A
                      </span>
                    </div>

                    {/* Bi-directional Amps Bar (-1400A ... 0 ... +1400A) */}
                    <div className="relative mt-1 h-1.5 w-full bg-slate-800 rounded-full overflow-hidden flex">
                      {/* Left: Regen Braking (-A) */}
                      <div className="w-1/2 flex justify-end">
                        {electrical.amps < 0 && (
                          <div
                            className="h-full bg-emerald-400 transition-all duration-75"
                            style={{ width: `${Math.min(100, Math.abs(electrical.amps) / 12)}%` }}
                          />
                        )}
                      </div>
                      <div className="w-0.5 h-full bg-white/40" />
                      {/* Right: Traction Effort (+A) */}
                      <div className="w-1/2 flex justify-start">
                        {electrical.amps > 0 && (
                          <div
                            className="h-full bg-sky-400 transition-all duration-75"
                            style={{ width: `${Math.min(100, (electrical.amps / 1400) * 100)}%` }}
                          />
                        )}
                      </div>
                    </div>
                    <div className="flex justify-between text-[8px] text-slate-500 mt-0.5 font-mono-tabular">
                      <span>回生制動</span>
                      <span>0A</span>
                      <span>牽引耗電</span>
                    </div>
                  </div>

                  {/* Third Rail Voltage Volts */}
                  <div className="flex flex-col rounded bg-[#070A11] p-1.5 border border-white/10">
                    <div className="flex items-center justify-between text-slate-400 font-mono-tabular">
                      <span className="flex items-center gap-1">
                        <Zap className="h-3 w-3 text-yellow-400" />
                        <span>第三軌電壓</span>
                      </span>
                      <span className="font-bold text-yellow-300 font-mono-tabular">
                        {electrical.volts.toFixed(0)} V
                      </span>
                    </div>

                    {/* Voltage Bar (650V ~ 850V, nominal 750V) */}
                    <div className="mt-1 h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-red-500 via-yellow-400 to-amber-500 transition-all duration-75"
                        style={{ width: `${electrical.voltsPercent}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[8px] text-slate-500 mt-0.5 font-mono-tabular">
                      <span>650V</span>
                      <span>750V 額定</span>
                      <span>850V</span>
                    </div>
                  </div>
                </div>

                {/* FUEL / ENERGY & DURABILITY PANEL */}
                <div className="mt-2 grid grid-cols-2 gap-2 pt-2 border-t border-white/10 text-[10px]">
                  {/* Fuel / Energy (0-100%) */}
                  <div className="flex flex-col rounded bg-[#070A11] p-1.5 border border-white/10">
                    <div className="flex items-center justify-between text-slate-400 font-mono-tabular">
                      <span className="flex items-center gap-1">
                        <Zap className="h-3 w-3 text-cyan-400" />
                        <span>電能儲量</span>
                      </span>
                      <span
                        className={`font-bold font-mono-tabular ${
                          (sim.fuelLevel ?? 100) < 15 ? 'text-red-400 animate-pulse' : 'text-cyan-300'
                        }`}
                      >
                        {(sim.fuelLevel ?? 100).toFixed(1)}%
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-75 ${
                          (sim.fuelLevel ?? 100) < 15
                            ? 'bg-red-500'
                            : (sim.fuelLevel ?? 100) < 40
                              ? 'bg-amber-400'
                              : 'bg-cyan-400'
                        }`}
                        style={{ width: `${Math.max(0, Math.min(100, sim.fuelLevel ?? 100))}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[8px] text-slate-500 mt-1">
                      <span>{(sim.fuelLevel ?? 100) <= 0 ? '⚠️ 動力中斷' : '正常供電'}</span>
                      {onRefuelTrain && sim.speedKmh < 0.5 && (
                        <button
                          type="button"
                          onClick={onRefuelTrain}
                          className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[8px] font-bold text-sky-300 border border-sky-400/30 hover:bg-sky-500/40 active:scale-95"
                        >
                          ⚡ 充電 (${refuelCost}幣)
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Train Durability / Maintenance (0-100%) */}
                  <div className="flex flex-col rounded bg-[#070A11] p-1.5 border border-white/10">
                    <div className="flex items-center justify-between text-slate-400 font-mono-tabular">
                      <span className="flex items-center gap-1">
                        <Gauge className="h-3 w-3 text-emerald-400" />
                        <span>機件耐久</span>
                      </span>
                      <span
                        className={`font-bold font-mono-tabular ${
                          (sim.durability ?? 100) < 50 ? 'text-amber-400' : 'text-emerald-300'
                        }`}
                      >
                        {(sim.durability ?? 100).toFixed(1)}%
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-75 ${
                          (sim.durability ?? 100) < 50 ? 'bg-amber-400' : 'bg-emerald-400'
                        }`}
                        style={{ width: `${Math.max(0, Math.min(100, sim.durability ?? 100))}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[8px] text-slate-500 mt-1">
                      <span>{(sim.durability ?? 100) < 50 ? '⚠️ 煞車力-40%' : '軔機良好'}</span>
                      {onRepairTrain && sim.speedKmh < 0.5 && (
                        <button
                          type="button"
                          onClick={onRepairTrain}
                          className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[8px] font-bold text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/40 active:scale-95"
                        >
                          🔧 保養
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right (3 cols): Doors Controls + Close + EB */}
              <div className="lg:col-span-3 flex flex-col gap-2">
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      metroAudio.playButtonClick();
                      onOpenDoors('left');
                    }}
                    disabled={doorsLockedBySpeed || doorsAreOpenOrMoving}
                    className={`relative flex items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-bold transition-transform active:scale-95 whitespace-nowrap shadow-sm ${getFocusClass(
                      'focus-doors-left'
                    )} ${
                      sim.openedDoorSide === 'left' && doorsAreOpenOrMoving
                        ? 'bg-emerald-700 text-white ring-1 ring-emerald-300'
                        : doorsLockedBySpeed || doorsAreOpenOrMoving
                          ? 'bg-[#18202F] text-slate-500 cursor-not-allowed border border-white/5'
                          : 'bg-[#1E293B] text-slate-100 hover:bg-[#2B3950] border border-white/10'
                    }`}
                  >
                    {renderFocusBadge('focus-doors-left')}
                    <DoorOpen className="h-3.5 w-3.5 shrink-0" />
                    <span>開左門 Q</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      metroAudio.playButtonClick();
                      onOpenDoors('right');
                    }}
                    disabled={doorsLockedBySpeed || doorsAreOpenOrMoving}
                    className={`relative flex items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-bold transition-transform active:scale-95 whitespace-nowrap shadow-sm ${getFocusClass(
                      'focus-doors-right'
                    )} ${
                      sim.openedDoorSide === 'right' && doorsAreOpenOrMoving
                        ? 'bg-emerald-700 text-white ring-1 ring-emerald-300'
                        : doorsLockedBySpeed || doorsAreOpenOrMoving
                          ? 'bg-[#18202F] text-slate-500 cursor-not-allowed border border-white/5'
                          : 'bg-[#1E293B] text-slate-100 hover:bg-[#2B3950] border border-white/10'
                    }`}
                  >
                    {renderFocusBadge('focus-doors-right')}
                    <DoorOpen className="h-3.5 w-3.5 shrink-0" />
                    <span>開右門 E</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      metroAudio.playButtonClick();
                      onCloseDoors();
                    }}
                    disabled={sim.doorStatus === 'CLOSED' || sim.doorStatus === 'CLOSING'}
                    className={`relative flex items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-bold transition-transform active:scale-95 whitespace-nowrap shadow-sm ${getFocusClass(
                      'focus-doors-close'
                    )} ${
                      sim.doorStatus === 'CLOSED' || sim.doorStatus === 'CLOSING'
                        ? 'bg-[#18202F] text-slate-500 cursor-not-allowed border border-white/5'
                        : 'bg-amber-600 text-white hover:bg-amber-500 border border-amber-400/40'
                    }`}
                  >
                    {renderFocusBadge('focus-doors-close')}
                    <DoorClosed className="h-3.5 w-3.5 shrink-0" />
                    <span>關門 C</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      metroAudio.playButtonClick(true);
                      metroAudio.triggerTrainShudderFeedback('eb');
                      onEmergencyBrake();
                    }}
                    className={`relative flex items-center justify-center gap-1 rounded-lg bg-[#DC2626] border border-red-400/50 px-1.5 py-2 text-[11px] font-bold text-white hover:bg-[#EF4444] active:scale-95 transition-transform whitespace-nowrap shadow-md ${getFocusClass(
                      'focus-eb'
                    )}`}
                  >
                    {renderFocusBadge('focus-eb')}
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                    <span>緊急 EB</span>
                  </button>
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {/* ATO Button */}
                  <button
                    type="button"
                    disabled={sim.l5.active}
                    onClick={sim.l5.active ? undefined : () => {
                      metroAudio.playButtonClick();
                      onToggleAto();
                    }}
                    className={`relative col-span-2 flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold transition-transform whitespace-nowrap shadow-sm ${getFocusClass(
                      'focus-ato'
                    )} ${
                      sim.l5.active
                        ? 'bg-[#141820] text-slate-600 opacity-45 cursor-not-allowed border border-white/5'
                        : sim.atoEnabled
                          ? 'bg-emerald-600 text-white border border-emerald-400/50 active:scale-95'
                          : 'bg-[#1E293B] text-slate-200 hover:bg-[#2B3950] border border-white/10 active:scale-95'
                    }`}
                  >
                    {renderFocusBadge('focus-ato')}
                    <Gauge className="h-3.5 w-3.5" />
                    <span>ATO 自駕</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      metroAudio.playButtonClick();
                      onToggleCruise();
                    }}
                    className={`relative col-span-2 flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold transition-transform active:scale-95 whitespace-nowrap shadow-sm ${getFocusClass(
                      'focus-cruise'
                    )} ${
                      sim.cruiseEnabled
                        ? 'bg-sky-600 text-white border border-sky-400/50'
                        : 'bg-[#1E293B] text-slate-200 hover:bg-[#2B3950] border border-white/10'
                    }`}
                  >
                    {renderFocusBadge('focus-cruise')}
                    <Compass className="h-3.5 w-3.5" />
                    <span>定速巡航</span>
                  </button>

                  <div className="col-span-1 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        metroAudio.playButtonClick();
                        onToggleHeadlights();
                      }}
                      title="頭燈 (L)"
                      className={`relative flex-1 flex items-center justify-center rounded-lg py-1.5 active:scale-95 transition-transform shadow-sm ${getFocusClass(
                        'focus-headlights'
                      )} ${
                        sim.headlightsOn
                          ? 'bg-amber-600 text-amber-100 border border-amber-400'
                          : 'bg-[#1E293B] text-slate-400 border border-white/10'
                      }`}
                    >
                      {renderFocusBadge('focus-headlights')}
                      <Lightbulb className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        metroAudio.playButtonClick();
                        onToggleWipers();
                      }}
                      title="雨刷 (R)"
                      className={`relative flex-1 flex items-center justify-center rounded-lg py-1.5 active:scale-95 transition-transform shadow-sm ${getFocusClass(
                        'focus-wipers'
                      )} ${
                        sim.wipersOn
                          ? 'bg-sky-600 text-sky-100 border border-sky-400'
                          : 'bg-[#1E293B] text-slate-400 border border-white/10'
                      }`}
                    >
                      {renderFocusBadge('focus-wipers')}
                      <Wind className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom status and controls row */}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-[11px] text-slate-400">
              <div className="flex flex-wrap items-center gap-3">
                {/* Control Options: Switch Controller / PC Keyboard / Touch */}
                <div className="flex items-center rounded-lg border border-white/10 bg-[#0A0E17] p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => onChangeControlMode('gamepad')}
                    className={`flex items-center gap-1 rounded px-2 py-0.5 font-bold transition-all ${
                      controlMode === 'gamepad'
                        ? 'bg-amber-500 text-slate-950 shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Gamepad2 className="h-3 w-3" />
                    <span>手柄</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeControlMode('keyboard')}
                    className={`flex items-center gap-1 rounded px-2 py-0.5 font-bold transition-all ${
                      controlMode === 'keyboard'
                        ? 'bg-sky-500 text-white shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Keyboard className="h-3 w-3" />
                    <span>電腦鍵盤</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeControlMode('touch')}
                    className={`flex items-center gap-1 rounded px-2 py-0.5 font-bold transition-all ${
                      controlMode === 'touch'
                        ? 'bg-emerald-500 text-white shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Smartphone className="h-3 w-3" />
                    <span>觸控螢幕</span>
                  </button>
                </div>

                <span>
                  車門：
                  <strong className="text-slate-200 ml-0.5">
                    {sim.doorStatus === 'CLOSED'
                      ? '已閉鎖'
                      : `${sim.openedDoorSide === 'right' ? '右側' : '左側'}${
                          sim.doorStatus === 'OPEN'
                            ? '已開啟'
                            : sim.doorStatus === 'OPENING'
                              ? '開啟中'
                              : '關閉中'
                        }`}
                  </strong>
                </span>

                <span>
                  軌道：<strong className="font-mono-tabular text-slate-200">{Math.round(sim.positionMeters)} m</strong>
                </span>
              </div>

              {/* Right side buttons: Skip Mode & Horn */}
              <div className="flex items-center gap-2">
                {controlMode === 'gamepad' && (
                  <span className="hidden sm:inline-block text-[10px] text-amber-300 font-mono-tabular">
                    🎮 搖桿移動框框 · 按 [B] 選擇
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => {
                    metroAudio.playButtonClick();
                    onCycleSkipMode();
                  }}
                  className={`relative flex items-center gap-1 rounded border px-2.5 py-0.5 text-[11px] font-bold active:scale-95 transition-all shadow-sm ${getFocusClass(
                    'focus-skip'
                  )} ${skipModeLabel.color}`}
                  title="切換跳站模式（各站皆跳過 → 各站皆停 → 選擇是否跳站）"
                >
                  {renderFocusBadge('focus-skip')}
                  <FastForward className="h-3 w-3" />
                  <span>{skipModeLabel.text}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    metroAudio.playButtonClick();
                    onHorn();
                  }}
                  className={`relative rounded border border-white/20 bg-[#1E293B] px-2.5 py-0.5 text-[11px] font-semibold text-slate-200 hover:bg-[#2A3752] active:scale-95 shadow-sm ${getFocusClass(
                    'focus-horn'
                  )}`}
                >
                  {renderFocusBadge('focus-horn')}
                  鳴笛 (B)
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  );
};
