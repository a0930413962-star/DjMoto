import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

interface CompanionMentorProps {
  /** IRONCLAD RULE: Only visible during License Exam (L1-L4 modal or L5 practical exam)! */
  visible: boolean;
  isL5Practical: boolean;
  speedKmh: number;
  distToNextStation: number;
  doorStatus: string;
  l5ClosingWarning: boolean;
}

const THREE_MINUTES_MS = 180_000;
const MAX_TIPS_IN_WINDOW = 5;

export const CompanionMentor: React.FC<CompanionMentorProps> = ({
  visible,
  isL5Practical,
  speedKmh,
  distToNextStation,
  doorStatus,
  l5ClosingWarning,
}) => {
  const [message, setMessage] = useState<string | null>(null);
  const timestampsRef = useRef<number[]>([]);
  const hideTimerRef = useRef<number | null>(null);

  const tryShowTip = (tip: string) => {
    const now = Date.now();
    timestampsRef.current = timestampsRef.current.filter(
      (t) => now - t < THREE_MINUTES_MS
    );

    // IRONCLAD RULE: Never exceed 5 tips in any 3-minute window!
    if (timestampsRef.current.length >= MAX_TIPS_IN_WINDOW) {
      return;
    }

    timestampsRef.current.push(now);
    setMessage(tip);

    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setMessage(null);
    }, 5500);
  };

  // Clear active bubble when leaving exam
  useEffect(() => {
    if (!visible) {
      setMessage(null);
    }
  }, [visible]);

  // Occasional exam encouragement / operational tips (only while exam is active, max 5 per 3 mins)
  useEffect(() => {
    if (!visible) return;
    const interval = window.setInterval(() => {
      if (Math.random() > 0.42) return;

      if (isL5Practical) {
        if (l5ClosingWarning) {
          tryShowTip('響起關門警示音了！請立刻按下「關門」完成出發作業。');
        } else if (distToNextStation > 35 && distToNextStation < 260 && speedKmh > 40) {
          tryShowTip('快到站囉，記得提前煞車對位，不要超過速限或過站！');
        } else if (doorStatus === 'OPEN') {
          tryShowTip('門已開啟，注意後續關門警示音，聽到後要馬上關門！');
        } else {
          tryShowTip('L5 考核加油！保持穩定車速，留意前方距離 Dist。');
        }
      } else {
        const examCheers = [
          '小老師在旁邊陪你考試喔，靜下心仔細看題目再作答！',
          '考過 L3 就能解鎖「開始開車」權限囉，加油！',
          '每一關答對都會升級駕駛職稱，穩穩作答沒問題的。',
        ];
        tryShowTip(examCheers[Math.floor(Math.random() * examCheers.length)]);
      }
    }, 24000);

    return () => window.clearInterval(interval);
  }, [visible, isL5Practical, speedKmh, distToNextStation, doorStatus, l5ClosingWarning]);

  useEffect(() => {
    if (visible && isL5Practical && l5ClosingWarning) {
      tryShowTip('聽到關門警報了！請馬上關門！');
    }
  }, [visible, isL5Practical, l5ClosingWarning]);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    };
  }, []);

  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed right-4 bottom-24 z-[60] flex flex-col items-end gap-2">
      {message && (
        <div className="pointer-events-auto max-w-[240px] rounded-xl border border-sky-400/40 bg-[#121824]/95 px-3.5 py-2.5 text-xs leading-relaxed text-slate-100 shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <span className="font-semibold text-sky-300">小精靈導師（小老師）</span>
            <button
              type="button"
              onClick={() => setMessage(null)}
              className="text-slate-400 hover:text-white"
              aria-label="關閉導師提醒"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1">{message}</p>
        </div>
      )}

      <button
        type="button"
        onClick={() =>
          tryShowTip(
            isL5Practical
              ? 'L5 實戰考核進行中：禁過站、禁超速、進站 20 秒內開門，加油！'
              : '小老師陪你一起考駕照！有信心一定能順利通過。'
          )
        }
        title="小精靈導師（小老師）"
        className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border border-sky-400/50 bg-[#121824]/95 shadow-2xl transition-transform hover:scale-105 active:scale-95"
      >
        <svg viewBox="0 0 48 48" className="h-8 w-8" aria-hidden="true">
          <circle cx="24" cy="26" r="14" fill="#0070BD" />
          <path d="M14 17 L18 8 L24 14 L30 8 L34 17 Z" fill="#38BDF8" />
          <circle cx="19" cy="25" r="2.2" fill="#FFFFFF" />
          <circle cx="29" cy="25" r="2.2" fill="#FFFFFF" />
          <path
            d="M19 31 Q24 35 29 31"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );
};
