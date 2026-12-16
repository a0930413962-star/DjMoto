export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: 'precision' | 'speed' | 'safety' | 'license' | 'route';
  targetCount: number;
  coinReward: number; // 依難度依次發放之捷運幣獎勵
}

export interface AchievementProgress {
  id: string;
  unlocked: boolean;
  unlockedAt?: number;
  currentCount: number;
  claimedReward?: boolean; // 是否已領取福利獎勵（不可重複領取）
}

export const ACHIEVEMENTS_LIST: AchievementDef[] = [
  {
    id: 'accurate_stop_1',
    title: '精準停靠初體驗',
    description: '列車進站停靠誤差小於 20 cm',
    icon: '🎯',
    category: 'precision',
    targetCount: 1,
    coinReward: 100,
  },
  {
    id: 'speed_demon_100',
    title: '破百奔馳',
    description: '列車時速突破 100 km/h',
    icon: '⚡',
    category: 'speed',
    targetCount: 1,
    coinReward: 150,
  },
  {
    id: 'airport_mrt_explorer',
    title: '桃園機捷巡弋',
    description: '駕駛桃園機場捷運（A線）完成運轉載客',
    icon: '✈️',
    category: 'route',
    targetCount: 1,
    coinReward: 300,
  },
  {
    id: 'accurate_stop_10',
    title: '精準停靠 10 次',
    description: '累計達成 10 次停車誤差小於 20 cm 的完美對位',
    icon: '🎖️',
    category: 'precision',
    targetCount: 10,
    coinReward: 400,
  },
  {
    id: 'speed_demon_300',
    title: '極限狂飆 300',
    description: '列車時速突破 300 km/h（限時模擬加速）',
    icon: '🚀',
    category: 'speed',
    targetCount: 1,
    coinReward: 500,
  },
  {
    id: 'door_master',
    title: '安全守門員',
    description: '累計完成 15 次完全正確的側門與月台門連鎖開閉作業',
    icon: '🛡️',
    category: 'safety',
    targetCount: 15,
    coinReward: 600,
  },
  {
    id: 'flawless_full_route',
    title: '無失誤完成全程',
    description: '完成整條路線運轉，全程無超速、無緊急煞車、無開錯側門',
    icon: '✨',
    category: 'safety',
    targetCount: 1,
    coinReward: 800,
  },
  {
    id: 'grade_sss',
    title: '神級駕駛 SSS',
    description: '達成行車綜合評分 SSS 級榮譽',
    icon: '👑',
    category: 'precision',
    targetCount: 1,
    coinReward: 1200,
  },
  {
    id: 'licensed_expert',
    title: '考取行車專員 L5',
    description: '通過嚴格的 L5 駕照實戰考核並取得最高職稱',
    icon: '📜',
    category: 'license',
    targetCount: 1,
    coinReward: 1500,
  },
  {
    id: 'sanying_line_explorer',
    title: '三鶯水岸啟航',
    description: '駕駛新北捷運三鶯線（LB線）巡弋鶯歌陶瓷與三峽風光',
    icon: '🌊',
    category: 'route',
    targetCount: 1,
    coinReward: 350,
  },
  {
    id: 'wenhu_line_explorer',
    title: '文湖高架穿梭',
    description: '駕駛台北捷運文湖線（BR線）穿梭內湖科學園區與木柵山嵐',
    icon: '🚠',
    category: 'route',
    targetCount: 1,
    coinReward: 350,
  },
  {
    id: 'all_lines_explorer',
    title: '全路網營運大師',
    description: '駕駛體驗台北捷運、桃園機捷與新北三鶯線共 7 條營運路線',
    icon: '🗺️',
    category: 'route',
    targetCount: 7,
    coinReward: 3000,
  },
];

const STORAGE_KEY = 'metro_achievements_v1';

export function loadAchievementsProgress(): Record<string, AchievementProgress> {
  const result: Record<string, AchievementProgress> = {};
  for (const a of ACHIEVEMENTS_LIST) {
    result[a.id] = { id: a.id, unlocked: false, currentCount: 0 };
  }

  if (typeof window === 'undefined') return result;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, AchievementProgress>;
      for (const [id, val] of Object.entries(parsed)) {
        if (result[id]) {
          result[id] = { ...result[id], ...val };
        }
      }
    }
  } catch {
    // Ignore storage parse issues
  }
  return result;
}

export function saveAchievementsProgress(data: Record<string, AchievementProgress>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota issues
  }
}

export function unlockOrUpdateAchievement(
  current: Record<string, AchievementProgress>,
  achievementId: string,
  addCount = 1
): { updated: Record<string, AchievementProgress>; newlyUnlocked: AchievementDef | null } {
  const target = ACHIEVEMENTS_LIST.find((a) => a.id === achievementId);
  if (!target) return { updated: current, newlyUnlocked: null };

  const existing = current[achievementId] ?? { id: achievementId, unlocked: false, currentCount: 0 };
  if (existing.unlocked) {
    return { updated: current, newlyUnlocked: null };
  }

  const newCount = existing.currentCount + addCount;
  const isUnlocked = newCount >= target.targetCount;
  const nextItem: AchievementProgress = {
    ...existing,
    currentCount: newCount,
    unlocked: isUnlocked,
    unlockedAt: isUnlocked ? Date.now() : existing.unlockedAt,
  };

  const updated = {
    ...current,
    [achievementId]: nextItem,
  };
  saveAchievementsProgress(updated);

  return {
    updated,
    newlyUnlocked: isUnlocked ? target : null,
  };
}

/**
 * 領取單項成就之福利捷運幣獎勵：
 * - 必須已達成 (unlocked === true)
 * - 不可重複領取 (claimedReward === true 則拒絕)
 * - 依成就難度發放對應捷運幣
 */
export function claimAchievementReward(
  current: Record<string, AchievementProgress>,
  achievementId: string
): { updated: Record<string, AchievementProgress>; reward: number; achievement: AchievementDef | null } {
  const target = ACHIEVEMENTS_LIST.find((a) => a.id === achievementId);
  if (!target) return { updated: current, reward: 0, achievement: null };

  const existing = current[achievementId];
  if (!existing || !existing.unlocked || existing.claimedReward) {
    return { updated: current, reward: 0, achievement: null };
  }

  const updated: Record<string, AchievementProgress> = {
    ...current,
    [achievementId]: {
      ...existing,
      claimedReward: true,
    },
  };
  saveAchievementsProgress(updated);

  return {
    updated,
    reward: target.coinReward,
    achievement: target,
  };
}

/**
 * 一鍵領取所有已達成且未領取之成就福利
 */
export function claimAllAchievementRewards(
  current: Record<string, AchievementProgress>
): { updated: Record<string, AchievementProgress>; totalReward: number; claimedCount: number } {
  let totalReward = 0;
  let claimedCount = 0;
  const updated = { ...current };

  for (const ach of ACHIEVEMENTS_LIST) {
    const prog = updated[ach.id];
    if (prog && prog.unlocked && !prog.claimedReward) {
      updated[ach.id] = { ...prog, claimedReward: true };
      totalReward += ach.coinReward;
      claimedCount++;
    }
  }

  if (claimedCount > 0) {
    saveAchievementsProgress(updated);
  }

  return { updated, totalReward, claimedCount };
}
