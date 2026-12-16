import React from 'react';
import { Award, CheckCircle2, Gift, Lock, Trophy, X } from 'lucide-react';
import {
  ACHIEVEMENTS_LIST,
  AchievementProgress,
} from '../sim/achievements';

interface AchievementModalProps {
  isOpen: boolean;
  onClose: () => void;
  progressData: Record<string, AchievementProgress>;
  onClaimReward: (achId: string) => void;
  onClaimAllRewards?: () => void;
}

export const AchievementModal: React.FC<AchievementModalProps> = ({
  isOpen,
  onClose,
  progressData,
  onClaimReward,
  onClaimAllRewards,
}) => {
  if (!isOpen) return null;

  const total = ACHIEVEMENTS_LIST.length;
  const unlockedCount = ACHIEVEMENTS_LIST.filter(
    (a) => progressData[a.id]?.unlocked
  ).length;
  const percent = Math.round((unlockedCount / total) * 100);

  const unclaimedList = ACHIEVEMENTS_LIST.filter(
    (a) => progressData[a.id]?.unlocked && !progressData[a.id]?.claimedReward
  );
  const totalUnclaimedCoins = unclaimedList.reduce((sum, a) => sum + a.coinReward, 0);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="relative flex flex-col w-full max-w-3xl max-h-[90vh] rounded-2xl border border-white/20 bg-[#101726] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4 bg-[#141E33]">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/20 border border-amber-400/40">
              <Trophy className="h-6 w-6 text-amber-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white tracking-wide flex items-center gap-2">
                駕駛成就榮譽榜
              </h2>
              <p className="text-xs text-slate-400">
                記錄並顯示行車專員各項操作、停靠與巡弋榮譽，達成即可領取福利捷運幣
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

        {/* Overall Progress Banner */}
        <div className="px-6 py-3.5 bg-[#0D1322] border-b border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <Award className="h-5 w-5 text-amber-400 shrink-0" />
            <div>
              <span className="text-xs text-slate-400">總成就解鎖進度</span>
              <div className="text-sm font-bold text-white font-mono-tabular">
                {unlockedCount} / {total} 項達成 ({percent}%)
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <div className="w-36 sm:w-52 bg-slate-800 rounded-full h-2.5 overflow-hidden border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-amber-500 via-amber-300 to-emerald-400 transition-all duration-500 rounded-full"
                style={{ width: `${percent}%` }}
              />
            </div>

            {unclaimedList.length > 0 && onClaimAllRewards && (
              <button
                type="button"
                onClick={onClaimAllRewards}
                className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-amber-300 px-3 py-1.5 text-xs font-bold text-slate-950 hover:brightness-110 active:scale-95 shadow-md shadow-amber-400/25 transition-all shrink-0"
              >
                <Gift className="h-3.5 w-3.5" />
                一鍵領取 (+{totalUnclaimedCoins} 幣)
              </button>
            )}
          </div>
        </div>

        {/* Achievement Cards Grid */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {ACHIEVEMENTS_LIST.map((ach) => {
              const prog = progressData[ach.id] ?? {
                id: ach.id,
                unlocked: false,
                currentCount: 0,
              };
              const isUnlocked = prog.unlocked;
              const isClaimed = Boolean(prog.claimedReward);
              const count = Math.min(ach.targetCount, prog.currentCount || 0);
              const progressPct = Math.round((count / ach.targetCount) * 100);

              return (
                <div
                  key={ach.id}
                  className={`flex flex-col justify-between rounded-xl border p-4 transition-all ${
                    isUnlocked
                      ? 'border-amber-400/40 bg-gradient-to-br from-[#1C263D] to-[#162035] shadow-lg'
                      : 'border-white/10 bg-[#0E1524]/80 opacity-75'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl border ${
                        isUnlocked
                          ? 'border-amber-400/50 bg-amber-500/20'
                          : 'border-white/10 bg-slate-800/80'
                      }`}
                    >
                      {ach.icon}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-bold text-white truncate">
                          {ach.title}
                        </h4>
                        {isUnlocked ? (
                          <span className="flex items-center gap-1 text-[11px] font-bold text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded-md border border-amber-400/30">
                            <CheckCircle2 className="h-3.5 w-3.5 text-amber-400" />
                            已達成
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400 bg-slate-800/60 px-2 py-0.5 rounded-md border border-white/5">
                            <Lock className="h-3 w-3" />
                            未達成
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                        {ach.description}
                      </p>
                    </div>
                  </div>

                  {/* Progress bar if target > 1 */}
                  {ach.targetCount > 1 && (
                    <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between gap-3">
                      <div className="flex-1 bg-slate-800/90 rounded-full h-1.5 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isUnlocked ? 'bg-amber-400' : 'bg-sky-500'
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-mono-tabular text-slate-400 shrink-0">
                        {count} / {ach.targetCount}
                      </span>
                    </div>
                  )}

                  {/* Reward & Claim Area */}
                  <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                      <span>🪙 成就福利：</span>
                      <span className="font-mono-tabular">+{ach.coinReward} 幣</span>
                    </div>

                    {isUnlocked ? (
                      isClaimed ? (
                        <span className="flex items-center gap-1 text-[11px] font-bold text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-lg border border-white/5">
                          <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                          已領取
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onClaimReward(ach.id)}
                          className="flex items-center gap-1 text-xs font-bold text-slate-950 bg-gradient-to-r from-amber-400 to-amber-300 px-3 py-1 rounded-lg hover:brightness-110 active:scale-95 shadow-md shadow-amber-400/25 transition-all"
                        >
                          <Gift className="h-3.5 w-3.5" />
                          領取福利
                        </button>
                      )
                    ) : (
                      <span className="text-[11px] text-slate-500">
                        達成後可領
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-white/10 px-6 py-4 bg-[#141E33] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#0070BD] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#0284C7] active:scale-95 transition-all shadow-md"
          >
            關閉
          </button>
        </div>
      </div>
    </div>
  );
};
