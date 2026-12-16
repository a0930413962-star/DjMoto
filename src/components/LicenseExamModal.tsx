import React, { useState } from 'react';
import { Award, CheckCircle2, Lock, ShieldCheck, Train, X } from 'lucide-react';

export type LicenseLevel = 0 | 1 | 2 | 3 | 4 | 5;

export const LICENSE_TITLES: Record<LicenseLevel, string> = {
  0: '未考照學員',
  1: '實習生',
  2: '備取駕駛員',
  3: '駕駛員',
  4: '高手駕駛員',
  5: '行車專員',
};

interface LicenseExamModalProps {
  isOpen: boolean;
  currentLevel: LicenseLevel;
  reviewMode: boolean;
  justPassedL5: boolean;
  onClose: () => void;
  onPassTheoryLevel: (level: 1 | 2 | 3 | 4) => void;
  onStartL5Practical: () => void;
  onUnlockWithZlPassword: (isDeveloper?: boolean) => void;
  onShowToast: (msg: string, variant?: 'info' | 'warning' | 'success') => void;
}

const QUESTION_BANK: Record<
  1 | 2 | 3 | 4,
  {
    title: string;
    rankReward: string;
    prompt: string;
    modeLabel: string;
  }
> = {
  1: {
    title: 'L1 基礎職業認知測驗',
    rankReward: '實習生',
    prompt: '列車員在日常行車作業與安全確認時，必須運用哪四項身體器官來完成記憶與核對？',
    modeLabel: '筆試問答',
  },
  2: {
    title: 'L2 安全作業標準測驗',
    rankReward: '備取駕駛員',
    prompt: '結合 L1 所運用之器官記憶，並同時以手臂與手指指出目標進行確認的安全動作名稱為何？',
    modeLabel: '筆試問答',
  },
  3: {
    title: 'L3 緊急無線電通報實務',
    rankReward: '駕駛員（解鎖開始開車）',
    prompt:
      '【互動通話情境】行駛途中突然發生強烈地震，列車被迫停在相鄰兩站之間。請使用車載無線電向通話對象回報當前狀況與處置方式。',
    modeLabel: '互動通話模擬',
  },
  4: {
    title: 'L4 軌道設備結構測驗',
    rankReward: '高手駕駛員',
    prompt: '請問台北捷運各車站所設置的月台門，共分為哪三種型態？',
    modeLabel: '筆試問答',
  },
};

export const LicenseExamModal: React.FC<LicenseExamModalProps> = ({
  isOpen,
  currentLevel,
  reviewMode,
  justPassedL5,
  onClose,
  onPassTheoryLevel,
  onStartL5Practical,
  onUnlockWithZlPassword,
  onShowToast,
}) => {
  const [selectedStage, setSelectedStage] = useState<1 | 2 | 3 | 4 | 5>(() => {
    if (reviewMode) return 1;
    const next = Math.min(5, currentLevel + 1) as 1 | 2 | 3 | 4 | 5;
    return next;
  });
  const [answer, setAnswer] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [zlPassword, setZlPassword] = useState('');
  const [zlError, setZlError] = useState('');

  if (!isOpen) return null;

  const validateAnswer = (stage: 1 | 2 | 3 | 4, raw: string): boolean => {
    const text = raw.trim();
    if (!text) return false;
    const lower = text.toLowerCase();

    if (stage === 1) {
      const organs = ['口', '眼', '手', '心'];
      const hits = organs.filter((o) => text.includes(o));
      return hits.length >= 3;
    }

    if (stage === 2) {
      return text.includes('指差');
    }

    if (stage === 3) {
      const hasOcc = lower.includes('occ') || text.includes('行控中心') || text.includes('行控');
      const hasBetween =
        text.includes('兩站之間') ||
        text.includes('站間') ||
        text.includes('區間') ||
        text.includes('之間');
      const hasHazard = text.includes('地震') || text.includes('天災');
      const hasStop =
        text.includes('臨時停車') ||
        text.includes('臨停') ||
        text.includes('停車') ||
        text.includes('停駛');
      return hasOcc && hasBetween && hasHazard && hasStop;
    }

    if (stage === 4) {
      const hasHalf = text.includes('半高');
      const hasFull = text.includes('全高');
      const hasOpenTop = text.includes('鏤空');
      return hasHalf && hasFull && hasOpenTop;
    }

    return false;
  };

  const handleSubmitTheory = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedStage === 5) return;

    if (!validateAnswer(selectedStage, answer)) {
      // IRONCLAD RULE: Wrong answer MUST display exact message and NEVER leak hints/answers
      setErrorMsg('你的答案錯誤，請再修改。');
      return;
    }

    setErrorMsg('');
    setAnswer('');
    onPassTheoryLevel(selectedStage);
    const reward = QUESTION_BANK[selectedStage].rankReward;
    onShowToast(`通過 L${selectedStage} 測驗，取得「${reward}」資格！`, 'success');

    if (!reviewMode && selectedStage < 5) {
      setSelectedStage((selectedStage + 1) as 1 | 2 | 3 | 4 | 5);
    }
  };

  const handleZlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const entered = zlPassword.trim();
    if (entered === 'Dj.yn666') {
      setZlError('');
      setZlPassword('');
      onUnlockWithZlPassword(true);
      onShowToast('🌟 神秘暗號驗證成功！歡迎開發人員，已解鎖最高權限並獲贈 8,000 捷運幣！', 'success');
    } else if (entered === '142857') {
      setZlError('');
      setZlPassword('');
      onUnlockWithZlPassword(false);
      onShowToast('ZL 免試通關驗證成功，已切換至 L1～L5 駕照複習模式！', 'success');
    } else {
      setZlError('你的答案錯誤，請再修改。');
    }
  };

  const canAccessStage = (st: 1 | 2 | 3 | 4 | 5): boolean => {
    if (reviewMode) return true;
    return st <= currentLevel + 1;
  };

  const resetViewportScroll = () => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="列車員駕照考試系統"
    >
      <div className="flex max-h-[84dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#121824] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#0D121B] px-6 py-4">
          <div className="flex items-center gap-3">
            <Award className="h-5 w-5 text-[#0070BD]" />
            <div>
              <h2 className="text-lg font-bold tracking-tight text-white">
                {reviewMode ? 'L1 到 L5 駕照考試複習' : '台北捷運列車員駕照考驗中心'}
              </h2>
              <p className="text-xs text-slate-400">
                目前職稱：{LICENSE_TITLES[currentLevel]} · L3 通過後解鎖實際開車權限
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition-transform hover:bg-white/10 hover:text-white active:scale-95"
            aria-label="關閉選單"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* L5 Congratulations Banner (Only shown after passing L5!) */}
        {justPassedL5 && (
          <div className="shrink-0 border-b border-emerald-500/30 bg-emerald-950/50 px-6 py-3 text-sm text-emerald-200">
            恭喜完成 L5 實戰考核並晉升「行車專員」！您已獲得 ZL 免試通關密碼：
            <span className="ml-2 font-mono-tabular font-bold text-white">142857</span>
          </div>
        )}

        {/* Stage Selector Tabs */}
        <div className="flex shrink-0 items-center gap-2 border-b border-white/10 bg-[#161D2A] px-6 py-3 overflow-x-auto">
          {([1, 2, 3, 4, 5] as const).map((lvl) => {
            const unlocked = canAccessStage(lvl);
            const passed = currentLevel >= lvl;
            const active = selectedStage === lvl;
            return (
              <button
                key={lvl}
                type="button"
                disabled={!unlocked}
                onClick={() => {
                  setSelectedStage(lvl);
                  setErrorMsg('');
                  setAnswer('');
                }}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-all active:scale-95 ${
                  active
                    ? 'bg-[#0070BD] text-white'
                    : unlocked
                      ? 'bg-[#1E2636] text-slate-200 hover:bg-[#273247]'
                      : 'bg-[#121722] text-slate-500 cursor-not-allowed opacity-60'
                }`}
              >
                {passed ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                ) : !unlocked ? (
                  <Lock className="h-3.5 w-3.5" />
                ) : null}
                <span>L{lvl}</span>
                <span className="text-[11px] opacity-80">{LICENSE_TITLES[lvl]}</span>
              </button>
            );
          })}
        </div>

        {/* Body (scrollable inside modal so screen never overflows) */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {selectedStage !== 5 ? (
            <form
              onSubmit={(e) => {
                resetViewportScroll();
                handleSubmitTheory(e);
              }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{QUESTION_BANK[selectedStage].title}</span>
                <span>{QUESTION_BANK[selectedStage].modeLabel}</span>
              </div>

              <div className="rounded-lg border border-white/10 bg-[#0D121B] p-4 text-sm leading-relaxed text-slate-100">
                {QUESTION_BANK[selectedStage].prompt}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-2">
                  {selectedStage === 3 ? '無線電通話發話內容' : '作答內容'}
                </label>
                {selectedStage === 3 ? (
                  <textarea
                    rows={3}
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    onBlur={resetViewportScroll}
                    placeholder="請輸入您的回報內容"
                    className="w-full rounded-lg border border-white/15 bg-[#0A0E15] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#0070BD] focus:outline-none"
                  />
                ) : (
                  <input
                    type="text"
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    onBlur={resetViewportScroll}
                    placeholder="請輸入您的回答"
                    className="w-full rounded-lg border border-white/15 bg-[#0A0E15] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#0070BD] focus:outline-none"
                  />
                )}
              </div>

              {errorMsg && (
                <p className="text-sm font-medium text-red-400" role="alert">
                  {errorMsg}
                </p>
              )}

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 active:scale-95 transition-transform"
                >
                  退出考驗
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0070BD] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0284C7] active:scale-95 transition-transform"
                >
                  送出作答
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>L5 嚴格實戰駕駛考核</span>
                <span>晉升職稱：行車專員</span>
              </div>

              <div className="rounded-lg border border-white/10 bg-[#0D121B] p-4 space-y-2 text-sm text-slate-200">
                <p className="font-semibold text-white">
                  系統將隨機抽取「淡水信義線」連續 3 座車站（A → B → C）進行純手動駕駛考核：
                </p>
                <ul className="list-disc pl-5 space-y-1 text-xs text-slate-300">
                  <li>ATO 自動駕駛按鈕將停用（純手動操作）。</li>
                  <li>嚴禁過站不停、嚴禁行進間開啟車門、嚴禁超過 85 km/h。</li>
                  <li>進站停妥後須於 20 秒內開啟車門，聽到關門警示音後須及時關門。</li>
                </ul>
              </div>

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 active:scale-95 transition-transform"
                >
                  返回
                </button>
                <button
                  type="button"
                  onClick={onStartL5Practical}
                  className="flex items-center gap-2 rounded-lg bg-[#E3002C] px-5 py-2 text-xs font-semibold text-white hover:bg-[#F43F5E] active:scale-95 transition-transform"
                >
                  <Train className="h-4 w-4" />
                  <span>{reviewMode ? '開啟 L5 手動演練' : '開始 L5 實戰考核'}</span>
                </button>
              </div>
            </div>
          )}

          {/* ZL Bypass Password Entry (No password hints shown!) */}
          {!reviewMode && (
            <form
              onSubmit={handleZlSubmit}
              className="border-t border-white/10 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <ShieldCheck className="h-4 w-4 text-slate-400 shrink-0" />
                <span>持有 ZL 免試通關密碼？</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  value={zlPassword}
                  onChange={(e) => setZlPassword(e.target.value)}
                  onBlur={resetViewportScroll}
                  placeholder="請輸入通關密碼"
                  className="w-40 rounded-lg border border-white/15 bg-[#0A0E15] px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-[#0070BD] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg border border-white/15 bg-[#1E2636] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-[#273247] active:scale-95 transition-transform whitespace-nowrap"
                >
                  驗證密碼
                </button>
              </div>
            </form>
          )}
          {zlError && !reviewMode && (
            <p className="text-xs font-medium text-red-400 text-right">{zlError}</p>
          )}
        </div>
      </div>
    </div>
  );
};
