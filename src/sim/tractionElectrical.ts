import { Notch } from './trainPhysics';

export interface ElectricalReadout {
  /** 牽引電流 (Amperes, 正值代表牽引耗電，負值代表回生發電制動) */
  amps: number;
  /** 第三軌/集電靴直流電壓 (Volts, 額定 750V DC) */
  volts: number;
  /** 當前電功率 (kW) */
  powerKw: number;
  /** 運行狀態 */
  mode: 'TRACTION' | 'REGEN' | 'IDLE';
  /** 電流百分比 (用於指針儀表 -100% ~ +100%) */
  ampsPercent: number;
  /** 電壓百分比 (用於電壓儀表 600V~900V 範圍) */
  voltsPercent: number;
}

/**
 * 根據列車檔位 (Notch)、車速 (km/h) 與運行阻力動態計算牽引電流與第三軌電壓
 */
export function calculateElectricalState(
  notch: Notch,
  speedKmh: number
): ElectricalReadout {
  // 1. 空調、照明、儀表、牽引輔助變流器 (SIV) 基礎待機輔助電流 (~38A)
  const auxCurrent = 38.0;

  // 2. 空氣阻力與機械阻力對高速牽引電流的放大因子 (Davis Formula 阻力等效電流)
  // 隨速度平方增加，500 km/h 極限狂飆時阻力最大
  const dragRatio = 1 + (speedKmh / 500) ** 1.8 * 0.45;

  let tractionAmps = 0;
  let mode: 'TRACTION' | 'REGEN' | 'IDLE' = 'IDLE';

  if (notch.startsWith('P')) {
    mode = 'TRACTION';
    switch (notch) {
      case 'P1':
        tractionAmps = 180 * dragRatio;
        break;
      case 'P2':
        tractionAmps = 380 * dragRatio;
        break;
      case 'P3':
        tractionAmps = 720 * dragRatio;
        break;
      case 'P4':
      default:
        tractionAmps = 1120 * dragRatio;
        break;
    }
  } else if (notch.startsWith('B') || notch === 'EB') {
    mode = 'REGEN';
    // 回生制動在高速下發電效益最高，在極低速 (< 3 km/h) 下逐漸衰減由氣軔取代
    const regenEfficiency = Math.min(1, Math.max(0.15, speedKmh / 15));
    switch (notch) {
      case 'B1':
        tractionAmps = -140 * regenEfficiency;
        break;
      case 'B2':
        tractionAmps = -260 * regenEfficiency;
        break;
      case 'B3':
        tractionAmps = -410 * regenEfficiency;
        break;
      case 'B4':
        tractionAmps = -580 * regenEfficiency;
        break;
      case 'B5':
        tractionAmps = -740 * regenEfficiency;
        break;
      case 'B6':
        tractionAmps = -890 * regenEfficiency;
        break;
      case 'B7':
        tractionAmps = -1020 * regenEfficiency;
        break;
      case 'EB':
      default:
        tractionAmps = -1250 * regenEfficiency;
        break;
    }
  } else {
    mode = 'IDLE';
    tractionAmps = 0;
  }

  // 3. 微量電網雜訊抖動 (±4A) 營造真實儀表感
  const noise = (Math.sin(Date.now() * 0.006) + Math.cos(Date.now() * 0.017)) * 2.2;
  const netAmps = Math.round((tractionAmps + (mode === 'IDLE' ? auxCurrent : auxCurrent * 0.6) + noise) * 10) / 10;

  // 4. 計算第三軌電壓壓降 (Voltage Sag) 與回生突波 (Voltage Surge)
  // 額定電壓 750V DC，供電阻抗約 0.042 歐姆
  const internalResistance = 0.042;
  const nominalVolts = 750.0;
  // 電流大於 0 時壓降，電流小於 0 時電壓升高回充
  const deltaV = -tractionAmps * internalResistance;
  const voltNoise = (Math.sin(Date.now() * 0.008) * 1.5);
  const netVolts = Math.max(640, Math.min(840, Math.round((nominalVolts + deltaV + voltNoise) * 10) / 10));

  // 5. 當前功率 (kW) = V * I / 1000
  const powerKw = Math.round((netVolts * netAmps) / 1000);

  // 6. 百分比計算
  const maxAmpScale = 1400; // ±1400A
  const ampsPercent = Math.max(-100, Math.min(100, (netAmps / maxAmpScale) * 100));

  // 電壓標尺 650V (0%) ~ 850V (100%)，中心為 750V (50%)
  const voltsPercent = Math.max(0, Math.min(100, ((netVolts - 650) / 200) * 100));

  return {
    amps: netAmps,
    volts: netVolts,
    powerKw,
    mode,
    ampsPercent,
    voltsPercent,
  };
}
