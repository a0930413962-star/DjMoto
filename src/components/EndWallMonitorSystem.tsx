import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Delete,
  Eye,
  Lock,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Tv,
  Unlock,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { ActiveRoute } from '../data/taipeiMetroData';
import { TrainSimState } from '../sim/trainPhysics';
import { TrainModelDef } from '../sim/economy';
import { metroAudio } from '../audio/metroAudio';

interface EndWallMonitorSystemProps {
  isOpen: boolean;
  onClose: () => void;
  route: ActiveRoute;
  sim: TrainSimState;
  currentTrain: TrainModelDef;
  staffGateUnlocked: boolean;
  onUnlockStaffGate: (code: string) => boolean;
  onPointAndCallConfirm?: () => void;
  isInspectingPlatform?: boolean;
}

export const EndWallMonitorSystem: React.FC<EndWallMonitorSystemProps> = ({
  isOpen,
  onClose,
  route,
  sim,
  currentTrain,
  staffGateUnlocked,
  onUnlockStaffGate,
  onPointAndCallConfirm,
  isInspectingPlatform = false,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinSuccess, setPinSuccess] = useState(false);
  const [pointAndCallDone, setPointAndCallDone] = useState(false);
  const [selectedCamera, setSelectedCamera] = useState<number | 'all'>('all');
  const [liveSecond, setLiveSecond] = useState(0);

  // Clock tick for live CCTV camera timecode
  useEffect(() => {
    const timer = window.setInterval(() => {
      setLiveSecond((s) => (s + 1) % 60);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (!isOpen) return null;

  // Extract dynamic train car number / model digits
  // e.g. "A2000" -> "2000", "381" -> "381", "1000" -> "1000", "C301" -> "301"
  const trainDigits = currentTrain.code.replace(/\D/g, '') || '381';

  const isDoorsOpen = sim.doorStatus !== 'CLOSED';
  const isPsdClosed = sim.doorStatus === 'CLOSED';
  const isCarDoorsClosed = sim.doorStatus === 'CLOSED';
  const isSafetyLoopGreen = isPsdClosed && isCarDoorsClosed;

  const currentStation =
    route.stations[sim.dockedStationIndex ?? sim.currentStationIndex] || route.stations[0];

  const handleKeyPress = (num: string) => {
    metroAudio.ensureUnlocked();
    if (pinInput.length < 8) {
      setPinInput((prev) => prev + num);
      setPinError(null);
    }
  };

  const handleDelete = () => {
    setPinInput((prev) => prev.slice(0, -1));
    setPinError(null);
  };

  const handleClear = () => {
    setPinInput('');
    setPinError(null);
  };

  const handleVerifyPin = () => {
    metroAudio.ensureUnlocked();
    const clean = pinInput.trim();
    if (!clean) {
      setPinError('請輸入車輛編號');
      return;
    }
    const ok = onUnlockStaffGate(clean);
    if (ok) {
      setPinSuccess(true);
      setPinError(null);
      setTimeout(() => {
        setPinSuccess(false);
      }, 3000);
    } else {
      setPinError(`車號密碼錯誤！請輸入目前駕駛列車代號（提示：${trainDigits}）`);
    }
  };

  const handleTriggerPointAndCall = () => {
    metroAudio.ensureUnlocked();
    setPointAndCallDone(true);
    onPointAndCallConfirm?.();
    setTimeout(() => setPointAndCallDone(false), 4000);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-3 sm:p-5 backdrop-blur-md">
      <div className="relative flex flex-col w-full max-w-5xl max-h-[95vh] rounded-2xl border border-sky-500/40 bg-[#0E1524] shadow-2xl overflow-hidden text-slate-100">
        {/* Header Bar */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5 bg-[#141E33]">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/20 border border-sky-400/40">
              <Tv className="h-5 w-5 text-sky-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-white tracking-wide">
                  月台端牆門與行車監視系統
                </h3>
                <span className="rounded bg-sky-500/25 border border-sky-400/30 px-2 py-0.5 text-[10px] font-mono font-bold text-sky-300">
                  STOP BERTH CCTV & END WALL INTERLOCK
                </span>
              </div>
              <p className="text-xs text-slate-400">
                停靠站：{currentStation.code} {currentStation.nameZh}（{currentStation.nameEn}）·
                目前駕駛車型：
                <strong className="text-amber-300 ml-1">{currentTrain.nameZh}</strong>
                <span className="font-mono text-slate-400 ml-1">({currentTrain.code})</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT 7 COLS: Multi-split Platform CCTV Monitors */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-emerald-400 animate-pulse" />
                <span className="text-xs font-bold text-slate-200">
                  42 吋月台懸掛式即時監視電視（多分割畫面）
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
                <span>FPS: 60</span>
                <span>•</span>
                <span className="text-emerald-400">REC ●</span>
              </div>
            </div>

            {/* CCTV Multi-Split Display Screen */}
            <div className="relative aspect-[16/10] w-full rounded-xl border-2 border-slate-700 bg-black overflow-hidden shadow-2xl grid grid-cols-2 grid-rows-2 gap-1 p-1">
              {/* Screen CRT Scanline Effect */}
              <div
                className="pointer-events-none absolute inset-0 z-20 opacity-15"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(0deg, rgba(0,0,0,0.8), rgba(0,0,0,0.8) 1px, transparent 1px, transparent 2px)',
                }}
              />

              {/* CAM 01: 後方車門線與月台間隙監視 */}
              <div className="relative rounded-lg bg-[#0B111E] border border-white/10 overflow-hidden flex flex-col justify-between p-2">
                <div className="flex items-center justify-between z-10">
                  <span className="bg-black/75 px-1.5 py-0.5 rounded text-[10px] font-mono text-emerald-400 font-bold">
                    CAM-01 車門線與間隙
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">CH-A1</span>
                </div>

                {/* Simulated live visual of train car line & moving passengers */}
                <div className="absolute inset-0 overflow-hidden flex items-center justify-center">
                  <div className="relative w-full h-full bg-[#080E1A]">
                    {/* Perspective Track & Train Car on the Left */}
                    <div className="absolute left-0 inset-y-0 w-2/5 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-700 border-r-2 border-sky-400/60 flex flex-col justify-around py-3">
                      {[0, 1, 2].map((d) => (
                        <div key={d} className="relative mx-2 h-10 rounded bg-slate-900/90 border border-slate-600 flex items-center justify-between px-1 overflow-hidden">
                          {/* Warm interior illumination */}
                          <div className={`absolute inset-0 bg-yellow-300/30 transition-opacity duration-500 ${isDoorsOpen ? 'opacity-100' : 'opacity-0'}`} />
                          {/* Sliding door leaves */}
                          <div className={`h-8 w-1/2 bg-slate-500 border border-slate-400 rounded-sm transition-transform duration-700 ${isDoorsOpen ? '-translate-x-3.5' : 'translate-x-0'}`} />
                          <div className={`h-8 w-1/2 bg-slate-500 border border-slate-400 rounded-sm transition-transform duration-700 ${isDoorsOpen ? 'translate-x-3.5' : 'translate-x-0'}`} />
                        </div>
                      ))}
                    </div>

                    {/* Platform Walkway & Live Passenger Silhouettes on the Right */}
                    <div className="absolute right-0 inset-y-0 w-3/5 bg-[#0F172A] p-2 flex flex-col justify-between">
                      {/* Platform yellow tactile hazard warning line */}
                      <div className="absolute left-0 inset-y-0 w-1.5 bg-yellow-400 shadow-[0_0_8px_rgba(250,204,21,0.6)]" />

                      {/* Live passenger movement animation */}
                      <div className="relative w-full h-full flex flex-col justify-around pl-3 py-1">
                        {[
                          { id: 1, name: '旅客 A', color: 'bg-sky-400', role: 'board' },
                          { id: 2, name: '旅客 B', color: 'bg-rose-400', role: 'alight' },
                          { id: 3, name: '旅客 C', color: 'bg-emerald-400', role: 'board' },
                        ].map((p, pIdx) => (
                          <div key={p.id} className="relative flex items-center gap-2">
                            {/* Animated Walking Stickman / Figure */}
                            <div
                              className={`flex items-center gap-1 transition-all duration-700 ${
                                isDoorsOpen
                                  ? p.role === 'board'
                                    ? '-translate-x-4 animate-pulse'
                                    : 'translate-x-3'
                                  : 'translate-x-0'
                              }`}
                            >
                              <div className={`h-4 w-4 rounded-full ${p.color} shadow-sm flex items-center justify-center text-[8px] font-bold text-slate-900`}>
                                •
                              </div>
                              <span className="text-[9px] font-sans text-slate-200">
                                {isDoorsOpen
                                  ? (p.role === 'board' ? '🚶 上車中...' : '🚶 下車中...')
                                  : '🧍 等候線排隊'}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="z-10 flex items-center justify-between text-[10px] font-mono text-slate-400 bg-black/60 px-1 rounded">
                  <span>{currentStation.nameZh} 1號側</span>
                  <span className={isDoorsOpen ? 'text-amber-300 font-bold' : 'text-emerald-400'}>
                    {isDoorsOpen ? '⚠️ 乘降中 (DOORS OPEN)' : '✓ 車門全閉 (DOORS LOCKED)'}
                  </span>
                </div>
              </div>

              {/* CAM 02: 月台客流與排隊等候區 */}
              <div className="relative rounded-lg bg-[#0B111E] border border-white/10 overflow-hidden flex flex-col justify-between p-2">
                <div className="flex items-center justify-between z-10">
                  <span className="bg-black/75 px-1.5 py-0.5 rounded text-[10px] font-mono text-emerald-400 font-bold">
                    CAM-02 月台客流候車區
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">CH-A2</span>
                </div>

                {/* Live Concourse Floor with Passenger Flow */}
                <div className="absolute inset-0 bg-[#0B1120] overflow-hidden p-2">
                  {/* Grid floor tiles */}
                  <div
                    className="absolute inset-0 opacity-20"
                    style={{
                      backgroundImage:
                        'linear-gradient(to right, #64748B 1px, transparent 1px), linear-gradient(to bottom, #64748B 1px, transparent 1px)',
                      backgroundSize: '24px 24px',
                    }}
                  />

                  {/* APG Door Edge on the right */}
                  <div className="absolute right-0 inset-y-0 w-8 bg-sky-950/60 border-l border-sky-400/40 flex flex-col justify-around items-center">
                    {[1, 2, 3].map((gate) => (
                      <div
                        key={gate}
                        className={`h-7 w-2 rounded-sm transition-colors ${
                          isDoorsOpen ? 'bg-red-500 shadow-[0_0_6px_red]' : 'bg-emerald-400'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Live moving passengers on platform */}
                  <div className="relative h-full flex flex-col justify-around pr-10">
                    {[
                      { id: 1, pos: isDoorsOpen ? 'translate-x-8' : 'translate-x-2', col: 'bg-amber-400', txt: '候車旅客' },
                      { id: 2, pos: isDoorsOpen ? 'translate-x-12' : 'translate-x-4', col: 'bg-sky-400', txt: '進站乘客' },
                      { id: 3, pos: isDoorsOpen ? 'translate-x-6' : 'translate-x-1', col: 'bg-purple-400', txt: '移動中' },
                    ].map((pax) => (
                      <div
                        key={pax.id}
                        className={`flex items-center gap-1.5 transition-transform duration-1000 ${pax.pos}`}
                      >
                        <div className={`h-3.5 w-3.5 rounded-full ${pax.col} ring-2 ring-white/20`} />
                        <span className="text-[9px] text-slate-300 font-medium">
                          {isDoorsOpen ? '⏩ 前往車門乘降' : '⏸️ 黃線後依序等候'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="z-10 flex items-center justify-between text-[10px] font-mono text-slate-400 bg-black/60 px-1 rounded">
                  <span>島式月台層</span>
                  <span className={isDoorsOpen ? 'text-amber-300' : 'text-sky-300'}>
                    {isDoorsOpen ? 'APG DOORS OPEN' : 'PASSENGER FLOW NORMAL'}
                  </span>
                </div>
              </div>

              {/* CAM 03: 月台端牆門與軌道管制區 */}
              <div className="relative rounded-lg bg-[#0B111E] border border-white/10 overflow-hidden flex flex-col justify-between p-2">
                <div className="flex items-center justify-between z-10">
                  <span className="bg-black/75 px-1.5 py-0.5 rounded text-[10px] font-mono text-emerald-400 font-bold">
                    CAM-03 端牆門與隧道口
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">CH-B1</span>
                </div>

                <div className="absolute inset-0 flex flex-col items-center justify-center p-3 text-center">
                  <div
                    className={`h-9 w-9 rounded-full flex items-center justify-center mb-1 ${
                      staffGateUnlocked
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-400'
                        : 'bg-red-500/20 text-red-400 border border-red-400'
                    }`}
                  >
                    {staffGateUnlocked ? (
                      <Unlock className="h-5 w-5" />
                    ) : (
                      <Lock className="h-5 w-5" />
                    )}
                  </div>
                  <p className="text-xs font-bold text-white">
                    端牆安全管制門：{staffGateUnlocked ? '已解鎖開啟 (90°)' : '已閉鎖上鎖'}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    密碼驗證：{staffGateUnlocked ? '授權通過 (指差確認)' : '非工作人員禁止進入'}
                  </p>
                </div>

                <div className="z-10 flex items-center justify-between text-[10px] font-mono text-slate-400 bg-black/60 px-1 rounded">
                  <span>HEAD-END BERTH</span>
                  <span className={staffGateUnlocked ? 'text-emerald-400' : 'text-amber-300'}>
                    {staffGateUnlocked ? 'GATE OPEN' : 'SECURED'}
                  </span>
                </div>
              </div>

              {/* CAM 04: 行車安全迴路與出發號誌 */}
              <div className="relative rounded-lg bg-[#0B111E] border border-white/10 overflow-hidden flex flex-col justify-between p-2">
                <div className="flex items-center justify-between z-10">
                  <span className="bg-black/75 px-1.5 py-0.5 rounded text-[10px] font-mono text-emerald-400 font-bold">
                    CAM-04 安全迴路與出發聯鎖
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">CH-B2</span>
                </div>

                <div className="absolute inset-0 flex flex-col items-center justify-center p-3 text-center">
                  <div
                    className={`h-9 w-9 rounded-full flex items-center justify-center mb-1 ${
                      isSafetyLoopGreen
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-400'
                        : 'bg-red-500/20 text-red-400 border border-red-400'
                    }`}
                  >
                    {isSafetyLoopGreen ? (
                      <ShieldCheck className="h-5 w-5" />
                    ) : (
                      <ShieldAlert className="h-5 w-5" />
                    )}
                  </div>
                  <p className="text-xs font-bold text-white">
                    發車安全迴路：{isSafetyLoopGreen ? '正常閉合 (可發車)' : '中斷 (禁止發車)'}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    動力推杆防呆鎖定：{isSafetyLoopGreen ? '已解除' : '牽引動力強制切斷'}
                  </p>
                </div>

                <div className="z-10 flex items-center justify-between text-[10px] font-mono text-slate-400 bg-black/60 px-1 rounded">
                  <span>ATP INTERLOCK</span>
                  <span className={isSafetyLoopGreen ? 'text-emerald-400' : 'text-red-400'}>
                    {isSafetyLoopGreen ? 'READY TO DEPART' : 'INTERLOCK ACTIVE'}
                  </span>
                </div>
              </div>
            </div>

            {/* 3 Physical Status Indicator Lamps (設於端牆門或監視器旁) */}
            <div className="rounded-xl border border-white/10 bg-[#121B2D] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200">
                  端牆狀態指示燈組（即時連動變色）
                </span>
                <span className="text-[10px] text-slate-400">3-STAGE SAFETY LAMP ARRAY</span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {/* 1. 安全迴路燈 */}
                <div
                  className={`flex flex-col items-center justify-center p-3 rounded-xl border text-center transition-all ${
                    isSafetyLoopGreen
                      ? 'border-emerald-500/60 bg-emerald-950/30 text-emerald-300 shadow-[0_0_15px_rgba(34,197,94,0.25)]'
                      : 'border-red-500/60 bg-red-950/30 text-red-300 shadow-[0_0_15px_rgba(239,68,68,0.25)]'
                  }`}
                >
                  <div
                    className={`h-5 w-5 rounded-full mb-1.5 shadow-md ${
                      isSafetyLoopGreen
                        ? 'bg-emerald-400 shadow-[0_0_10px_#22c55e]'
                        : 'bg-red-500 shadow-[0_0_10px_#ef4444] animate-pulse'
                    }`}
                  />
                  <span className="text-xs font-bold text-white">安全迴路燈</span>
                  <span className="text-[10px] font-semibold mt-0.5">
                    {isSafetyLoopGreen ? '🟢 綠燈 (全閉正常)' : '🔴 紅燈 (異常/門開)'}
                  </span>
                </div>

                {/* 2. 月台門燈 */}
                <div
                  className={`flex flex-col items-center justify-center p-3 rounded-xl border text-center transition-all ${
                    isPsdClosed
                      ? 'border-emerald-500/60 bg-emerald-950/30 text-emerald-300 shadow-[0_0_15px_rgba(34,197,94,0.25)]'
                      : 'border-amber-500/60 bg-amber-950/30 text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.25)]'
                  }`}
                >
                  <div
                    className={`h-5 w-5 rounded-full mb-1.5 shadow-md ${
                      isPsdClosed
                        ? 'bg-emerald-400 shadow-[0_0_10px_#22c55e]'
                        : 'bg-amber-400 shadow-[0_0_10px_#f59e0b] animate-ping'
                    }`}
                  />
                  <span className="text-xs font-bold text-white">月台門燈</span>
                  <span className="text-[10px] font-semibold mt-0.5">
                    {isPsdClosed ? '🟢 綠燈 (全閉閉鎖)' : '🟡 閃爍 (開啟中)'}
                  </span>
                </div>

                {/* 3. 車廂門燈 */}
                <div
                  className={`flex flex-col items-center justify-center p-3 rounded-xl border text-center transition-all ${
                    isCarDoorsClosed
                      ? 'border-emerald-500/60 bg-emerald-950/30 text-emerald-300 shadow-[0_0_15px_rgba(34,197,94,0.25)]'
                      : 'border-amber-500/60 bg-amber-950/30 text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.25)]'
                  }`}
                >
                  <div
                    className={`h-5 w-5 rounded-full mb-1.5 shadow-md ${
                      isCarDoorsClosed
                        ? 'bg-emerald-400 shadow-[0_0_10px_#22c55e]'
                        : 'bg-amber-400 shadow-[0_0_10px_#f59e0b] animate-ping'
                    }`}
                  />
                  <span className="text-xs font-bold text-white">車廂門燈</span>
                  <span className="text-[10px] font-semibold mt-0.5">
                    {isCarDoorsClosed ? '🟢 綠燈 (全閉閉鎖)' : '🟡 閃爍 (開啟中)'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT 5 COLS: End Wall Gate Electronic Keypad & Point-and-Call */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4">
            {/* End Wall Gate Status Card */}
            <div className="rounded-xl border border-white/10 bg-[#121B2D] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200">端牆安全門（車號密碼鎖）</span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    staffGateUnlocked
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      : 'bg-red-500/20 text-red-300 border border-red-400/40'
                  }`}
                >
                  {staffGateUnlocked ? '已解鎖 (UNLOCKED)' : '上鎖中 (LOCKED)'}
                </span>
              </div>

              <div className="rounded-lg bg-black/40 border border-white/10 p-3 text-xs leading-relaxed text-slate-300">
                <p className="flex items-center gap-1.5 font-bold text-white mb-1">
                  <ShieldCheck className="h-4 w-4 text-sky-400" />
                  行車專員安全作業規定
                </p>
                <p>
                  端牆門鎖設有動態車號驗證。解鎖密碼必須「動態對應玩家目前駕駛列車之型號／車號」。
                </p>
                <div className="mt-2 p-2 rounded bg-sky-950/40 border border-sky-400/30 text-[11px] text-sky-200">
                  目前駕駛：<strong>{currentTrain.nameZh}</strong>（車號代碼：
                  <span className="font-mono text-amber-300 font-bold">{trainDigits}</span>）
                </div>
              </div>

              {/* Digital PIN Display */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-slate-400">
                  輸入車號密碼解鎖端牆門：
                </label>
                <div className="flex items-center justify-between rounded-xl border border-white/20 bg-slate-950 px-4 py-2.5">
                  <span className="font-mono text-lg font-bold tracking-widest text-white">
                    {pinInput ? pinInput : <span className="text-slate-600">請輸入車號代碼</span>}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="p-1 rounded text-slate-400 hover:text-white"
                      title="退格刪除"
                    >
                      <Delete className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleClear}
                      className="text-[11px] font-semibold text-slate-400 hover:text-white px-1"
                    >
                      清除
                    </button>
                  </div>
                </div>
                {pinError && <p className="text-xs text-red-400 font-medium">{pinError}</p>}
                {pinSuccess && (
                  <p className="text-xs text-emerald-400 font-medium">
                    ✓ 驗證通過！端牆門已旋轉開啟 90 度。
                  </p>
                )}
              </div>

              {/* Virtual Numeric Keypad */}
              <div className="grid grid-cols-3 gap-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'].map((k) => {
                  if (k === 'C') {
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={handleClear}
                        className="rounded-lg border border-white/10 bg-slate-800/80 py-2.5 text-xs font-bold text-slate-300 hover:bg-slate-700 active:scale-95"
                      >
                        清除
                      </button>
                    );
                  }
                  if (k === 'OK') {
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={handleVerifyPin}
                        className="rounded-lg bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 active:scale-95 shadow"
                      >
                        確認解鎖
                      </button>
                    );
                  }
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => handleKeyPress(k)}
                      className="rounded-lg border border-white/10 bg-[#162135] py-2.5 font-mono text-sm font-bold text-white hover:bg-[#1E2E48] active:scale-95 transition-transform"
                    >
                      {k}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Point and Call Confirmation Action (指差確認) */}
            <div className="rounded-xl border border-white/10 bg-[#121B2D] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200">行車專員指差確認程序</span>
                <span className="text-[10px] text-amber-400 font-mono">POINT & CALL</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-tight">
                端牆門開啟後，行車人員站出月台前緣，指認「月台門全閉、車門全閉、出發綠燈、安全迴路正常」，方可發車。
              </p>

              <button
                type="button"
                disabled={!staffGateUnlocked || !isSafetyLoopGreen}
                onClick={handleTriggerPointAndCall}
                className={`w-full flex items-center justify-center gap-2 rounded-xl py-3 text-xs sm:text-sm font-bold transition-all shadow ${
                  staffGateUnlocked && isSafetyLoopGreen
                    ? 'bg-[#0070BD] text-white hover:bg-[#0284C7] active:scale-95'
                    : 'bg-slate-800 text-slate-500 border border-white/5 cursor-not-allowed'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {pointAndCallDone
                    ? '👉 指差確認完成：「安全迴路綠燈 · 發車正常！」'
                    : '👉 執行指差確認（手指口誦安全口號）'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/10 px-5 py-3 bg-[#141E33]">
          <span className="text-xs text-slate-400">
            提示：所有燈號轉為綠燈且端牆指差確認無誤後，發車動力將完全解鎖。
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#0070BD] px-5 py-2 text-xs font-bold text-white hover:bg-[#0284C7] active:scale-95 transition-all shadow"
          >
            完成檢視並關閉
          </button>
        </div>
      </div>
    </div>
  );
};
