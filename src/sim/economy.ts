/**
 * 捷運幣 (Metro Coin) 經濟系統、10 輛車廠列車車隊與客製化外觀專屬塗裝系統
 */

export interface TrainCustomColors {
  bodyColor: string;
  doorColor: string;
}

export interface TrainModelDef {
  id: string;
  nameZh: string;
  nameEn: string;
  code: string;
  description: string;
  price: number; // 250 捷運幣
  defaultBodyColor: string;
  defaultDoorColor: string;
  accentColor: string;
  maxSpeedKmh: number;
  tractionRating: string; // e.g. "VVVF-IGBT 向量變頻"
  features: string[];
}

export interface ColorOptionDef {
  id: string;
  nameZh: string;
  hex: string;
  price: number; // 50 捷運幣
}

export const COLOR_PALETTE: ColorOptionDef[] = [
  { id: 'classic_silver', nameZh: '經典不銹鋼銀', hex: '#CBD5E1', price: 50 },
  { id: 'pure_white', nameZh: '曜雪極光白', hex: '#F8FAFC', price: 50 },
  { id: 'obsidian_black', nameZh: '曜石霧面黑', hex: '#1E293B', price: 50 },
  { id: 'taipei_blue', nameZh: '板南捷運藍', hex: '#0070BD', price: 50 },
  { id: 'xinyi_red', nameZh: '淡水信義紅', hex: '#E3002C', price: 50 },
  { id: 'songshan_green', nameZh: '松山翡翠綠', hex: '#008659', price: 50 },
  { id: 'zhonghe_orange', nameZh: '中和新蘆橘', hex: '#F8B61C', price: 50 },
  { id: 'airport_purple', nameZh: '桃園機捷紫', hex: '#8246AF', price: 50 },
  { id: 'champagne_gold', nameZh: '香檳尊榮金', hex: '#EAB308', price: 50 },
  { id: 'cyber_cyan', nameZh: '未來賽博青', hex: '#06B6D4', price: 50 },
  { id: 'sanying_lightblue', nameZh: '三鶯水漾藍', hex: '#7BAFD4', price: 50 },
  { id: 'wenhu_brown', nameZh: '文湖琥珀棕', hex: '#C48C31', price: 50 },
];

export const TRAIN_FLEET: TrainModelDef[] = [
  {
    id: 'train_c301',
    nameZh: 'C301 經典首代先鋒號',
    nameEn: 'C301 Classic Pioneer',
    code: '301',
    description: '台北捷運高運量首款經典川崎重工銘機，厚實堅固不銹鋼車體，乘載世代記憶。',
    price: 0, // 初始免費擁有
    defaultBodyColor: '#CBD5E1',
    defaultDoorColor: '#0070BD',
    accentColor: '#0070BD',
    maxSpeedKmh: 500,
    tractionRating: 'UR-150 直流牽引',
    features: ['首發元老認證', '經典耐用骨架', '均衡平穩煞車'],
  },
  {
    id: 'train_c371',
    nameZh: 'C371 藍白疾風號',
    nameEn: 'C371 Blue Streak',
    code: '371',
    description: '日本車輛製造引進之現代主力電聯車，流暢側線造型與高效 VVVF 變頻音調。',
    price: 250,
    defaultBodyColor: '#E2E8F0',
    defaultDoorColor: '#0284C7',
    accentColor: '#0284C7',
    maxSpeedKmh: 500,
    tractionRating: 'VVVF-IGBT 變頻三相交流',
    features: ['現代流暢側線', '靜音雙層隔音', '優化再生煞車'],
  },
  {
    id: 'train_c381',
    nameZh: 'C381 幻影流線獵鷹號',
    nameEn: 'C381 Phantom Falcon',
    code: '381',
    description: '鷹眼立體頭燈與銳利流線車頭，風阻係數大幅降低，提供無與倫比的高速巡航體驗。',
    price: 250,
    defaultBodyColor: '#F1F5F9',
    defaultDoorColor: '#E3002C',
    accentColor: '#E3002C',
    maxSpeedKmh: 500,
    tractionRating: '高功率 IGBT-VVVF 向量矩陣',
    features: ['立體鷹眼車燈', '低風阻導流罩', '高靈敏牽引響應'],
  },
  {
    id: 'train_a1000',
    nameZh: '1000型 機捷紫色直達旗艦號',
    nameEn: 'A-1000 Airport Express Flagship',
    code: 'A1000',
    description: '桃園機場捷運旗艦直達車，尊貴典雅皇家紫塗裝，全車配備高規格無線通訊與舒適座艙。',
    price: 250,
    defaultBodyColor: '#F8FAFC',
    defaultDoorColor: '#8246AF',
    accentColor: '#8246AF',
    maxSpeedKmh: 500,
    tractionRating: '25kV AC 變流雙動力級',
    features: ['紫色皇家塗裝', '高坡度爬坡扭力', '超長航程巡航'],
  },
  {
    id: 'train_a2000',
    nameZh: '2000型 機捷科技深藍號',
    nameEn: 'A-2000 Airport Commuter',
    code: 'A2000',
    description: '桃園機場捷運普通車塗裝，科技深海海軍藍線條，專為全線密集停站設計之大容量高運載車型。',
    price: 250,
    defaultBodyColor: '#E2E8F0',
    defaultDoorColor: '#1E3A8A',
    accentColor: '#1E3A8A',
    maxSpeedKmh: 500,
    tractionRating: '高頻段 VVVF 電機矩陣',
    features: ['深海科技塗裝', '寬廣通道配置', '極佳低速扭力'],
  },
  {
    id: 'train_c321',
    nameZh: 'C321 北投極速星芒號',
    nameEn: 'C321 Beitou Nova',
    code: '321',
    description: '西門子電氣化高輸出動力組件，加速推背感強勁，紅銀相間的極速星芒塗裝極具辨識度。',
    price: 250,
    defaultBodyColor: '#94A3B8',
    defaultDoorColor: '#DC2626',
    accentColor: '#DC2626',
    maxSpeedKmh: 500,
    tractionRating: 'SIEMENS SIBAS 32 牽引',
    features: ['強勁瞬時推背感', '雙備援牽引逆變器', '高抓地防空轉'],
  },
  {
    id: 'train_c341',
    nameZh: 'C341 曜黑夜鷹特仕號',
    nameEn: 'C341 Night Hawk Edition',
    code: '341',
    description: '採用特殊霧面曜石黑啞光跑車質感塗裝，夜間穿梭於地下隧道猶如黑豹般隱密神秘。',
    price: 250,
    defaultBodyColor: '#18181B',
    defaultDoorColor: '#3F3F46',
    accentColor: '#71717A',
    maxSpeedKmh: 500,
    tractionRating: '碳化矽 SiC-MOSFET 模組',
    features: ['全車曜黑啞光塗裝', '次世代碳化矽效率', '夜間視覺吸睛'],
  },
  {
    id: 'train_c382_gold',
    nameZh: 'C382 晨曦極光金號',
    nameEn: 'C382 Aurora Gold',
    code: '382G',
    description: '香檳金陽極氧化反光塗層，車身在車站投射燈照耀下散發尊榮金屬微光。',
    price: 250,
    defaultBodyColor: '#FEF08A',
    defaultDoorColor: '#CA8A04',
    accentColor: '#EAB308',
    maxSpeedKmh: 500,
    tractionRating: '黃金比例平衡動力單元',
    features: ['香檳金陽極氧化外觀', '高效散熱風道', '柔和照明反光'],
  },
  {
    id: 'train_tr800',
    nameZh: 'TR-800 松山翡翠水岸號',
    nameEn: 'TR-800 Jade Waterfront',
    code: '800J',
    description: '向松山新店線碧潭水岸致敬之綠翠石條紋塗裝，線條自然清爽，行駛於橋梁段格外耀眼。',
    price: 250,
    defaultBodyColor: '#D1FAE5',
    defaultDoorColor: '#059669',
    accentColor: '#059669',
    maxSpeedKmh: 500,
    tractionRating: '綠能回生三相矩陣',
    features: ['清新翡翠塗裝', '高效率電能回收', '超靜音走行輪對'],
  },
  {
    id: 'train_ap999',
    nameZh: 'AP-999 未來超導零阻號',
    nameEn: 'AP-999 Superconducting Zero',
    code: '999X',
    description: '概念級未來超導磁懸浮輔助列車，鈦銀金屬與高透光全景車窗，突破傳統鐵路物理極限。',
    price: 250,
    defaultBodyColor: '#F0FDFA',
    defaultDoorColor: '#06B6D4',
    accentColor: '#06B6D4',
    maxSpeedKmh: 500,
    tractionRating: '高溫超導磁感應直驅',
    features: ['未來超導概念車身', '無電刷零摩擦直驅', '全景高透感車身'],
  },
  {
    id: 'train_lb_hitachi',
    nameZh: '日立 LB 三鶯水藍號',
    nameEn: 'Hitachi Sanying Light Metro',
    code: 'LB100',
    description: '日立軌道製造之全自動無人駕駛中運量電聯車，流線水藍色塗裝與大面積全景側窗，專為三鶯高架水岸廊道打造。',
    price: 0, // 新增復刻專屬免費擁有
    defaultBodyColor: '#F8FAFC',
    defaultDoorColor: '#7BAFD4',
    accentColor: '#7BAFD4',
    maxSpeedKmh: 500,
    tractionRating: 'HITACHI VVVF 三相異步交流牽引',
    features: ['新北三鶯專屬', '無人駕駛全景視野', '高架抗風阻流線造型'],
  },
  {
    id: 'train_bt_innovia',
    nameZh: '龐巴迪 BT 內湖先鋒號',
    nameEn: 'Bombardier INNOVIA APM 256',
    code: 'BT256',
    description: '台北捷運文湖線主力無人駕駛中運量電聯車，流線金棕塗裝與高靈活膠輪導軌系統，專為文湖高架穿梭與山嵐景緻設計。',
    price: 0, // 文湖線專屬免費擁有
    defaultBodyColor: '#F8FAFC',
    defaultDoorColor: '#C48C31',
    accentColor: '#C48C31',
    maxSpeedKmh: 500,
    tractionRating: 'BOMBARDIER VVVF 膠輪三相電機',
    features: ['台北文湖專屬', '膠輪輕軌導引', '全自動高架穿梭'],
  },
];

export interface PlayerFleetState {
  coins: number;
  selectedTrainId: string;
  ownedTrainIds: string[];
  // 每輛車專屬已購買的車身顏色 IDs: { trainId: ['classic_silver', 'obsidian_black'] }
  ownedBodyColors: Record<string, string[]>;
  // 每輛車專屬已購買的車門顏色 IDs: { trainId: ['taipei_blue', 'pure_white'] }
  ownedDoorColors: Record<string, string[]>;
  // 每輛車當前配置的顏色: { trainId: { bodyHex: string, doorHex: string } }
  activeColors: Record<string, { bodyHex: string; doorHex: string }>;
  // 已解鎖的跳站模式：'ALL_STOP' 為預設，'SKIP_ALL' 需 450 幣，'ASK_EACH' 需 600 幣
  unlockedSkipModes: {
    ALL_STOP: boolean;
    SKIP_ALL: boolean;
    ASK_EACH: boolean;
  };
}

const STORAGE_KEY_FLEET = 'metro_player_fleet_v2';

export const MAX_METRO_COINS = 80000;
export const INITIAL_METRO_COINS = 1500;

export function getInitialFleetState(): PlayerFleetState {
  const defaultTrain = TRAIN_FLEET[0];
  const hitachiTrain = TRAIN_FLEET.find((t) => t.id === 'train_lb_hitachi') || TRAIN_FLEET[0];
  const innoviaTrain = TRAIN_FLEET.find((t) => t.id === 'train_bt_innovia') || TRAIN_FLEET[0];
  return {
    coins: INITIAL_METRO_COINS, // 初始持有 1500 捷運幣
    selectedTrainId: defaultTrain.id,
    ownedTrainIds: [defaultTrain.id, 'train_lb_hitachi', 'train_bt_innovia'],
    ownedBodyColors: {
      [defaultTrain.id]: ['classic_silver'],
      [hitachiTrain.id]: ['pure_white'],
      [innoviaTrain.id]: ['pure_white'],
    },
    ownedDoorColors: {
      [defaultTrain.id]: ['taipei_blue'],
      [hitachiTrain.id]: ['sanying_lightblue'],
      [innoviaTrain.id]: ['wenhu_brown'],
    },
    activeColors: {
      [defaultTrain.id]: {
        bodyHex: defaultTrain.defaultBodyColor,
        doorHex: defaultTrain.defaultDoorColor,
      },
      [hitachiTrain.id]: {
        bodyHex: hitachiTrain.defaultBodyColor,
        doorHex: hitachiTrain.defaultDoorColor,
      },
      [innoviaTrain.id]: {
        bodyHex: innoviaTrain.defaultBodyColor,
        doorHex: innoviaTrain.defaultDoorColor,
      },
    },
    unlockedSkipModes: {
      ALL_STOP: true,
      SKIP_ALL: false,
      ASK_EACH: false,
    },
  };
}

export function loadFleetState(): PlayerFleetState {
  const initial = getInitialFleetState();
  if (typeof window === 'undefined') return initial;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_FLEET);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerFleetState>;
      const mergedOwnedTrains = Array.from(
        new Set([...initial.ownedTrainIds, ...(parsed.ownedTrainIds ?? [])])
      );
      return {
        ...initial,
        ...parsed,
        ownedTrainIds: mergedOwnedTrains,
        coins: Math.min(MAX_METRO_COINS, Math.max(0, parsed.coins ?? INITIAL_METRO_COINS)),
        unlockedSkipModes: {
          ...initial.unlockedSkipModes,
          ...(parsed.unlockedSkipModes ?? {}),
        },
        ownedBodyColors: {
          ...initial.ownedBodyColors,
          ...(parsed.ownedBodyColors ?? {}),
        },
        ownedDoorColors: {
          ...initial.ownedDoorColors,
          ...(parsed.ownedDoorColors ?? {}),
        },
        activeColors: {
          ...initial.activeColors,
          ...(parsed.activeColors ?? {}),
        },
      };
    }
  } catch {
    // Ignore storage parse issues
  }
  return initial;
}

export function saveFleetState(state: PlayerFleetState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY_FLEET, JSON.stringify(state));
  } catch {
    // Ignore quota issues
  }
}

/** 經過一站停靠工資為 30 塊，若選擇不停工資減半為 15 塊（金幣上限 80,000） */
export function awardStationCoins(current: PlayerFleetState, amount = 30): PlayerFleetState {
  const updated: PlayerFleetState = {
    ...current,
    coins: Math.min(MAX_METRO_COINS, current.coins + amount),
  };
  saveFleetState(updated);
  return updated;
}

/** 購買車廠新列車 (250 捷運幣) */
export function buyTrain(
  current: PlayerFleetState,
  trainId: string
): { success: boolean; next: PlayerFleetState; message: string } {
  const train = TRAIN_FLEET.find((t) => t.id === trainId);
  if (!train) return { success: false, next: current, message: '找不到此列車型號' };
  if (current.ownedTrainIds.includes(trainId)) {
    return { success: false, next: current, message: '您已擁有此列車！' };
  }
  if (current.coins < train.price) {
    return {
      success: false,
      next: current,
      message: `捷運幣不足！購買需要 ${train.price} 幣，目前僅有 ${current.coins} 幣。`,
    };
  }

  const next: PlayerFleetState = {
    ...current,
    coins: current.coins - train.price,
    ownedTrainIds: [...current.ownedTrainIds, trainId],
    selectedTrainId: trainId,
    activeColors: {
      ...current.activeColors,
      [trainId]: {
        bodyHex: train.defaultBodyColor,
        doorHex: train.defaultDoorColor,
      },
    },
  };
  saveFleetState(next);
  return {
    success: true,
    next,
    message: `成功購入【${train.nameZh}】！已加入您的調度車隊。`,
  };
}

/** 購買專屬車身/車門顏色 (50 捷運幣，該車專屬，不共用) */
export function buyAndApplyColor(
  current: PlayerFleetState,
  trainId: string,
  colorType: 'body' | 'door',
  colorDef: ColorOptionDef
): { success: boolean; next: PlayerFleetState; message: string } {
  const existingOwned =
    colorType === 'body'
      ? (current.ownedBodyColors[trainId] ?? [])
      : (current.ownedDoorColors[trainId] ?? []);

  const alreadyOwned = existingOwned.includes(colorDef.id);

  if (!alreadyOwned && current.coins < colorDef.price) {
    return {
      success: false,
      next: current,
      message: `捷運幣不足！購買此車輛專屬顏色需 ${colorDef.price} 幣，目前僅有 ${current.coins} 幣。`,
    };
  }

  const cost = alreadyOwned ? 0 : colorDef.price;
  const newCoins = current.coins - cost;

  const currentCarColors = current.activeColors[trainId] ?? {
    bodyHex: '#CBD5E1',
    doorHex: '#0070BD',
  };

  const nextColors = {
    ...currentCarColors,
    [colorType === 'body' ? 'bodyHex' : 'doorHex']: colorDef.hex,
  };

  const nextOwnedBodyColors = { ...current.ownedBodyColors };
  const nextOwnedDoorColors = { ...current.ownedDoorColors };

  if (colorType === 'body') {
    if (!alreadyOwned) {
      nextOwnedBodyColors[trainId] = [...existingOwned, colorDef.id];
    }
  } else {
    if (!alreadyOwned) {
      nextOwnedDoorColors[trainId] = [...existingOwned, colorDef.id];
    }
  }

  const next: PlayerFleetState = {
    ...current,
    coins: newCoins,
    ownedBodyColors: nextOwnedBodyColors,
    ownedDoorColors: nextOwnedDoorColors,
    activeColors: {
      ...current.activeColors,
      [trainId]: nextColors,
    },
  };
  saveFleetState(next);

  return {
    success: true,
    next,
    message: alreadyOwned
      ? `已切換車輛塗裝為【${colorDef.nameZh}】！`
      : `已成功花費 50 捷運幣解鎖並塗裝【${colorDef.nameZh}】！`,
  };
}

/** 購買跳站功能 (過站不停 450 幣，詢問是否跳站 600 幣) */
export function buySkipMode(
  current: PlayerFleetState,
  mode: 'SKIP_ALL' | 'ASK_EACH'
): { success: boolean; next: PlayerFleetState; message: string } {
  const price = mode === 'SKIP_ALL' ? 450 : 600;
  const modeTitle = mode === 'SKIP_ALL' ? '過站不停 (各站皆跳過)' : '詢問每站是否跳站 (500m 提示)';

  if (current.unlockedSkipModes[mode]) {
    return { success: false, next: current, message: `您已擁有「${modeTitle}」功能！` };
  }

  if (current.coins < price) {
    return {
      success: false,
      next: current,
      message: `捷運幣不足！解鎖「${modeTitle}」需要 ${price} 幣，目前僅有 ${current.coins} 幣。`,
    };
  }

  const next: PlayerFleetState = {
    ...current,
    coins: current.coins - price,
    unlockedSkipModes: {
      ...current.unlockedSkipModes,
      [mode]: true,
    },
  };
  saveFleetState(next);

  return {
    success: true,
    next,
    message: `恭喜解鎖「${modeTitle}」功能！可在駕駛室鳴笛旁隨時切換。`,
  };
}

/** 取得當前所選列車的 3D 車身與車門塗裝 Hex 色碼 */
export function getActiveTrainColors(fleet: PlayerFleetState): { bodyHex: string; doorHex: string } {
  const train = TRAIN_FLEET.find((t) => t.id === fleet.selectedTrainId) ?? TRAIN_FLEET[0];
  const active = fleet.activeColors[train.id];
  return {
    bodyHex: active?.bodyHex ?? train.defaultBodyColor,
    doorHex: active?.doorHex ?? train.defaultDoorColor,
  };
}

/** 獎勵或發放捷運幣（上限 80,000） */
export function awardCoins(current: PlayerFleetState, amount: number): PlayerFleetState {
  const next: PlayerFleetState = {
    ...current,
    coins: Math.min(MAX_METRO_COINS, current.coins + amount),
  };
  saveFleetState(next);
  return next;
}

/** 免試密碼/神秘暗號贈送捷運幣（額外贈送 3,000 元，上限 80,000） */
export function awardSecretCodeCoins(current: PlayerFleetState, amount: number = 3000): PlayerFleetState {
  const next: PlayerFleetState = {
    ...current,
    coins: Math.min(MAX_METRO_COINS, current.coins + amount),
  };
  saveFleetState(next);
  return next;
}

/** 判斷是否為休旅/特仕/工程特殊車輛（在此基礎上各階段加 50 塊） */
export function isSuvOrSpecialTrain(train: TrainModelDef | undefined): boolean {
  if (!train) return false;
  const id = train.id.toLowerCase();
  const name = train.nameZh.toLowerCase();
  return (
    id.includes('c341') ||
    id.includes('tr800') ||
    id.includes('gold') ||
    id.includes('suv') ||
    name.includes('特仕') ||
    name.includes('水岸') ||
    name.includes('超導')
  );
}

/**
 * 油量充電費用計算：
 * - 剩餘 >= 80%: 付 30 塊
 * - 剩餘 60% ~ 79%: 付 70 塊
 * - 剩餘 30% ~ 59%: 付 120 塊
 * - 低於 30%: 付 200 塊
 * - 休旅車輛則在每階段基礎上加 50 塊
 */
export function calculateRefuelCost(fuelLevel: number, isSuvOrSpecial: boolean = false): number {
  let baseCost: number;
  if (fuelLevel >= 80) {
    baseCost = 30;
  } else if (fuelLevel >= 60) {
    baseCost = 70;
  } else if (fuelLevel >= 30) {
    baseCost = 120;
  } else {
    baseCost = 200;
  }
  return isSuvOrSpecial ? baseCost + 50 : baseCost;
}

export function deductRefuelCost(current: PlayerFleetState, cost: number): PlayerFleetState {
  const next: PlayerFleetState = {
    ...current,
    coins: Math.max(0, current.coins - cost),
  };
  saveFleetState(next);
  return next;
}

/** 取得對應列車的動態端牆門解鎖數字密碼 (例如 2000, 381, 1000) */
export function getTrainUnlockPin(train: TrainModelDef): string {
  const digits = train.code.replace(/\D/g, '');
  return digits || '381';
}

