export type DriverGrade = 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export interface StationScoreRecord {
  stationCode: string;
  stationNameZh: string;
  stopErrorCm: number;
  stopScore: number;
  timestamp: number;
}

export interface DriverScoreState {
  currentScore: number;
  grade: DriverGrade;
  accurateStopsCount: number; // 誤差 <= 20cm
  flawlessRun: boolean;
  ebCount: number;
  wrongDoorSideCount: number;
  speedViolationsCount: number;
  stops: StationScoreRecord[];
}

export const GRADE_THRESHOLDS: { min: number; grade: DriverGrade; label: string; color: string }[] = [
  { min: 960, grade: 'SSS', label: '神級行車專員', color: '#F59E0B' },
  { min: 900, grade: 'SS', label: '特級列車長', color: '#A855F7' },
  { min: 820, grade: 'S', label: '資深正駕駛', color: '#10B981' },
  { min: 740, grade: 'A', label: '合格駕駛員', color: '#0284C7' },
  { min: 650, grade: 'B', label: '見習駕駛員', color: '#06B6D4' },
  { min: 550, grade: 'C', label: '基礎學員', color: '#EAB308' },
  { min: 450, grade: 'D', label: '待加強', color: '#F97316' },
  { min: 0, grade: 'E', label: '不合格', color: '#EF4444' },
];

export function computeGrade(score: number): DriverGrade {
  const clamped = Math.max(0, Math.min(1000, score));
  for (const item of GRADE_THRESHOLDS) {
    if (clamped >= item.min) {
      return item.grade;
    }
  }
  return 'E';
}

export function getGradeBadgeColor(grade: DriverGrade): string {
  const match = GRADE_THRESHOLDS.find((g) => g.grade === grade);
  return match?.color ?? '#94A3B8';
}

export function createInitialScoreState(): DriverScoreState {
  return {
    currentScore: 920,
    grade: 'SS',
    accurateStopsCount: 0,
    flawlessRun: true,
    ebCount: 0,
    wrongDoorSideCount: 0,
    speedViolationsCount: 0,
    stops: [],
  };
}

export function recordStationStopScore(
  state: DriverScoreState,
  stationCode: string,
  stationNameZh: string,
  errorMeters: number
): { next: DriverScoreState; deltaScore: number; stopGrade: DriverGrade } {
  const absCm = Math.round(Math.abs(errorMeters) * 100);
  let stopScore = 100;
  let delta = 0;

  if (absCm <= 10) {
    stopScore = 100;
    delta = +15;
  } else if (absCm <= 20) {
    stopScore = 95;
    delta = +8;
  } else if (absCm <= 40) {
    stopScore = 85;
    delta = -5;
  } else if (absCm <= 70) {
    stopScore = 70;
    delta = -20;
  } else if (absCm <= 120) {
    stopScore = 55;
    delta = -45;
  } else {
    stopScore = 30;
    delta = -75;
  }

  const isAccurate = absCm <= 20;
  const newScore = Math.max(0, Math.min(1000, state.currentScore + delta));
  const newGrade = computeGrade(newScore);

  const stopRecord: StationScoreRecord = {
    stationCode,
    stationNameZh,
    stopErrorCm: Math.round(errorMeters * 100),
    stopScore,
    timestamp: Date.now(),
  };

  const next: DriverScoreState = {
    ...state,
    currentScore: newScore,
    grade: newGrade,
    accurateStopsCount: state.accurateStopsCount + (isAccurate ? 1 : 0),
    stops: [...state.stops, stopRecord],
  };

  const stopGrade = computeGrade(stopScore * 10);
  return { next, deltaScore: delta, stopGrade };
}

export function penalizeScore(
  state: DriverScoreState,
  penalty: number,
  reason: 'EB' | 'WRONG_DOOR' | 'SPEED_VIOLATION'
): DriverScoreState {
  const newScore = Math.max(0, Math.min(1000, state.currentScore - penalty));
  return {
    ...state,
    currentScore: newScore,
    grade: computeGrade(newScore),
    flawlessRun: false,
    ebCount: state.ebCount + (reason === 'EB' ? 1 : 0),
    wrongDoorSideCount: state.wrongDoorSideCount + (reason === 'WRONG_DOOR' ? 1 : 0),
    speedViolationsCount: state.speedViolationsCount + (reason === 'SPEED_VIOLATION' ? 1 : 0),
  };
}
