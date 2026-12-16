import React, { useEffect, useRef, useState } from 'react';
import type { ActiveRoute, RouteStationInstance } from '../data/taipeiMetroData';
import type { TrainSimState } from '../sim/trainPhysics';
import type { BroadcastBanner } from './CabHud';

interface MetroSiDisplayProps {
  route: ActiveRoute;
  sim: TrainSimState;
  broadcastBanner?: BroadcastBanner | null;
  className?: string;
}

export const MetroSiDisplay: React.FC<MetroSiDisplayProps> = ({
  route,
  sim,
  broadcastBanner,
  className = '',
}) => {
  // Language pagination: strictly upward slide
  const [lang, setLang] = useState<'zh' | 'en'>('zh');
  const [prevLang, setPrevLang] = useState<'zh' | 'en' | null>(null);
  const [isLangTransitioning, setIsLangTransitioning] = useState(false);

  // Blinking clock (~1.2Hz: 420ms on, 420ms off)
  const [blinkOn, setBlinkOn] = useState(true);

  // Door arrows sequential up counter (0, 1, 2, 3)
  const [doorArrowStep, setDoorArrowStep] = useState(0);

  // Door closing sequence state machine
  // 'idle' -> 'zh_sweep' -> 'en_sweep' -> 'exit_slide' -> 'idle'
  const [closingStep, setClosingStep] = useState<'idle' | 'zh_sweep' | 'en_sweep' | 'exit_slide'>('idle');
  const closingTimersRef = useRef<number[]>([]);
  const prevDoorStatusRef = useRef(sim.doorStatus);

  // Clear all pending closing sequence timers
  const clearClosingTimers = () => {
    closingTimersRef.current.forEach((id) => clearTimeout(id));
    closingTimersRef.current = [];
  };

  // 1. Language Pagination Timer (strictly upward every 6.5 seconds)
  useEffect(() => {
    // If in door closing sequence, pause station sequence pagination
    if (closingStep !== 'idle') return;

    const interval = setInterval(() => {
      setLang((current) => {
        const next = current === 'zh' ? 'en' : 'zh';
        setPrevLang(current);
        setIsLangTransitioning(true);

        const timer = window.setTimeout(() => {
          setIsLangTransitioning(false);
          setPrevLang(null);
        }, 460);
        closingTimersRef.current.push(timer);

        return next;
      });
    }, 6500);

    return () => clearInterval(interval);
  }, [closingStep]);

  // 2. Blinking phase clock for 3-phase station indicator
  useEffect(() => {
    const blinkInterval = setInterval(() => {
      setBlinkOn((b) => !b);
    }, 450);
    return () => clearInterval(blinkInterval);
  }, []);

  // 3. Upward arrow sequence for doors opening/open
  useEffect(() => {
    const isDoorActive = sim.doorStatus === 'OPEN' || sim.doorStatus === 'OPENING';
    if (!isDoorActive) {
      setDoorArrowStep(0);
      return;
    }

    const arrowInterval = setInterval(() => {
      setDoorArrowStep((step) => (step + 1) % 4);
    }, 320);

    return () => clearInterval(arrowInterval);
  }, [sim.doorStatus]);

  // 4. Door Closing Sequence Trigger & Lifecycle Management
  // Specs:
  // 觸發車門關閉時，先讓「車門即將關閉」從左往右滑動顯示。
  // 接著讓英文「Doors Closing」從左往右滑動顯示。
  // 最後再往上滑動接回原本的站序顯示，並確保切換狀態時清除舊的計時器與動畫狀態，避免卡住或重疊。
  useEffect(() => {
    const prevStatus = prevDoorStatusRef.current;
    prevDoorStatusRef.current = sim.doorStatus;

    if (sim.doorStatus === 'CLOSING' && prevStatus !== 'CLOSING') {
      // Start door closing sequence
      clearClosingTimers();
      setClosingStep('zh_sweep');

      // After 2.2s of ZH sweep, switch to EN sweep
      const t1 = window.setTimeout(() => {
        setClosingStep('en_sweep');

        // After 2.2s of EN sweep, slide up back to station display
        const t2 = window.setTimeout(() => {
          setClosingStep('exit_slide');

          // After 0.45s slide up transition, return to idle
          const t3 = window.setTimeout(() => {
            setClosingStep('idle');
          }, 460);
          closingTimersRef.current.push(t3);
        }, 2200);
        closingTimersRef.current.push(t2);
      }, 2200);
      closingTimersRef.current.push(t1);
    } else if (sim.doorStatus !== 'CLOSING' && closingStep !== 'idle' && closingStep !== 'exit_slide') {
      // If closing was cancelled or finished prematurely, gracefully cleanup
      clearClosingTimers();
      setClosingStep('idle');
    }

    return () => {
      // Cleanup on unmount or deps change
    };
  }, [sim.doorStatus, closingStep]);

  // Clear timers on component unmount
  useEffect(() => {
    return () => {
      clearClosingTimers();
    };
  }, []);

  // Compute 3-station sequence: A -> B -> C
  const totalStations = route.stations.length;
  const isDocked =
    sim.dockedStationIndex !== null ||
    (sim.distToNextStation < 15 && sim.speedKmh < 1.0) ||
    sim.doorStatus !== 'CLOSED';

  // Target Station B
  const stationBIndex =
    sim.dockedStationIndex !== null
      ? sim.dockedStationIndex
      : Math.min(totalStations - 1, Math.max(0, sim.nextStationIndex));

  const stationB: RouteStationInstance = route.stations[stationBIndex];

  // Station A: previous station (or station 0)
  const stationAIndex = Math.max(0, stationBIndex - 1);
  const stationA: RouteStationInstance =
    stationAIndex !== stationBIndex ? route.stations[stationAIndex] : stationB;

  // Station C: subsequent station (or null if at terminal)
  const stationCIndex = stationBIndex + 1;
  const stationC: RouteStationInstance | null =
    stationCIndex < totalStations ? route.stations[stationCIndex] : null;

  // 3-Phase Logic:
  // Phase 1: 開往 B 站 (dist > 250m & !isDocked) -> 只閃爍 A 到 B 之間的箭頭，站名保持常亮
  // Phase 2: B 站快要到了 (dist <= 250m & !isDocked) -> 閃爍 B 站名，箭頭恢復常亮不閃爍
  // Phase 3: 已到站停靠 (isDocked) -> 所有站名與箭頭都常亮不閃爍
  const isArrivingSoon = !isDocked && sim.distToNextStation <= 250;
  const isCruising = !isDocked && !isArrivingSoon;

  // Arrow A->B flashing: only in Phase 1 (cruising)
  const arrowAbOpacity = isCruising ? (blinkOn ? 1 : 0.15) : 1;

  // Station B flashing: only in Phase 2 (arriving soon)
  const stationBOpacity = isArrivingSoon ? (blinkOn ? 1 : 0.15) : 1;

  // Station A and C are always solid
  const stationAOpacity = 1;
  const stationCOpacity = 1;
  const arrowBcOpacity = 1;

  // Door opening progress for animated door icon
  const doorSpreadPx =
    sim.doorStatus === 'OPEN'
      ? 6.5
      : sim.doorStatus === 'OPENING'
      ? 6.5 * (sim.doorProgress ?? 1)
      : sim.doorStatus === 'CLOSING'
      ? 6.5 * (1 - (sim.doorProgress ?? 0))
      : 0;

  // Destination station formatted
  const destZh = route.destinationZh.split('').join(' ');
  const destEn = route.destinationEn;

  // Render a 3-station content block for a specific language
  const renderStationSequence = (l: 'zh' | 'en') => {
    const nameA = l === 'zh' ? stationA.nameZh : stationA.nameEn;
    const nameB = l === 'zh' ? stationB.nameZh : stationB.nameEn;
    const nameC = stationC ? (l === 'zh' ? stationC.nameZh : stationC.nameEn) : null;

    return (
      <div className="flex items-center justify-center gap-3 sm:gap-6 whitespace-nowrap text-sm sm:text-base font-extrabold tracking-widest">
        {/* Station A */}
        <span
          className="transition-opacity duration-150 text-[#FF4500] drop-shadow-[0_0_2px_rgba(255,69,0,0.85)]"
          style={{ opacity: stationAOpacity }}
        >
          {nameA}
        </span>

        {/* Arrow A -> B */}
        <span
          className="text-[#00E676] font-mono transition-opacity duration-150 drop-shadow-[0_0_2px_rgba(0,230,118,0.85)]"
          style={{ opacity: arrowAbOpacity }}
        >
          →
        </span>

        {/* Station B (Target / Current) */}
        <span
          className="transition-opacity duration-150 text-[#FF4500] drop-shadow-[0_0_2px_rgba(255,69,0,0.85)]"
          style={{ opacity: stationBOpacity }}
        >
          {nameB}
        </span>

        {/* Arrow B -> C (if station C exists) */}
        {nameC && (
          <>
            <span
              className="text-[#00E676] font-mono transition-opacity duration-150 drop-shadow-[0_0_2px_rgba(0,230,118,0.85)]"
              style={{ opacity: arrowBcOpacity }}
            >
              →
            </span>

            {/* Station C */}
            <span
              className="transition-opacity duration-150 text-[#FF4500] drop-shadow-[0_0_2px_rgba(255,69,0,0.85)]"
              style={{ opacity: stationCOpacity }}
            >
              {nameC}
            </span>
          </>
        )}
      </div>
    );
  };

  return (
    <div
      className={`relative mx-auto flex w-full max-w-4xl items-center justify-between overflow-hidden rounded-md border border-[#3E4957] bg-[#161B22] p-1.5 shadow-[0_4px_24px_rgba(0,0,0,0.8)] select-none ${className}`}
      style={{
        boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.1), 0 8px 24px rgba(0,0,0,0.7)',
      }}
    >
      {/* Aluminum Bezel Trim Effect */}
      <div className="absolute inset-0 pointer-events-none rounded-md border-t border-white/20" />

      {/* Main Black LED Screen Frame */}
      <div className="relative flex h-10 w-full items-center justify-between rounded bg-[#06090E] px-2 sm:px-3 shadow-inner led-matrix-bg border border-[#1F2937]/70">
        {/* ========================================================= */}
        {/* LEFT ZONE: Double Green Doors Opening Graphic with Arrows */}
        {/* ========================================================= */}
        <div
          className="relative flex h-8 w-14 shrink-0 items-center justify-center overflow-hidden"
          title={`車門狀態: ${sim.doorStatus}`}
        >
          {/* Outer door frame container */}
          <div className="relative flex h-7 w-12 items-center justify-center">
            {/* Left Door Leaf */}
            <div
              className="relative h-6 w-5 rounded-[2px] border-2 border-[#00E676] bg-[#00E676]/10 flex flex-col items-center justify-between py-0.5 shadow-[0_0_4px_rgba(0,230,118,0.5)] transition-transform duration-200"
              style={{
                transform: `translateX(-${doorSpreadPx}px)`,
              }}
            >
              {/* Upper window pane */}
              <div className="h-2 w-3 rounded-xs border border-[#00E676]/70 bg-[#00E676]/20" />
              {/* Orange-Red Left Arrow */}
              <span className="text-[9px] font-bold leading-none text-[#FF4500] drop-shadow-[0_0_2px_rgba(255,69,0,0.8)]">
                ←
              </span>
            </div>

            {/* Right Door Leaf */}
            <div
              className="relative h-6 w-5 rounded-[2px] border-2 border-[#00E676] bg-[#00E676]/10 flex flex-col items-center justify-between py-0.5 shadow-[0_0_4px_rgba(0,230,118,0.5)] transition-transform duration-200"
              style={{
                transform: `translateX(${doorSpreadPx}px)`,
              }}
            >
              {/* Upper window pane */}
              <div className="h-2 w-3 rounded-xs border border-[#00E676]/70 bg-[#00E676]/20" />
              {/* Orange-Red Right Arrow */}
              <span className="text-[9px] font-bold leading-none text-[#FF4500] drop-shadow-[0_0_2px_rgba(255,69,0,0.8)]">
                →
              </span>
            </div>

            {/* Bottom Seam Center: 3 Orange-Red Upward Arrows ▲ */}
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 flex flex-col items-center gap-[1px] pointer-events-none z-10">
              {/* Arrow 3 (Top) */}
              <span
                className="text-[6px] leading-none transition-opacity duration-150 text-[#FF4500] drop-shadow-[0_0_2px_rgba(255,69,0,0.9)]"
                style={{
                  opacity:
                    sim.doorStatus === 'OPEN' || sim.doorStatus === 'OPENING'
                      ? doorArrowStep >= 3
                        ? 1
                        : 0.15
                      : 0.15,
                }}
              >
                ▲
              </span>
              {/* Arrow 2 (Middle) */}
              <span
                className="text-[6px] leading-none transition-opacity duration-150 text-[#FF4500] drop-shadow-[0_0_2px_rgba(255,69,0,0.9)]"
                style={{
                  opacity:
                    sim.doorStatus === 'OPEN' || sim.doorStatus === 'OPENING'
                      ? doorArrowStep >= 2
                        ? 1
                        : 0.15
                      : 0.15,
                }}
              >
                ▲
              </span>
              {/* Arrow 1 (Bottom) */}
              <span
                className="text-[6px] leading-none transition-opacity duration-150 text-[#FF4500] drop-shadow-[0_0_2px_rgba(255,69,0,0.9)]"
                style={{
                  opacity:
                    sim.doorStatus === 'OPEN' || sim.doorStatus === 'OPENING'
                      ? doorArrowStep >= 1
                        ? 1
                        : 0.15
                      : 0.15,
                }}
              >
                ▲
              </span>
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* CENTER ZONE: A -> B -> C Sequence & Upward Pagination      */}
        {/* (or Door Closing Left-to-Right Sweeps)                     */}
        {/* ========================================================= */}
        <div className="relative mx-2 flex-1 h-8 overflow-hidden flex items-center justify-center">
          {/* MODE A: Door Closing Sequence (Left-to-Right Sweeps) */}
          {closingStep === 'zh_sweep' && (
            <div className="w-full overflow-hidden flex items-center justify-center">
              <div className="si-sweep-l2r flex items-center gap-2 whitespace-nowrap text-sm sm:text-base font-extrabold tracking-widest text-[#FF4500] drop-shadow-[0_0_3px_rgba(255,69,0,0.9)]">
                <span className="text-amber-400">⚠️</span>
                <span>車 門 即 將 關 閉</span>
                <span className="text-amber-400">⚠️</span>
              </div>
            </div>
          )}

          {closingStep === 'en_sweep' && (
            <div className="w-full overflow-hidden flex items-center justify-center">
              <div className="si-sweep-l2r flex items-center gap-2 whitespace-nowrap text-sm sm:text-base font-extrabold tracking-widest text-[#FF4500] drop-shadow-[0_0_3px_rgba(255,69,0,0.9)]">
                <span className="text-amber-400">⚠️</span>
                <span>Doors Closing</span>
                <span className="text-amber-400">⚠️</span>
              </div>
            </div>
          )}

          {/* MODE B: Exit slide upwards back to normal station display */}
          {closingStep === 'exit_slide' && (
            <div className="relative w-full h-full flex items-center justify-center">
              <div className="absolute inset-0 si-slide-out-up flex items-center justify-center">
                <span className="text-sm sm:text-base font-extrabold tracking-widest text-[#FF4500] drop-shadow-[0_0_3px_rgba(255,69,0,0.9)]">
                  Doors Closing
                </span>
              </div>
              <div className="absolute inset-0 si-slide-in-up flex items-center justify-center">
                {renderStationSequence(lang)}
              </div>
            </div>
          )}

          {/* MODE C: Regular 3-Station Sequence with Upward Slide Pagination */}
          {closingStep === 'idle' && (
            <div className="relative w-full h-full flex items-center justify-center">
              {/* Optional Active Transfer Announcement Marquee (replaces intrusive yellow toast) */}
              {broadcastBanner && broadcastBanner.kind === 'transfer' ? (
                <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#FF4500] whitespace-nowrap drop-shadow-[0_0_2px_rgba(255,69,0,0.85)]">
                  <span className="rounded bg-[#FF4500]/20 px-1.5 py-0.2 border border-[#FF4500]/50 text-amber-300">
                    轉乘提示
                  </span>
                  <span>{lang === 'zh' ? broadcastBanner.zh : broadcastBanner.en}</span>
                </div>
              ) : isLangTransitioning && prevLang ? (
                <>
                  {/* Exiting View: slides strictly UPWARDS out */}
                  <div className="absolute inset-0 si-slide-out-up flex items-center justify-center">
                    {renderStationSequence(prevLang)}
                  </div>
                  {/* Entering View: slides strictly UPWARDS in */}
                  <div className="absolute inset-0 si-slide-in-up flex items-center justify-center">
                    {renderStationSequence(lang)}
                  </div>
                </>
              ) : (
                /* Static Active View (Zero vertical jitter) */
                <div className="w-full flex items-center justify-center">
                  {renderStationSequence(lang)}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ========================================================= */}
        {/* RIGHT ZONE: Route Border Box with Code & Destination      */}
        {/* ========================================================= */}
        <div
          className="relative flex h-7 shrink-0 items-center gap-1.5 rounded-[3px] border px-2 py-0.5 shadow-sm"
          style={{
            borderColor: route.lineColor,
            backgroundColor: `${route.lineColor}15`,
            boxShadow: `0 0 6px ${route.lineColor}40`,
          }}
          title={`路線: ${route.lineNameZh}往${route.destinationZh}`}
        >
          {/* Square Route Code Box (e.g. [ R ], [ BL ], [ G ]) */}
          <div
            className="flex h-5 min-w-[20px] items-center justify-center rounded-[2px] border px-1 text-[11px] font-black font-mono leading-none tracking-tight"
            style={{
              borderColor: route.lineColor,
              color: '#FFFFFF',
              backgroundColor: route.lineColor,
              textShadow: '0 0 2px rgba(0,0,0,0.8)',
            }}
          >
            {route.lineId}
          </div>

          {/* Destination Station Name */}
          <span
            className="text-xs sm:text-sm font-extrabold tracking-wider whitespace-nowrap text-[#FF4500] drop-shadow-[0_0_2px_rgba(255,69,0,0.85)]"
          >
            {lang === 'zh' ? destZh : destEn}
          </span>
        </div>
      </div>
    </div>
  );
};
