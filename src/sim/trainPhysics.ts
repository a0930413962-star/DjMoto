import { ActiveRoute, RouteStationInstance } from '../data/taipeiMetroData';

export type Notch =
  | 'EB'
  | 'B7'
  | 'B6'
  | 'B5'
  | 'B4'
  | 'B3'
  | 'B2'
  | 'B1'
  | 'N'
  | 'P1'
  | 'P2'
  | 'P3'
  | 'P4';

export const NOTCH_ORDER: Notch[] = [
  'EB',
  'B7',
  'B6',
  'B5',
  'B4',
  'B3',
  'B2',
  'B1',
  'N',
  'P1',
  'P2',
  'P3',
  'P4',
];

export const MAX_TRAIN_SPEED_KMH = 500;
export const EB_DECEL_KMH_PER_SEC = 300; // -300 km/h/s per specification

export interface TrackPointSample {
  s: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  elevatedFactor: number; // 0 = underground, 1 = elevated
}

export const DEPOT_LEAD_METERS = 280;

export interface TrackGeometryProfile {
  samples: TrackPointSample[];
  sampleStepMeters: number;
  totalLength: number;
  minS?: number;
}

/**
 * Calculates smooth continuous lateral offset and tangent for opposite Track 2:
 * - 5.4m standard dual side platform / tunnel separation
 * - Smoothly curves outward to 10.2m over 80m transition for island platform clearance
 * - Continuous without breaks or intersecting platform decks
 */
export function getOppositeTrackLateralOffset(
  route: ActiveRoute,
  s: number
): { offset: number; dOffsetDs: number } {
  for (const st of route.stations) {
    if (st.platformType === 'island' || st.doorSide === 'left') {
      const stop = st.stopMeters;
      // Approach transition curve: stop - 150 to stop - 70 (80m smooth S-curve)
      if (s >= stop - 150 && s < stop - 70) {
        const t = (s - (stop - 150)) / 80;
        const smooth = t * t * (3 - 2 * t);
        const dSmooth = (6 * t * (1 - t)) / 80;
        return {
          offset: 5.4 + (10.2 - 5.4) * smooth,
          dOffsetDs: (10.2 - 5.4) * dSmooth,
        };
      }
      // Station platform zone: stop - 70 to stop + 70
      if (s >= stop - 70 && s <= stop + 70) {
        return { offset: 10.2, dOffsetDs: 0 };
      }
      // Departure transition curve: stop + 70 to stop + 150 (80m smooth S-curve)
      if (s > stop + 70 && s <= stop + 150) {
        const t = (s - (stop + 70)) / 80;
        const smooth = t * t * (3 - 2 * t);
        const dSmooth = (6 * t * (1 - t)) / 80;
        return {
          offset: 10.2 - (10.2 - 5.4) * smooth,
          dOffsetDs: -(10.2 - 5.4) * dSmooth,
        };
      }
    }
  }

  return { offset: 5.4, dOffsetDs: 0 };
}

/**
 * Generates deterministic 3D spline coordinates:
 * - Depot garage & staging turnout tracks from s = -DEPOT_LEAD_METERS (-280m) to 0m
 * - Station 1 starts at s = 0m
 * - Route stations from s = 0m to totalLength
 */
export function buildTrackProfile(route: ActiveRoute): TrackGeometryProfile {
  const step = 4; // 4 meters per sample
  const minS = -DEPOT_LEAD_METERS; // -280m
  const totalLength = route.totalLengthMeters + 220; // tail overrun past terminal

  // Precompute elevation target per station
  const getElevatedFactorAtS = (s: number): number => {
    if (s <= 0) return route.stations[0]?.elevated ? 1 : 0;
    const sts = route.stations;
    if (sts.length === 0) return 0;
    if (s <= sts[0].stopMeters) return sts[0].elevated ? 1 : 0;
    for (let i = 0; i < sts.length - 1; i++) {
      const a = sts[i];
      const b = sts[i + 1];
      if (s >= a.stopMeters && s <= b.stopMeters) {
        const ea = a.elevated ? 1 : 0;
        const eb = b.elevated ? 1 : 0;
        if (ea === eb) return ea;
        const mid = (a.stopMeters + b.stopMeters) * 0.5;
        const rampHalf = 140;
        if (s <= mid - rampHalf) return ea;
        if (s >= mid + rampHalf) return eb;
        const t = (s - (mid - rampHalf)) / (rampHalf * 2);
        const smooth = t * t * (3 - 2 * t);
        return ea + (eb - ea) * smooth;
      }
    }
    return sts[sts.length - 1].elevated ? 1 : 0;
  };

  // Curvature function based on inter-station curveHint
  const getCurvatureAtS = (s: number): number => {
    if (s <= 0) {
      // 100% straight alignment from depot garage into station 0 (no slant or crook)
      return 0;
    }
    const sts = route.stations;
    for (let i = 0; i < sts.length - 1; i++) {
      const a = sts[i];
      const b = sts[i + 1];
      if (s >= a.stopMeters && s <= b.stopMeters) {
        const distFromA = s - a.stopMeters;
        const distToB = b.stopMeters - s;
        if (distFromA < 130 || distToB < 130) return 0; // straight platforms and portals
        const span = b.stopMeters - a.stopMeters - 260;
        if (span <= 0) return 0;
        const localT = (distFromA - 130) / span;
        const bell = Math.sin(localT * Math.PI);
        return b.curveHint * 0.0022 * bell;
      }
    }
    return 0;
  };

  // 1. Build forward samples from s = 0 to totalLength
  const forwardSamples: TrackPointSample[] = [];
  let x = 0;
  let z = 0;
  let yaw = 0;
  const fCount = Math.ceil(totalLength / step) + 1;
  for (let i = 0; i < fCount; i++) {
    const s = i * step;
    const elevatedFactor = getElevatedFactorAtS(s);
    const y = elevatedFactor * 14.0;
    forwardSamples.push({ s, x, y, z, yaw, elevatedFactor });
    const curvature = getCurvatureAtS(s);
    yaw += curvature * step;
    x += Math.sin(yaw) * step;
    z -= Math.cos(yaw) * step;
  }

  // 2. Build backward samples from s = 0 to minS (-280m) in straight alignment
  const backwardSamples: TrackPointSample[] = [];
  const bCount = Math.ceil(DEPOT_LEAD_METERS / step);
  for (let i = 1; i <= bCount; i++) {
    const s = -i * step;
    const elevatedFactor = getElevatedFactorAtS(s);
    const y = elevatedFactor * 14.0;
    // Straight track extending along +Z (since train moves forward along -Z)
    backwardSamples.push({ s, x: 0, y, z: i * step, yaw: 0, elevatedFactor });
  }

  backwardSamples.reverse();
  const allSamples = [...backwardSamples, ...forwardSamples];

  return { samples: allSamples, sampleStepMeters: step, totalLength, minS };
}

export function sampleTrackAt(profile: TrackGeometryProfile, s: number): TrackPointSample {
  const minS = profile.minS ?? -DEPOT_LEAD_METERS;
  const clamped = Math.max(minS, Math.min(profile.totalLength, s));
  const fIdx = (clamped - minS) / profile.sampleStepMeters;
  const i0 = Math.min(profile.samples.length - 1, Math.max(0, Math.floor(fIdx)));
  const i1 = Math.min(profile.samples.length - 1, i0 + 1);
  const alpha = fIdx - i0;
  const a = profile.samples[i0];
  const b = profile.samples[i1];
  return {
    s: clamped,
    x: a.x + (b.x - a.x) * alpha,
    y: a.y + (b.y - a.y) * alpha,
    z: a.z + (b.z - a.z) * alpha,
    yaw: a.yaw + (b.yaw - a.yaw) * alpha,
    elevatedFactor: a.elevatedFactor + (b.elevatedFactor - a.elevatedFactor) * alpha,
  };
}

export type DoorStatus = 'CLOSED' | 'OPENING' | 'OPEN' | 'CLOSING';
export type DoorSide = 'left' | 'right';

export interface SimEvent {
  type:
    | 'DEPARTURE_10M'
    | 'TRANSFER_150M'
    | 'APPROACH_150M'
    | 'ASK_SKIP_500M'
    | 'FORCED_EB_10M'
    | 'STATION_ARRIVED'
    | 'DOOR_OPENED'
    | 'DOOR_CLOSING_START'
    | 'DOOR_CLOSED_ATO_DEPART'
    | 'L5_FAILED'
    | 'L5_PASSED'
    | 'STATION_SKIPPED_PASSED'
    | 'ROUTE_COMPLETED';
  stationIndex: number;
  station: RouteStationInstance;
  reason?: string;
}

export interface L5PracticalState {
  active: boolean;
  failed: boolean;
  failReason: string;
  passed: boolean;
  /** Must open doors within 20s after coming to a stop at a station */
  awaitingDoorOpen: boolean;
  doorOpenDeadlineSec: number;
  /** After closing beep triggers / doors open for a bit, must close doors before deadline */
  awaitingDoorClose: boolean;
  doorCloseTimerSec: number;
  doorCloseWarningActive: boolean;
  stopsCompleted: number;
  totalRequiredStops: number;
}

export type SkipMode = 'ALL_STOP' | 'SKIP_ALL' | 'ASK_EACH';

export interface TrainSimState {
  positionMeters: number;
  speedKmh: number;
  accelerationKmhPerSec: number;
  notch: Notch;
  atoEnabled: boolean;
  cruiseEnabled: boolean;
  cruiseTargetKmh: number;
  doorStatus: DoorStatus;
  doorProgress: number; // 0 = closed, 1 = open
  psdProgress: number; // 0 = closed, 1 = open
  openedDoorSide: DoorSide | null;
  awaitingManualDoorCycle: boolean;
  doorCycleOpenedCorrectSide: boolean;
  headlightsOn: boolean;
  wipersOn: boolean;

  currentStationIndex: number;
  nextStationIndex: number;
  distToNextStation: number;

  /** 3-Stage Skip Mode: ALL_STOP (各站皆停) -> SKIP_ALL (各站皆跳過) -> ASK_EACH (選擇是否跳站) */
  skipMode: SkipMode;

  /** Stations user decided to skip at 500m */
  skippedStations: Record<number, boolean>;
  /** Stations already prompted at 500m */
  prompted500m: Record<number, boolean>;
  /** Anti-repeat tracking for 10m departure broadcast */
  departed10mAnnounced: Record<number, boolean>;
  /** Anti-repeat tracking for 150m transfer broadcast */
  transfer150mAnnounced: Record<number, boolean>;
  /** Anti-repeat tracking for 10m forced EB */
  forcedEb10mTriggered: Record<number, boolean>;
  /** Stations already arrived & settled */
  arrivedStations: Record<number, boolean>;
  /** If true, waiting for user response on 500m modal (ATO pauses decision / user chooses) */
  pendingSkipPromptStationIdx: number | null;

  /** Station currently docked at (if stopped near station stop mark) */
  dockedStationIndex: number | null;
  routeCompleted: boolean;
  l5: L5PracticalState;

  /** Fuel / Electric Energy System (0 to 100%) */
  fuelLevel: number;
  /** Durability / Maintenance System (0 to 100%) - <50% causes severe brake & acceleration degradation */
  durability: number;
  /** True when player chose to step out of cab and inspect the platform */
  isInspectingPlatform: boolean;
  /** 0 = in cab, 1 = standing at driver monitor & wall lights, 2 = past security gate on passenger platform */
  platformWalkProgress: number;
  /** True when security gate is unlocked via train model passcode */
  staffGateUnlocked: boolean;
}

export function createInitialSimState(
  route: ActiveRoute,
  isL5Strict = false,
  fromDepot = false
): TrainSimState {
  const hasNext = route.stations.length > 1;

  if (fromDepot) {
    return {
      positionMeters: -260, // Starts inside the Depot maintenance garage!
      speedKmh: 0,
      accelerationKmhPerSec: 0,
      notch: 'N',
      atoEnabled: false,
      cruiseEnabled: false,
      cruiseTargetKmh: 0,
      doorStatus: 'CLOSED',
      doorProgress: 0,
      psdProgress: 0,
      openedDoorSide: null,
      awaitingManualDoorCycle: false,
      doorCycleOpenedCorrectSide: false,
      headlightsOn: true,
      wipersOn: false,
      currentStationIndex: -1,
      nextStationIndex: 0,
      distToNextStation: 260,
      skipMode: 'ALL_STOP',
      skippedStations: {},
      prompted500m: {},
      departed10mAnnounced: {},
      transfer150mAnnounced: {},
      forcedEb10mTriggered: {},
      arrivedStations: {},
      pendingSkipPromptStationIdx: null,
      dockedStationIndex: null,
      routeCompleted: false,
      l5: {
        active: isL5Strict,
        failed: false,
        failReason: '',
        passed: false,
        awaitingDoorOpen: false,
        doorOpenDeadlineSec: 20,
        awaitingDoorClose: false,
        doorCloseTimerSec: 0,
        doorCloseWarningActive: false,
        stopsCompleted: 0,
        totalRequiredStops: Math.max(1, route.stations.length - 1),
      },
      fuelLevel: 100,
      durability: 100,
      isInspectingPlatform: false,
      platformWalkProgress: 0,
      staffGateUnlocked: false,
    };
  }

  return {
    positionMeters: 0,
    speedKmh: 0,
    accelerationKmhPerSec: 0,
    notch: 'N',
    atoEnabled: false,
    cruiseEnabled: false,
    cruiseTargetKmh: 0,
    doorStatus: 'CLOSED',
    doorProgress: 0,
    psdProgress: 0,
    openedDoorSide: null,
    awaitingManualDoorCycle: false,
    doorCycleOpenedCorrectSide: false,
    headlightsOn: true,
    wipersOn: false,
    currentStationIndex: 0,
    nextStationIndex: hasNext ? 1 : 0,
    distToNextStation: hasNext ? route.stations[1].stopMeters : 0,
    skipMode: 'ALL_STOP',
    skippedStations: {},
    prompted500m: {},
    departed10mAnnounced: {},
    transfer150mAnnounced: {},
    forcedEb10mTriggered: {},
    arrivedStations: { 0: true },
    pendingSkipPromptStationIdx: null,
    dockedStationIndex: 0,
    routeCompleted: false,
    l5: {
      active: isL5Strict,
      failed: false,
      failReason: '',
      passed: false,
      awaitingDoorOpen: false,
      doorOpenDeadlineSec: 20,
      awaitingDoorClose: false,
      doorCloseTimerSec: 0,
      doorCloseWarningActive: false,
      stopsCompleted: 0,
      totalRequiredStops: Math.max(1, route.stations.length - 1),
    },
    fuelLevel: 100,
    durability: 100,
    isInspectingPlatform: false,
    platformWalkProgress: 0,
    staffGateUnlocked: false,
  };
}

export function refuelTrain(state: TrainSimState): TrainSimState {
  return { ...state, fuelLevel: 100 };
}

export function repairTrain(state: TrainSimState): TrainSimState {
  return { ...state, durability: 100 };
}

function getManualAccelKmhPerSec(notch: Notch, speedKmh: number, durability = 100): number {
  let base = 0;
  switch (notch) {
    case 'P4':
      base = speedKmh < 120 ? 7.8 : speedKmh < 280 ? 11.5 : 14.0;
      break;
    case 'P3':
      base = 5.4;
      break;
    case 'P2':
      base = 3.6;
      break;
    case 'P1':
      base = 2.0;
      break;
    case 'N':
      base = speedKmh > 0.2 ? -0.32 - speedKmh * 0.0025 : 0;
      break;
    case 'B1':
      base = -2.2;
      break;
    case 'B2':
      base = -4.2;
      break;
    case 'B3':
      base = -6.6;
      break;
    case 'B4':
      base = -9.5;
      break;
    case 'B5':
      base = -13.0;
      break;
    case 'B6':
      base = -17.5;
      break;
    case 'B7':
      base = -23.0;
      break;
    case 'EB':
      base = -EB_DECEL_KMH_PER_SEC; // -300 km/h/s!
      break;
  }

  // Durability degradation: when durability drops below 50%, brakes and acceleration become noticeably sluggish!
  if (durability < 50) {
    const ratio = Math.max(0, durability / 50);
    if (base < 0 && notch !== 'N') {
      // Brake stopping rate drops up to 40% (煞車嚴重遲緩)
      base *= 0.60 + 0.40 * ratio;
    } else if (base > 0) {
      // Traction drops up to 30%
      base *= 0.70 + 0.30 * ratio;
    }
  }

  return base;
}

export function stepTrainSimulation(
  state: TrainSimState,
  route: ActiveRoute,
  dt: number
): { next: TrainSimState; events: SimEvent[] } {
  const events: SimEvent[] = [];
  const next: TrainSimState = {
    ...state,
    skippedStations: { ...state.skippedStations },
    prompted500m: { ...state.prompted500m },
    departed10mAnnounced: { ...state.departed10mAnnounced },
    transfer150mAnnounced: { ...state.transfer150mAnnounced },
    forcedEb10mTriggered: { ...state.forcedEb10mTriggered },
    arrivedStations: { ...state.arrivedStations },
    l5: { ...state.l5 },
  };

  if (next.routeCompleted || (next.l5.active && next.l5.failed)) {
    // Still animate doors if closing
    return { next, events };
  }

  // Clamp dt for stability
  const safeDt = Math.min(0.05, Math.max(0.001, dt));

  // 1. Animate Doors & Platform Screen Doors (PSD)
  const doorSpeed = 0.65; // ~1.5s full open/close
  const dockedSt =
    next.dockedStationIndex !== null ? route.stations[next.dockedStationIndex] : null;
  const matchesDockedPsdSide =
    dockedSt !== null && next.openedDoorSide === dockedSt.doorSide;

  if (next.doorStatus === 'OPENING') {
    next.doorProgress = Math.min(1, next.doorProgress + doorSpeed * safeDt);
    next.psdProgress = matchesDockedPsdSide ? next.doorProgress : 0;

    if (next.doorProgress >= 0.35 && matchesDockedPsdSide) {
      next.doorCycleOpenedCorrectSide = true;
    }

    if (next.doorProgress >= 1) {
      next.doorStatus = 'OPEN';
      if (next.l5.active && next.l5.awaitingDoorOpen && matchesDockedPsdSide) {
        next.l5.awaitingDoorOpen = false;
        next.l5.awaitingDoorClose = true;
        next.l5.doorCloseTimerSec = 0;
        next.l5.doorCloseWarningActive = false;
      }
    }
  } else if (next.doorStatus === 'CLOSING') {
    next.doorProgress = Math.max(0, next.doorProgress - doorSpeed * safeDt);
    next.psdProgress = matchesDockedPsdSide ? next.doorProgress : 0;
    if (next.doorProgress <= 0) {
      next.doorStatus = 'CLOSED';
      next.openedDoorSide = null;
      next.l5.awaitingDoorClose = false;
      next.l5.doorCloseWarningActive = false;

      if (next.dockedStationIndex !== null && dockedSt && next.doorCycleOpenedCorrectSide) {
        const dockedIdx = next.dockedStationIndex;
        next.awaitingManualDoorCycle = false;
        next.doorCycleOpenedCorrectSide = false;

        if (next.l5.active) {
          if (dockedIdx === route.stations.length - 1) {
            next.l5.passed = true;
            next.routeCompleted = true;
            events.push({
              type: 'L5_PASSED',
              stationIndex: dockedIdx,
              station: dockedSt,
            });
            return { next, events };
          }
        } else if (dockedIdx === route.stations.length - 1) {
          next.routeCompleted = true;
          events.push({
            type: 'ROUTE_COMPLETED',
            stationIndex: dockedIdx,
            station: dockedSt,
          });
          return { next, events };
        }

        // Advance nextStationIndex ONLY after manual correct-side door open & close!
        if (dockedIdx < route.stations.length - 1) {
          next.currentStationIndex = dockedIdx;
          next.nextStationIndex = dockedIdx + 1;
          next.distToNextStation = Math.max(
            0,
            route.stations[next.nextStationIndex].stopMeters - next.positionMeters
          );
        }

        // ATO automatic departure after manual open & close!
        if (next.atoEnabled && !next.l5.active) {
          next.notch = 'P3';
          next.dockedStationIndex = null;
          events.push({
            type: 'DOOR_CLOSED_ATO_DEPART',
            stationIndex: next.nextStationIndex,
            station: route.stations[next.nextStationIndex],
          });
        }
      }
    }
  }

  // L5 strict door timers
  if (next.l5.active && !next.l5.failed) {
    if (next.speedKmh > 1 && next.doorStatus !== 'CLOSED') {
      next.l5.failed = true;
      next.l5.failReason = '行進間車門未關閉或異常開啟，違反行車安全規章。';
      events.push({
        type: 'L5_FAILED',
        stationIndex: next.nextStationIndex,
        station: route.stations[next.nextStationIndex],
        reason: next.l5.failReason,
      });
      return { next, events };
    }

    if (next.speedKmh > 85) {
      next.l5.failed = true;
      next.l5.failReason = '車速超過 L5 實戰考核速限（85 km/h），判定超速違規。';
      events.push({
        type: 'L5_FAILED',
        stationIndex: next.nextStationIndex,
        station: route.stations[next.nextStationIndex],
        reason: next.l5.failReason,
      });
      return { next, events };
    }

    if (next.l5.awaitingDoorOpen) {
      next.l5.doorOpenDeadlineSec -= safeDt;
      if (next.l5.doorOpenDeadlineSec <= 0) {
        next.l5.failed = true;
        next.l5.failReason = '進站停妥後超過 20 秒未開啟車門，考核逾時失敗。';
        events.push({
          type: 'L5_FAILED',
          stationIndex: next.nextStationIndex,
          station: route.stations[next.nextStationIndex],
          reason: next.l5.failReason,
        });
        return { next, events };
      }
    }

    if (next.l5.awaitingDoorClose) {
      next.l5.doorCloseTimerSec += safeDt;
      // After 3.5s passenger boarding, trigger closing chime & 6s close deadline
      if (!next.l5.doorCloseWarningActive && next.l5.doorCloseTimerSec >= 3.5) {
        next.l5.doorCloseWarningActive = true;
        events.push({
          type: 'DOOR_CLOSING_START',
          stationIndex: next.dockedStationIndex ?? next.nextStationIndex,
          station: route.stations[next.dockedStationIndex ?? next.nextStationIndex],
        });
      }
      if (next.l5.doorCloseWarningActive && next.l5.doorCloseTimerSec >= 11.5) {
        next.l5.failed = true;
        next.l5.failReason = '聽到關門警示音後未及時關閉車門，考核失敗。';
        events.push({
          type: 'L5_FAILED',
          stationIndex: next.nextStationIndex,
          station: route.stations[next.nextStationIndex],
          reason: next.l5.failReason,
        });
        return { next, events };
      }
    }
  }

  // 2. Interlock check: doors not closed -> cannot accelerate
  const doorsClosed = next.doorStatus === 'CLOSED' && next.doorProgress <= 0.001;

  // 3. Determine target station & distance
  const targetStation = route.stations[next.nextStationIndex];
  const distToTarget = targetStation ? targetStation.stopMeters - next.positionMeters : 0;
  next.distToNextStation = Math.max(0, distToTarget);

  // 4. Departure 10m broadcast check (from currentStationIndex)
  const prevStation = route.stations[next.currentStationIndex];
  if (
    prevStation &&
    next.currentStationIndex < route.stations.length - 1 &&
    next.positionMeters - prevStation.stopMeters >= 10 &&
    !next.departed10mAnnounced[next.currentStationIndex]
  ) {
    next.departed10mAnnounced[next.currentStationIndex] = true;
    events.push({
      type: 'DEPARTURE_10M',
      stationIndex: next.nextStationIndex,
      station: route.stations[next.nextStationIndex],
    });
  }

  // 5. 500m Skip-station check depending on skipMode
  if (
    targetStation &&
    next.nextStationIndex < route.stations.length - 1 &&
    distToTarget <= 500 &&
    distToTarget > 120 &&
    !next.prompted500m[next.nextStationIndex] &&
    !next.arrivedStations[next.nextStationIndex] &&
    !next.l5.active // L5 strictly forbids skipping
  ) {
    next.prompted500m[next.nextStationIndex] = true;
    if (next.skipMode === 'SKIP_ALL') {
      next.skippedStations[next.nextStationIndex] = true;
    } else if (next.skipMode === 'ASK_EACH') {
      next.pendingSkipPromptStationIdx = next.nextStationIndex;
      events.push({
        type: 'ASK_SKIP_500M',
        stationIndex: next.nextStationIndex,
        station: targetStation,
      });
    }
    // If ALL_STOP, do nothing; train proceeds to stop at station normally
  }

  // 6. 150m Station approach broadcast check (for all stopping stations)
  if (
    targetStation &&
    !next.skippedStations[next.nextStationIndex] &&
    !next.arrivedStations[next.nextStationIndex] &&
    distToTarget <= 150 &&
    distToTarget > 2 &&
    !next.transfer150mAnnounced[next.nextStationIndex]
  ) {
    next.transfer150mAnnounced[next.nextStationIndex] = true;
    events.push({
      type: 'APPROACH_150M',
      stationIndex: next.nextStationIndex,
      station: targetStation,
    });
  }

  // 7. 10m Forced Emergency Brake protection
  // If NOT skipping, distance < 10m, and speed still > 100 km/h => force EB (-300 km/h/s)!
  if (
    targetStation &&
    !next.skippedStations[next.nextStationIndex] &&
    distToTarget < 10 &&
    distToTarget > -15 &&
    next.speedKmh > 100 &&
    !next.forcedEb10mTriggered[next.nextStationIndex]
  ) {
    next.forcedEb10mTriggered[next.nextStationIndex] = true;
    next.notch = 'EB';
    next.atoEnabled = false;
    next.cruiseEnabled = false;
    events.push({
      type: 'FORCED_EB_10M',
      stationIndex: next.nextStationIndex,
      station: targetStation,
    });
  }

  // 8. Compute Acceleration (ATO vs Cruise vs Manual)
  let accelKmhPerSec = 0;

  if (!doorsClosed) {
    // Locked at standstill while doors are open
    if (next.notch.startsWith('P')) {
      next.notch = 'N';
    }
    accelKmhPerSec = next.speedKmh > 0 ? -30 : 0;
  } else if (next.notch === 'EB') {
    accelKmhPerSec = -EB_DECEL_KMH_PER_SEC;
    next.atoEnabled = false;
    next.cruiseEnabled = false;
  } else if (next.atoEnabled && !next.l5.active) {
    // ATO Standby while docked at station awaiting manual door open & close
    if (next.awaitingManualDoorCycle || next.arrivedStations[next.nextStationIndex]) {
      next.notch = 'N';
      next.speedKmh = 0;
      accelKmhPerSec = 0;
    } else {
      // ATO Automatic Driving
      const isSkipping = Boolean(next.skippedStations[next.nextStationIndex]);
      if (isSkipping) {
        // Maintain 80 km/h cruise through skipped station
        const targetSpeed = 80;
        if (next.speedKmh < targetSpeed - 1.5) {
          next.notch = 'P3';
          accelKmhPerSec = 5.0;
        } else if (next.speedKmh > targetSpeed + 1.5) {
          next.notch = 'B2';
          accelKmhPerSec = -4.0;
        } else {
          next.notch = 'N';
          accelKmhPerSec = (targetSpeed - next.speedKmh) * 1.2;
        }
      } else {
        // Compute braking curve into station stopMeters
        // Comfortable ATO deceleration = 0.95 m/s^2 = 3.42 km/h/s, or tighter if already high speed
        const d = Math.max(0.1, distToTarget);
        const comfortDecelMps2 = next.speedKmh > 110 ? 2.8 : 1.05;
        const maxAllowableMps = Math.sqrt(2 * comfortDecelMps2 * d);
        const maxAllowableKmh = Math.min(80, maxAllowableMps * 3.6);

        if (d <= 0.45 && next.speedKmh <= 3.5) {
          // Snap cleanly onto target berth and prepare standby
          next.speedKmh = 0;
          next.positionMeters = targetStation.stopMeters;
          next.notch = 'N';
          accelKmhPerSec = 0;
        } else if (next.speedKmh > maxAllowableKmh + 0.5) {
          const speedDiff = next.speedKmh - maxAllowableKmh;
          const requiredDecelMps2 = Math.min(3.5, Math.max(0.6, (next.speedKmh / 3.6) ** 2 / (2 * d)));
          accelKmhPerSec = -requiredDecelMps2 * 3.6 - speedDiff * 0.5;
          next.notch = accelKmhPerSec < -12 ? 'B6' : accelKmhPerSec < -7 ? 'B4' : 'B2';
        } else if (d > 120 && next.speedKmh < maxAllowableKmh - 2) {
          next.notch = next.speedKmh < 35 ? 'P4' : 'P3';
          accelKmhPerSec = next.speedKmh < 35 ? 5.6 : 4.2;
        } else {
          next.notch = 'N';
          accelKmhPerSec = Math.max(-2.5, Math.min(2.0, (maxAllowableKmh - next.speedKmh) * 0.8));
        }
      }
    }
  } else if (next.cruiseEnabled) {
    const err = next.cruiseTargetKmh - next.speedKmh;
    if (Math.abs(err) < 0.3) {
      accelKmhPerSec = 0;
      next.notch = 'N';
    } else if (err > 0) {
      accelKmhPerSec = Math.min(5.0, err * 1.4);
      next.notch = err > 8 ? 'P3' : 'P1';
    } else {
      accelKmhPerSec = Math.max(-8.0, err * 1.5);
      next.notch = err < -8 ? 'B3' : 'B1';
    }
  } else {
    // Safety Loop & Traction Interlock: If doors are open or unclosed, cut traction power!
    if (next.doorStatus !== 'CLOSED' && next.notch.startsWith('P')) {
      next.notch = 'N';
      accelKmhPerSec = 0;
    } else if (next.fuelLevel <= 0 && next.notch.startsWith('P')) {
      next.notch = 'N';
      accelKmhPerSec = 0;
    } else {
      accelKmhPerSec = getManualAccelKmhPerSec(next.notch, next.speedKmh, next.durability);
    }
  }

  // Fuel / Energy consumption and regenerative recovery
  if (next.notch.startsWith('P') && next.fuelLevel > 0) {
    const pVal = parseInt(next.notch.charAt(1), 10) || 1;
    const burn = (0.04 + pVal * 0.035) * safeDt;
    next.fuelLevel = Math.max(0, next.fuelLevel - burn);
  } else if (next.notch.startsWith('B') && next.speedKmh > 5) {
    next.fuelLevel = Math.min(100, next.fuelLevel + 0.02 * safeDt);
  }

  // Durability degradation over run distance & severe wear on emergency brake
  const spdMps = next.speedKmh / 3.6;
  const wear = (spdMps * 0.0003 + (next.notch === 'EB' ? 0.08 : 0)) * safeDt;
  next.durability = Math.max(5, next.durability - wear);

  // 9. Integrate speed & position
  next.accelerationKmhPerSec = accelKmhPerSec;
  const newSpeed = Math.max(0, Math.min(MAX_TRAIN_SPEED_KMH, next.speedKmh + accelKmhPerSec * safeDt));
  const avgSpeedMps = ((next.speedKmh + newSpeed) * 0.5) / 3.6;
  next.speedKmh = newSpeed;
  next.positionMeters += avgSpeedMps * safeDt;

  if (next.speedKmh > 1.2) {
    next.dockedStationIndex = null;
  }

  // 10. Check passing a skipped station or arriving at a station
  if (targetStation) {
    const updatedDist = targetStation.stopMeters - next.positionMeters;
    next.distToNextStation = Math.max(0, updatedDist);

    const isSkipped = Boolean(next.skippedStations[next.nextStationIndex]);

    if (isSkipped && next.positionMeters >= targetStation.stopMeters + 25) {
      events.push({
        type: 'STATION_SKIPPED_PASSED',
        stationIndex: next.nextStationIndex,
        station: targetStation,
      });
      // Passed skipped station; advance to next station
      if (next.nextStationIndex < route.stations.length - 1) {
        next.currentStationIndex = next.nextStationIndex;
        next.nextStationIndex += 1;
        next.distToNextStation = Math.max(
          0,
          route.stations[next.nextStationIndex].stopMeters - next.positionMeters
        );
      } else {
        next.routeCompleted = true;
        events.push({
          type: 'ROUTE_COMPLETED',
          stationIndex: next.nextStationIndex,
          station: targetStation,
        });
      }
    } else if (!isSkipped) {
      // Check if train stopped at platform zone (within +/- 35m of stopMeters)
      const offsetFromStop = next.positionMeters - targetStation.stopMeters;
      if (
        next.speedKmh <= 0.15 &&
        Math.abs(offsetFromStop) <= 35 &&
        !next.arrivedStations[next.nextStationIndex]
      ) {
        next.speedKmh = 0;
        next.arrivedStations[next.nextStationIndex] = true;
        next.dockedStationIndex = next.nextStationIndex;
        next.currentStationIndex = next.nextStationIndex;
        next.awaitingManualDoorCycle = true;
        next.doorCycleOpenedCorrectSide = false;
        next.notch = 'N';
        next.cruiseEnabled = false;

        if (next.l5.active) {
          next.l5.awaitingDoorOpen = true;
          next.l5.doorOpenDeadlineSec = 20.0;
          next.l5.stopsCompleted += 1;
        }

        events.push({
          type: 'STATION_ARRIVED',
          stationIndex: next.nextStationIndex,
          station: targetStation,
        });
      } else if (
        offsetFromStop > 45 &&
        next.arrivedStations[next.nextStationIndex] &&
        next.nextStationIndex < route.stations.length - 1
      ) {
        // Manual driver departed station without completing a door cycle
        next.awaitingManualDoorCycle = false;
        next.doorCycleOpenedCorrectSide = false;
        next.dockedStationIndex = null;
        next.currentStationIndex = next.nextStationIndex;
        next.nextStationIndex += 1;
        next.distToNextStation = Math.max(
          0,
          route.stations[next.nextStationIndex].stopMeters - next.positionMeters
        );
      } else if (offsetFromStop > 45 && !next.arrivedStations[next.nextStationIndex]) {
        // Overran station!
        if (next.l5.active) {
          next.l5.failed = true;
          next.l5.failReason = `未在「${targetStation.nameZh}」依規定停靠（嚴禁過站），L5 考核失敗。`;
          events.push({
            type: 'L5_FAILED',
            stationIndex: next.nextStationIndex,
            station: targetStation,
            reason: next.l5.failReason,
          });
        } else if (next.nextStationIndex < route.stations.length - 1) {
          next.currentStationIndex = next.nextStationIndex;
          next.nextStationIndex += 1;
        }
      }
    }
  }

  return { next, events };
}
