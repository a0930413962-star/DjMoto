export type LineId = 'BL' | 'R' | 'G' | 'O' | 'A' | 'LB' | 'BR';
export type Direction = 'forward' | 'reverse';

export interface StationDef {
  code: string;
  nameZh: string;
  nameEn: string;
  /** Distance from the previous station in meters (0 for first station in array) */
  distanceFromPrev: number;
  /** Door side when travelling in 'forward' direction */
  doorSideForward: 'left' | 'right';
  /** Optional override for 'reverse' direction (for stacked platforms; island/side platforms keep same side in both directions) */
  doorSideReverse?: 'left' | 'right';
  /** Transfer lines if this is an interchange station */
  transfers?: { lineCode: string; nameZh: string; nameEn: string; color: string }[];
  /** Whether the station itself is elevated / ground outdoor */
  elevated?: boolean;
  /** Gentle horizontal track curve curvature leading into this station (-1..1) */
  curveHint?: number;
  /** Whether this is a major hub station (e.g. Taipei Main Station, Banqiao) */
  isMajor?: boolean;
  /** Platform type: island (center platform between tracks) or side platform */
  platformType?: 'side' | 'island';
}

export interface LineDef {
  id: LineId;
  nameZh: string;
  nameEn: string;
  color: string;
  psdFrameColor: string;
  forwardTerminalZh: string;
  forwardTerminalEn: string;
  reverseTerminalZh: string;
  reverseTerminalEn: string;
  stations: StationDef[];
}

export interface RouteStationInstance {
  index: number;
  code: string;
  nameZh: string;
  nameEn: string;
  stopMeters: number;
  doorSide: 'left' | 'right';
  transfers: { lineCode: string; nameZh: string; nameEn: string; color: string }[];
  elevated: boolean;
  curveHint: number;
  isMajor: boolean;
  platformType: 'side' | 'island';
}

export interface ActiveRoute {
  lineId: LineId;
  lineNameZh: string;
  lineNameEn: string;
  lineColor: string;
  psdFrameColor: string;
  direction: Direction;
  destinationZh: string;
  destinationEn: string;
  stations: RouteStationInstance[];
  totalLengthMeters: number;
}

export const TAIPEI_METRO_LINES: Record<LineId, LineDef> = {
  BL: {
    id: 'BL',
    nameZh: '板南線',
    nameEn: 'Bannan Line',
    color: '#0070BD',
    psdFrameColor: '#2563EB',
    forwardTerminalZh: '南港展覽館',
    forwardTerminalEn: 'Taipei Nangang Exhibition Center',
    reverseTerminalZh: '頂埔',
    reverseTerminalEn: 'Dingpu',
    stations: [
      {
        code: 'BL01',
        nameZh: '頂埔',
        nameEn: 'Dingpu',
        distanceFromPrev: 0,
        doorSideForward: 'left',
        curveHint: 0,
        transfers: [{ lineCode: 'LB', nameZh: '三鶯線', nameEn: 'Sanying Line', color: '#7BAFD4' }],
      },
      { code: 'BL02', nameZh: '永寧', nameEn: 'Yongning', distanceFromPrev: 1150, doorSideForward: 'left', curveHint: 0.2 },
      { code: 'BL03', nameZh: '土城', nameEn: 'Tucheng', distanceFromPrev: 980, doorSideForward: 'left', curveHint: -0.15 },
      { code: 'BL04', nameZh: '海山', nameEn: 'Haishan', distanceFromPrev: 1050, doorSideForward: 'left', curveHint: 0.1 },
      { code: 'BL05', nameZh: '亞東醫院', nameEn: 'Far Eastern Hospital', distanceFromPrev: 1200, doorSideForward: 'left', curveHint: -0.25 },
      { code: 'BL06', nameZh: '府中', nameEn: 'Fuzhong', distanceFromPrev: 1100, doorSideForward: 'right', doorSideReverse: 'right', curveHint: 0.3 },
      {
        code: 'BL07',
        nameZh: '板橋',
        nameEn: 'Banqiao',
        distanceFromPrev: 920,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'Y', nameZh: '環狀線及台鐵高鐵', nameEn: 'Circular Line, TRA and HSR', color: '#FFDB00' }],
        curveHint: -0.1,
      },
      { code: 'BL08', nameZh: '新埔', nameEn: 'Xinpu', distanceFromPrev: 1250, doorSideForward: 'left', curveHint: 0.2 },
      { code: 'BL09', nameZh: '江子翠', nameEn: 'Jiangzicui', distanceFromPrev: 1100, doorSideForward: 'left', curveHint: -0.2 },
      { code: 'BL10', nameZh: '龍山寺', nameEn: 'Longshan Temple', distanceFromPrev: 1550, doorSideForward: 'left', curveHint: 0.35 },
      {
        code: 'BL11',
        nameZh: '西門',
        nameEn: 'Ximen',
        distanceFromPrev: 1120,
        doorSideForward: 'right',
        doorSideReverse: 'left',
        transfers: [{ lineCode: 'G', nameZh: '松山新店線', nameEn: 'Songshan-Xindian Line', color: '#008659' }],
        curveHint: -0.3,
      },
      {
        code: 'BL12',
        nameZh: '台北車站',
        nameEn: 'Taipei Main Station',
        distanceFromPrev: 1080,
        doorSideForward: 'left',
        transfers: [
          { lineCode: 'R', nameZh: '淡水信義線及台鐵高鐵', nameEn: 'Tamsui-Xinyi Line, TRA and HSR', color: '#E3002C' },
          { lineCode: 'A1', nameZh: '桃園機場捷運', nameEn: 'Taoyuan Airport MRT', color: '#8246AF' },
        ],
        curveHint: 0.1,
      },
      { code: 'BL13', nameZh: '善導寺', nameEn: 'Shandao Temple', distanceFromPrev: 880, doorSideForward: 'left', curveHint: 0 },
      {
        code: 'BL14',
        nameZh: '忠孝新生',
        nameEn: 'Zhongxiao Xinsheng',
        distanceFromPrev: 960,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'O', nameZh: '中和新蘆線', nameEn: 'Zhonghe-Xinlu Line', color: '#F8B61C' }],
        curveHint: 0.12,
      },
      {
        code: 'BL15',
        nameZh: '忠孝復興',
        nameEn: 'Zhongxiao Fuxing',
        distanceFromPrev: 1020,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'BR', nameZh: '文湖線', nameEn: 'Wenhu Line', color: '#C48C31' }],
        curveHint: -0.15,
      },
      { code: 'BL16', nameZh: '忠孝敦化', nameEn: 'Zhongxiao Dunhua', distanceFromPrev: 860, doorSideForward: 'left', curveHint: 0 },
      { code: 'BL17', nameZh: '國父紀念館', nameEn: 'Sun Yat-sen Memorial Hall', distanceFromPrev: 940, doorSideForward: 'left', curveHint: 0.18 },
      { code: 'BL18', nameZh: '市政府', nameEn: 'Taipei City Hall', distanceFromPrev: 990, doorSideForward: 'left', curveHint: -0.1 },
      { code: 'BL19', nameZh: '永春', nameEn: 'Yongchun', distanceFromPrev: 980, doorSideForward: 'left', curveHint: 0.15 },
      { code: 'BL20', nameZh: '後山埤', nameEn: 'Houshanpi', distanceFromPrev: 1040, doorSideForward: 'left', curveHint: -0.2 },
      { code: 'BL21', nameZh: '昆陽', nameEn: 'Kunyang', distanceFromPrev: 1180, doorSideForward: 'left', curveHint: 0.1 },
      {
        code: 'BL22',
        nameZh: '南港',
        nameEn: 'Nangang',
        distanceFromPrev: 1220,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'TRA', nameZh: '台鐵及高鐵', nameEn: 'TRA and HSR', color: '#94A3B8' }],
        curveHint: -0.12,
      },
      {
        code: 'BL23',
        nameZh: '南港展覽館',
        nameEn: 'Taipei Nangang Exhibition Center',
        distanceFromPrev: 1150,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'BR', nameZh: '文湖線', nameEn: 'Wenhu Line', color: '#C48C31' }],
        curveHint: 0,
      },
    ],
  },
  R: {
    id: 'R',
    nameZh: '淡水信義線',
    nameEn: 'Tamsui-Xinyi Line',
    color: '#E3002C',
    psdFrameColor: '#F87171',
    forwardTerminalZh: '淡水',
    forwardTerminalEn: 'Tamsui',
    reverseTerminalZh: '象山',
    reverseTerminalEn: 'Xiangshan',
    stations: [
      { code: 'R02', nameZh: '象山', nameEn: 'Xiangshan', distanceFromPrev: 0, doorSideForward: 'left', elevated: false, curveHint: 0 },
      { code: 'R03', nameZh: '台北101/世貿', nameEn: 'Taipei 101/World Trade Center', distanceFromPrev: 960, doorSideForward: 'left', elevated: false, curveHint: 0.15 },
      { code: 'R04', nameZh: '信義安和', nameEn: 'Xinyi Anhe', distanceFromPrev: 1010, doorSideForward: 'left', elevated: false, curveHint: -0.1 },
      {
        code: 'R05',
        nameZh: '大安',
        nameEn: 'Daan',
        distanceFromPrev: 980,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'BR', nameZh: '文湖線', nameEn: 'Wenhu Line', color: '#C48C31' }],
        elevated: false,
        curveHint: 0.12,
      },
      { code: 'R06', nameZh: '大安森林公園', nameEn: 'Daan Park', distanceFromPrev: 920, doorSideForward: 'left', elevated: false, curveHint: -0.18 },
      {
        code: 'R07',
        nameZh: '東門',
        nameEn: 'Dongmen',
        distanceFromPrev: 960,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'O', nameZh: '中和新蘆線', nameEn: 'Zhonghe-Xinlu Line', color: '#F8B61C' }],
        elevated: false,
        curveHint: 0.22,
      },
      {
        code: 'R08',
        nameZh: '中正紀念堂',
        nameEn: 'Chiang Kai-shek Memorial Hall',
        distanceFromPrev: 1050,
        doorSideForward: 'right',
        doorSideReverse: 'left',
        transfers: [{ lineCode: 'G', nameZh: '松山新店線', nameEn: 'Songshan-Xindian Line', color: '#008659' }],
        elevated: false,
        curveHint: -0.25,
      },
      { code: 'R09', nameZh: '台大醫院', nameEn: 'NTU Hospital', distanceFromPrev: 890, doorSideForward: 'left', elevated: false, curveHint: 0.1 },
      {
        code: 'R10',
        nameZh: '台北車站',
        nameEn: 'Taipei Main Station',
        distanceFromPrev: 940,
        doorSideForward: 'left',
        transfers: [
          { lineCode: 'BL', nameZh: '板南線及台鐵高鐵', nameEn: 'Bannan Line, TRA and HSR', color: '#0070BD' },
          { lineCode: 'A1', nameZh: '桃園機場捷運', nameEn: 'Taoyuan Airport MRT', color: '#8246AF' },
        ],
        elevated: false,
        curveHint: 0,
      },
      {
        code: 'R11',
        nameZh: '中山',
        nameEn: 'Zhongshan',
        distanceFromPrev: 860,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'G', nameZh: '松山新店線', nameEn: 'Songshan-Xindian Line', color: '#008659' }],
        elevated: false,
        curveHint: 0.15,
      },
      { code: 'R12', nameZh: '雙連', nameEn: 'Shuanglian', distanceFromPrev: 840, doorSideForward: 'left', elevated: false, curveHint: -0.1 },
      {
        code: 'R13',
        nameZh: '民權西路',
        nameEn: 'Minquan W. Rd.',
        distanceFromPrev: 880,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'O', nameZh: '中和新蘆線', nameEn: 'Zhonghe-Xinlu Line', color: '#F8B61C' }],
        elevated: false,
        curveHint: 0.2,
      },
      { code: 'R14', nameZh: '圓山', nameEn: 'Yuanshan', distanceFromPrev: 1120, doorSideForward: 'left', elevated: true, curveHint: -0.25 },
      { code: 'R15', nameZh: '劍潭', nameEn: 'Jiantan', distanceFromPrev: 1180, doorSideForward: 'left', elevated: true, curveHint: 0.3 },
      { code: 'R16', nameZh: '士林', nameEn: 'Shilin', distanceFromPrev: 1150, doorSideForward: 'left', elevated: true, curveHint: -0.15 },
      { code: 'R17', nameZh: '芝山', nameEn: 'Zhishan', distanceFromPrev: 1100, doorSideForward: 'left', elevated: true, curveHint: 0.2 },
      { code: 'R18', nameZh: '明德', nameEn: 'Mingde', distanceFromPrev: 960, doorSideForward: 'left', elevated: true, curveHint: -0.1 },
      { code: 'R19', nameZh: '石牌', nameEn: 'Shipai', distanceFromPrev: 920, doorSideForward: 'left', elevated: true, curveHint: 0.15 },
      { code: 'R20', nameZh: '唭哩岸', nameEn: 'Qilian', distanceFromPrev: 1080, doorSideForward: 'right', elevated: true, curveHint: -0.2 },
      { code: 'R21', nameZh: '奇岩', nameEn: 'Qiyan', distanceFromPrev: 1020, doorSideForward: 'left', elevated: true, curveHint: 0.18 },
      {
        code: 'R22',
        nameZh: '北投',
        nameEn: 'Beitou',
        distanceFromPrev: 1060,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'R支', nameZh: '新北投支線', nameEn: 'Xinbeitou Branch Line', color: '#FD92A3' }],
        elevated: true,
        curveHint: -0.22,
      },
      { code: 'R23', nameZh: '復興崗', nameEn: 'Fuxinggang', distanceFromPrev: 1320, doorSideForward: 'right', elevated: true, curveHint: 0.25 },
      { code: 'R24', nameZh: '忠義', nameEn: 'Zhongyi', distanceFromPrev: 1180, doorSideForward: 'right', elevated: true, curveHint: -0.15 },
      { code: 'R25', nameZh: '關渡', nameEn: 'Guandu', distanceFromPrev: 1150, doorSideForward: 'left', elevated: true, curveHint: 0.3 },
      { code: 'R26', nameZh: '竹圍', nameEn: 'Zhuwei', distanceFromPrev: 1480, doorSideForward: 'right', elevated: true, curveHint: -0.25 },
      {
        code: 'R27',
        nameZh: '紅樹林',
        nameEn: 'Hongshulin',
        distanceFromPrev: 1520,
        doorSideForward: 'right',
        transfers: [{ lineCode: 'V', nameZh: '淡海輕軌', nameEn: 'Danhai LRT', color: '#E86C3A' }],
        elevated: true,
        curveHint: 0.2,
      },
      { code: 'R28', nameZh: '淡水', nameEn: 'Tamsui', distanceFromPrev: 1650, doorSideForward: 'left', elevated: true, curveHint: 0 },
    ],
  },
  G: {
    id: 'G',
    nameZh: '松山新店線',
    nameEn: 'Songshan-Xindian Line',
    color: '#008659',
    psdFrameColor: '#10B981',
    forwardTerminalZh: '松山',
    forwardTerminalEn: 'Songshan',
    reverseTerminalZh: '新店',
    reverseTerminalEn: 'Xindian',
    stations: [
      { code: 'G01', nameZh: '新店', nameEn: 'Xindian', distanceFromPrev: 0, doorSideForward: 'left', curveHint: 0 },
      { code: 'G02', nameZh: '新店區公所', nameEn: 'Xindian District Office', distanceFromPrev: 980, doorSideForward: 'right', doorSideReverse: 'right', curveHint: 0.15 },
      {
        code: 'G03',
        nameZh: '七張',
        nameEn: 'Qizhang',
        distanceFromPrev: 960,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'G支', nameZh: '小碧潭支線', nameEn: 'Xiaobitan Branch Line', color: '#CFDB00' }],
        curveHint: -0.18,
      },
      {
        code: 'G04',
        nameZh: '大坪林',
        nameEn: 'Dapinglin',
        distanceFromPrev: 1020,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'Y', nameZh: '環狀線', nameEn: 'Circular Line', color: '#FFDB00' }],
        curveHint: 0.2,
      },
      { code: 'G05', nameZh: '景美', nameEn: 'Jingmei', distanceFromPrev: 1050, doorSideForward: 'left', curveHint: -0.12 },
      { code: 'G06', nameZh: '萬隆', nameEn: 'Wanlong', distanceFromPrev: 1120, doorSideForward: 'left', curveHint: 0.1 },
      { code: 'G07', nameZh: '公館', nameEn: 'Gongguan', distanceFromPrev: 1180, doorSideForward: 'left', curveHint: -0.2 },
      { code: 'G08', nameZh: '台電大樓', nameEn: 'Taipower Building', distanceFromPrev: 950, doorSideForward: 'left', curveHint: 0.15 },
      {
        code: 'G09',
        nameZh: '古亭',
        nameEn: 'Guting',
        distanceFromPrev: 960,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'O', nameZh: '中和新蘆線', nameEn: 'Zhonghe-Xinlu Line', color: '#F8B61C' }],
        curveHint: -0.15,
      },
      {
        code: 'G10',
        nameZh: '中正紀念堂',
        nameEn: 'Chiang Kai-shek Memorial Hall',
        distanceFromPrev: 1040,
        doorSideForward: 'right',
        doorSideReverse: 'left',
        transfers: [{ lineCode: 'R', nameZh: '淡水信義線', nameEn: 'Tamsui-Xinyi Line', color: '#E3002C' }],
        curveHint: 0.25,
      },
      { code: 'G11', nameZh: '小南門', nameEn: 'Xiaonanmen', distanceFromPrev: 890, doorSideForward: 'left', curveHint: -0.22 },
      {
        code: 'G12',
        nameZh: '西門',
        nameEn: 'Ximen',
        distanceFromPrev: 940,
        doorSideForward: 'right',
        doorSideReverse: 'left',
        transfers: [{ lineCode: 'BL', nameZh: '板南線', nameEn: 'Bannan Line', color: '#0070BD' }],
        curveHint: 0.28,
      },
      {
        code: 'G13',
        nameZh: '北門',
        nameEn: 'Beimen',
        distanceFromPrev: 1060,
        doorSideForward: 'right',
        doorSideReverse: 'right',
        transfers: [{ lineCode: 'A1', nameZh: '桃園機場捷運', nameEn: 'Taoyuan Airport MRT', color: '#8246AF' }],
        curveHint: -0.2,
      },
      {
        code: 'G14',
        nameZh: '中山',
        nameEn: 'Zhongshan',
        distanceFromPrev: 1020,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'R', nameZh: '淡水信義線', nameEn: 'Tamsui-Xinyi Line', color: '#E3002C' }],
        curveHint: 0.18,
      },
      {
        code: 'G15',
        nameZh: '松江南京',
        nameEn: 'Songjiang Nanjing',
        distanceFromPrev: 980,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'O', nameZh: '中和新蘆線', nameEn: 'Zhonghe-Xinlu Line', color: '#F8B61C' }],
        curveHint: 0,
      },
      {
        code: 'G16',
        nameZh: '南京復興',
        nameEn: 'Nanjing Fuxing',
        distanceFromPrev: 1040,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'BR', nameZh: '文湖線', nameEn: 'Wenhu Line', color: '#C48C31' }],
        curveHint: -0.1,
      },
      { code: 'G17', nameZh: '台北小巨蛋', nameEn: 'Taipei Arena', distanceFromPrev: 920, doorSideForward: 'left', curveHint: 0.12 },
      { code: 'G18', nameZh: '南京三民', nameEn: 'Nanjing Sanmin', distanceFromPrev: 1050, doorSideForward: 'left', curveHint: -0.1 },
      {
        code: 'G19',
        nameZh: '松山',
        nameEn: 'Songshan',
        distanceFromPrev: 1120,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'TRA', nameZh: '台鐵', nameEn: 'TRA', color: '#94A3B8' }],
        curveHint: 0,
      },
    ],
  },
  O: {
    id: 'O',
    nameZh: '中和新蘆線',
    nameEn: 'Zhonghe-Xinlu Line',
    color: '#F8B61C',
    psdFrameColor: '#F59E0B',
    forwardTerminalZh: '迴龍',
    forwardTerminalEn: 'Huilong',
    reverseTerminalZh: '南勢角',
    reverseTerminalEn: 'Nanshijiao',
    stations: [
      { code: 'O01', nameZh: '南勢角', nameEn: 'Nanshijiao', distanceFromPrev: 0, doorSideForward: 'left', curveHint: 0 },
      {
        code: 'O02',
        nameZh: '景安',
        nameEn: 'Jingan',
        distanceFromPrev: 1050,
        doorSideForward: 'right',
        doorSideReverse: 'right',
        transfers: [{ lineCode: 'Y', nameZh: '環狀線', nameEn: 'Circular Line', color: '#FFDB00' }],
        curveHint: 0.15,
      },
      { code: 'O03', nameZh: '永安市場', nameEn: 'Yongan Market', distanceFromPrev: 1020, doorSideForward: 'right', doorSideReverse: 'right', curveHint: -0.15 },
      { code: 'O04', nameZh: '頂溪', nameEn: 'Dingxi', distanceFromPrev: 1120, doorSideForward: 'left', curveHint: 0.2 },
      {
        code: 'O05',
        nameZh: '古亭',
        nameEn: 'Guting',
        distanceFromPrev: 1580,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'G', nameZh: '松山新店線', nameEn: 'Songshan-Xindian Line', color: '#008659' }],
        curveHint: -0.22,
      },
      {
        code: 'O06',
        nameZh: '東門',
        nameEn: 'Dongmen',
        distanceFromPrev: 1180,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'R', nameZh: '淡水信義線', nameEn: 'Tamsui-Xinyi Line', color: '#E3002C' }],
        curveHint: 0.18,
      },
      {
        code: 'O07',
        nameZh: '忠孝新生',
        nameEn: 'Zhongxiao Xinsheng',
        distanceFromPrev: 1060,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'BL', nameZh: '板南線', nameEn: 'Bannan Line', color: '#0070BD' }],
        curveHint: -0.1,
      },
      {
        code: 'O08',
        nameZh: '松江南京',
        nameEn: 'Songjiang Nanjing',
        distanceFromPrev: 1020,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'G', nameZh: '松山新店線', nameEn: 'Songshan-Xindian Line', color: '#008659' }],
        curveHint: 0.12,
      },
      { code: 'O09', nameZh: '行天宮', nameEn: 'Xingtian Temple', distanceFromPrev: 920, doorSideForward: 'left', curveHint: 0 },
      { code: 'O10', nameZh: '中山國小', nameEn: 'Zhongshan Elementary School', distanceFromPrev: 960, doorSideForward: 'left', curveHint: -0.18 },
      {
        code: 'O11',
        nameZh: '民權西路',
        nameEn: 'Minquan W. Rd.',
        distanceFromPrev: 940,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'R', nameZh: '淡水信義線', nameEn: 'Tamsui-Xinyi Line', color: '#E3002C' }],
        curveHint: 0.15,
      },
      {
        code: 'O12',
        nameZh: '大橋頭',
        nameEn: 'Daqiaotou',
        distanceFromPrev: 980,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'O支', nameZh: '蘆洲線', nameEn: 'Luzhou Branch', color: '#F8B61C' }],
        curveHint: -0.25,
      },
      { code: 'O13', nameZh: '台北橋', nameEn: 'Taipei Bridge', distanceFromPrev: 1480, doorSideForward: 'right', doorSideReverse: 'right', curveHint: 0.2 },
      { code: 'O14', nameZh: '菜寮', nameEn: 'Cailiao', distanceFromPrev: 1080, doorSideForward: 'left', curveHint: -0.12 },
      {
        code: 'O15',
        nameZh: '三重',
        nameEn: 'Sanchong',
        distanceFromPrev: 1120,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'A1', nameZh: '桃園機場捷運', nameEn: 'Taoyuan Airport MRT', color: '#8246AF' }],
        curveHint: 0.15,
      },
      { code: 'O16', nameZh: '先嗇宮', nameEn: 'Xianse Temple', distanceFromPrev: 1420, doorSideForward: 'left', curveHint: -0.2 },
      {
        code: 'O17',
        nameZh: '頭前庄',
        nameEn: 'Touqianzhuang',
        distanceFromPrev: 1260,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'Y', nameZh: '環狀線', nameEn: 'Circular Line', color: '#FFDB00' }],
        curveHint: 0.1,
      },
      { code: 'O18', nameZh: '新莊', nameEn: 'Xinzhuang', distanceFromPrev: 1140, doorSideForward: 'left', curveHint: -0.1 },
      { code: 'O19', nameZh: '輔大', nameEn: 'Fu Jen University', distanceFromPrev: 1380, doorSideForward: 'left', curveHint: 0.15 },
      { code: 'O20', nameZh: '丹鳳', nameEn: 'Danfeng', distanceFromPrev: 1320, doorSideForward: 'left', curveHint: -0.12 },
      { code: 'O21', nameZh: '迴龍', nameEn: 'Huilong', distanceFromPrev: 1450, doorSideForward: 'left', curveHint: 0, isMajor: true, platformType: 'island' },
    ],
  },
  A: {
    id: 'A',
    nameZh: '桃園機場捷運',
    nameEn: 'Taoyuan Airport MRT',
    color: '#8246AF',
    psdFrameColor: '#A855F7',
    forwardTerminalZh: '環北',
    forwardTerminalEn: 'Huanbei',
    reverseTerminalZh: '台北車站',
    reverseTerminalEn: 'Taipei Main Station',
    stations: [
      {
        code: 'A1',
        nameZh: '台北車站',
        nameEn: 'Taipei Main Station',
        distanceFromPrev: 0,
        doorSideForward: 'left',
        transfers: [
          { lineCode: 'BL', nameZh: '板南線', nameEn: 'Bannan Line', color: '#0070BD' },
          { lineCode: 'R', nameZh: '淡水信義線', nameEn: 'Tamsui-Xinyi Line', color: '#E3002C' },
          { lineCode: 'TRA', nameZh: '台鐵及高鐵', nameEn: 'TRA and HSR', color: '#94A3B8' },
        ],
        elevated: false,
        curveHint: 0,
        isMajor: true,
        platformType: 'island',
      },
      {
        code: 'A2',
        nameZh: '三重',
        nameEn: 'Sanchong',
        distanceFromPrev: 1750,
        doorSideForward: 'right',
        transfers: [{ lineCode: 'O', nameZh: '中和新蘆線', nameEn: 'Zhonghe-Xinlu Line', color: '#F8B61C' }],
        elevated: true,
        curveHint: 0.2,
        isMajor: true,
        platformType: 'island',
      },
      {
        code: 'A3',
        nameZh: '新北產業園區',
        nameEn: 'New Taipei Industrial Park',
        distanceFromPrev: 1650,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'Y', nameZh: '環狀線', nameEn: 'Circular Line', color: '#FFDB00' }],
        elevated: true,
        curveHint: -0.15,
        isMajor: true,
        platformType: 'island',
      },
      { code: 'A4', nameZh: '新莊副都心', nameEn: 'Xinzhuang Fuduxin', distanceFromPrev: 1420, doorSideForward: 'right', elevated: true, curveHint: 0.1 },
      { code: 'A5', nameZh: '泰山', nameEn: 'Taishan', distanceFromPrev: 1380, doorSideForward: 'left', elevated: true, curveHint: -0.12 },
      { code: 'A6', nameZh: '泰山貴和', nameEn: 'Taishan Guihe', distanceFromPrev: 1460, doorSideForward: 'right', elevated: true, curveHint: 0.18 },
      { code: 'A7', nameZh: '體育大學', nameEn: 'Natl. Taiwan Sport Univ.', distanceFromPrev: 1850, doorSideForward: 'left', elevated: false, curveHint: -0.2 },
      {
        code: 'A8',
        nameZh: '長庚醫院',
        nameEn: 'Chang Gung Memorial Hospital',
        distanceFromPrev: 1550,
        doorSideForward: 'left',
        elevated: true,
        curveHint: 0.22,
        isMajor: true,
        platformType: 'island',
      },
      { code: 'A9', nameZh: '林口', nameEn: 'Linkou', distanceFromPrev: 1680, doorSideForward: 'right', elevated: true, curveHint: -0.15 },
      { code: 'A10', nameZh: '山鼻', nameEn: 'Shanbi', distanceFromPrev: 2150, doorSideForward: 'left', elevated: true, curveHint: 0.25 },
      { code: 'A11', nameZh: '坑口', nameEn: 'Kengkou', distanceFromPrev: 1880, doorSideForward: 'right', elevated: true, curveHint: -0.18 },
      {
        code: 'A12',
        nameZh: '機場第一航廈',
        nameEn: 'Airport Terminal 1',
        distanceFromPrev: 1980,
        doorSideForward: 'left',
        elevated: false,
        curveHint: 0.1,
        isMajor: true,
        platformType: 'island',
      },
      {
        code: 'A13',
        nameZh: '機場第二航廈',
        nameEn: 'Airport Terminal 2',
        distanceFromPrev: 1420,
        doorSideForward: 'left',
        elevated: false,
        curveHint: -0.12,
        isMajor: true,
        platformType: 'island',
      },
      { code: 'A14a', nameZh: '機場旅館', nameEn: 'Airport Hotel', distanceFromPrev: 1100, doorSideForward: 'right', elevated: false, curveHint: 0.15 },
      { code: 'A15', nameZh: '大園', nameEn: 'Dayuan', distanceFromPrev: 1950, doorSideForward: 'left', elevated: true, curveHint: -0.2 },
      { code: 'A16', nameZh: '橫山', nameEn: 'Hengshan', distanceFromPrev: 1820, doorSideForward: 'right', elevated: true, curveHint: 0.15 },
      { code: 'A17', nameZh: '領航', nameEn: 'Linghang', distanceFromPrev: 1720, doorSideForward: 'left', elevated: true, curveHint: -0.1 },
      {
        code: 'A18',
        nameZh: '高鐵桃園站',
        nameEn: 'Taoyuan HSR Station',
        distanceFromPrev: 1640,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'HSR', nameZh: '台灣高鐵', nameEn: 'Taiwan High Speed Rail', color: '#F97316' }],
        elevated: false,
        curveHint: 0.2,
        isMajor: true,
        platformType: 'island',
      },
      { code: 'A19', nameZh: '桃園體育園區', nameEn: 'Taoyuan Sports Park', distanceFromPrev: 1790, doorSideForward: 'right', elevated: true, curveHint: -0.15 },
      { code: 'A20', nameZh: '興南', nameEn: 'Xingnan', distanceFromPrev: 1680, doorSideForward: 'left', elevated: true, curveHint: 0.18 },
      { code: 'A21', nameZh: '環北', nameEn: 'Huanbei', distanceFromPrev: 1850, doorSideForward: 'left', elevated: false, curveHint: 0, isMajor: true, platformType: 'island' },
    ],
  },
  LB: {
    id: 'LB',
    nameZh: '三鶯線',
    nameEn: 'Sanying Line',
    color: '#7BAFD4',
    psdFrameColor: '#5D99C6',
    forwardTerminalZh: '鶯桃福德',
    forwardTerminalEn: 'Yingtao Fude',
    reverseTerminalZh: '頂埔',
    reverseTerminalEn: 'Dingpu',
    stations: [
      {
        code: 'LB01',
        nameZh: '頂埔',
        nameEn: 'Dingpu',
        distanceFromPrev: 0,
        doorSideForward: 'left',
        transfers: [
          { lineCode: 'BL', nameZh: '板南線', nameEn: 'Bannan Line', color: '#0070BD' },
        ],
        elevated: true,
        curveHint: 0,
        isMajor: true,
        platformType: 'island',
      },
      {
        code: 'LB02',
        nameZh: '媽祖田',
        nameEn: 'Mazutian',
        distanceFromPrev: 1650,
        doorSideForward: 'left',
        elevated: true,
        curveHint: 0.15,
        platformType: 'side',
      },
      {
        code: 'LB03',
        nameZh: '長壽山',
        nameEn: 'Changshoushan',
        distanceFromPrev: 1420,
        doorSideForward: 'right',
        elevated: true,
        curveHint: -0.2,
        platformType: 'side',
      },
      {
        code: 'LB04',
        nameZh: '橫溪',
        nameEn: 'Hengxi',
        distanceFromPrev: 1580,
        doorSideForward: 'left',
        elevated: true,
        curveHint: 0.22,
        platformType: 'side',
      },
      {
        code: 'LB05',
        nameZh: '龍埔',
        nameEn: 'Longpu',
        distanceFromPrev: 1350,
        doorSideForward: 'left',
        elevated: true,
        curveHint: -0.1,
        platformType: 'island',
      },
      {
        code: 'LB06',
        nameZh: '三峽',
        nameEn: 'Sanxia',
        distanceFromPrev: 1120,
        doorSideForward: 'left',
        elevated: true,
        curveHint: 0.18,
        isMajor: true,
        platformType: 'island',
      },
      {
        code: 'LB07',
        nameZh: '臺北大學',
        nameEn: 'National Taipei University',
        distanceFromPrev: 1240,
        doorSideForward: 'right',
        elevated: true,
        curveHint: -0.15,
        isMajor: true,
        platformType: 'side',
      },
      {
        code: 'LB08',
        nameZh: '鶯歌車站',
        nameEn: 'Yingge Station',
        distanceFromPrev: 1780,
        doorSideForward: 'left',
        transfers: [
          { lineCode: 'TRA', nameZh: '臺灣鐵路', nameEn: 'Taiwan Railway', color: '#003399' },
        ],
        elevated: true,
        curveHint: 0.28,
        isMajor: true,
        platformType: 'island',
      },
      {
        code: 'LB09',
        nameZh: '陶瓷老街',
        nameEn: 'Ceramics Old Street',
        distanceFromPrev: 1050,
        doorSideForward: 'left',
        elevated: true,
        curveHint: -0.22,
        isMajor: true,
        platformType: 'side',
      },
      {
        code: 'LB10',
        nameZh: '國華',
        nameEn: 'Guohua',
        distanceFromPrev: 1260,
        doorSideForward: 'right',
        elevated: true,
        curveHint: 0.12,
        platformType: 'side',
      },
      {
        code: 'LB11',
        nameZh: '永吉公園',
        nameEn: 'Yongji Park',
        distanceFromPrev: 1180,
        doorSideForward: 'left',
        elevated: true,
        curveHint: -0.15,
        platformType: 'side',
      },
      {
        code: 'LB12',
        nameZh: '鶯桃福德',
        nameEn: 'Yingtao Fude',
        distanceFromPrev: 1390,
        doorSideForward: 'left',
        elevated: true,
        curveHint: 0,
        isMajor: true,
        platformType: 'island',
      },
    ],
  },
  BR: {
    id: 'BR',
    nameZh: '文湖線',
    nameEn: 'Wenhu Line',
    color: '#C48C31',
    psdFrameColor: '#A66F24',
    forwardTerminalZh: '南港展覽館',
    forwardTerminalEn: 'Taipei Nangang Exhibition Center',
    reverseTerminalZh: '動物園',
    reverseTerminalEn: 'Taipei Zoo',
    stations: [
      {
        code: 'BR01',
        nameZh: '動物園',
        nameEn: 'Taipei Zoo',
        distanceFromPrev: 0,
        doorSideForward: 'left',
        elevated: true,
        curveHint: 0,
        isMajor: true,
        platformType: 'island',
      },
      { code: 'BR02', nameZh: '木柵', nameEn: 'Muzha', distanceFromPrev: 1100, doorSideForward: 'right', elevated: true, curveHint: 0.2, platformType: 'side' },
      { code: 'BR03', nameZh: '萬芳社區', nameEn: 'Wanfang Community', distanceFromPrev: 1200, doorSideForward: 'right', elevated: true, curveHint: -0.15, platformType: 'side' },
      { code: 'BR04', nameZh: '萬芳醫院', nameEn: 'Wanfang Hospital', distanceFromPrev: 1050, doorSideForward: 'right', elevated: true, curveHint: 0.1, isMajor: true, platformType: 'side' },
      { code: 'BR05', nameZh: '辛亥', nameEn: 'Xinhai', distanceFromPrev: 1300, doorSideForward: 'right', elevated: true, curveHint: -0.25, platformType: 'side' },
      { code: 'BR06', nameZh: '麟光', nameEn: 'Linguang', distanceFromPrev: 1750, doorSideForward: 'right', elevated: true, curveHint: 0.2, platformType: 'side' },
      { code: 'BR07', nameZh: '六張犁', nameEn: 'Liuzhangli', distanceFromPrev: 1100, doorSideForward: 'right', elevated: true, curveHint: -0.1, platformType: 'side' },
      { code: 'BR08', nameZh: '科技大樓', nameEn: 'Technology Building', distanceFromPrev: 1200, doorSideForward: 'right', elevated: true, curveHint: 0.15, platformType: 'side' },
      {
        code: 'BR09',
        nameZh: '大安',
        nameEn: 'Daan',
        distanceFromPrev: 950,
        doorSideForward: 'right',
        transfers: [{ lineCode: 'R', nameZh: '淡水信義線', nameEn: 'Tamsui-Xinyi Line', color: '#E3002C' }],
        elevated: true,
        curveHint: 0.1,
        isMajor: true,
        platformType: 'island',
      },
      {
        code: 'BR10',
        nameZh: '忠孝復興',
        nameEn: 'Zhongxiao Fuxing',
        distanceFromPrev: 1100,
        doorSideForward: 'right',
        transfers: [{ lineCode: 'BL', nameZh: '板南線', nameEn: 'Bannan Line', color: '#0070BD' }],
        elevated: true,
        curveHint: -0.15,
        isMajor: true,
        platformType: 'island',
      },
      {
        code: 'BR11',
        nameZh: '南京復興',
        nameEn: 'Nanjing Fuxing',
        distanceFromPrev: 1200,
        doorSideForward: 'right',
        transfers: [{ lineCode: 'G', nameZh: '松山新店線', nameEn: 'Songshan-Xindian Line', color: '#008659' }],
        elevated: true,
        curveHint: 0.1,
        isMajor: true,
        platformType: 'island',
      },
      { code: 'BR12', nameZh: '中山國中', nameEn: 'Zhongshan Junior High School', distanceFromPrev: 1150, doorSideForward: 'right', elevated: true, curveHint: -0.2, platformType: 'side' },
      {
        code: 'BR13',
        nameZh: '松山機場',
        nameEn: 'Songshan Airport',
        distanceFromPrev: 1650,
        doorSideForward: 'left',
        elevated: false,
        curveHint: 0.3,
        isMajor: true,
        platformType: 'island',
      },
      {
        code: 'BR14',
        nameZh: '大直',
        nameEn: 'Dazhi',
        distanceFromPrev: 1700,
        doorSideForward: 'left',
        elevated: false,
        curveHint: -0.25,
        platformType: 'island',
      },
      { code: 'BR15', nameZh: '劍南路', nameEn: 'Jiannan Road', distanceFromPrev: 1450, doorSideForward: 'right', elevated: true, curveHint: 0.2, isMajor: true, platformType: 'side' },
      { code: 'BR16', nameZh: '西湖', nameEn: 'Xihu', distanceFromPrev: 1200, doorSideForward: 'right', elevated: true, curveHint: -0.15, platformType: 'side' },
      { code: 'BR17', nameZh: '港墘', nameEn: 'Gangqian', distanceFromPrev: 1100, doorSideForward: 'right', elevated: true, curveHint: 0.1, platformType: 'side' },
      { code: 'BR18', nameZh: '文德', nameEn: 'Wende', distanceFromPrev: 1050, doorSideForward: 'right', elevated: true, curveHint: -0.2, platformType: 'side' },
      { code: 'BR19', nameZh: '內湖', nameEn: 'Neihu', distanceFromPrev: 1250, doorSideForward: 'right', elevated: true, curveHint: 0.18, isMajor: true, platformType: 'side' },
      { code: 'BR20', nameZh: '大湖公園', nameEn: 'Dahu Park', distanceFromPrev: 1300, doorSideForward: 'right', elevated: true, curveHint: -0.25, platformType: 'side' },
      { code: 'BR21', nameZh: '葫洲', nameEn: 'Huzhou', distanceFromPrev: 1200, doorSideForward: 'right', elevated: true, curveHint: 0.15, platformType: 'side' },
      { code: 'BR22', nameZh: '東湖', nameEn: 'Donghu', distanceFromPrev: 1050, doorSideForward: 'right', elevated: true, curveHint: -0.1, platformType: 'side' },
      { code: 'BR23', nameZh: '南港軟體園區', nameEn: 'Nangang Software Park', distanceFromPrev: 1150, doorSideForward: 'right', elevated: true, curveHint: 0.2, platformType: 'side' },
      {
        code: 'BR24',
        nameZh: '南港展覽館',
        nameEn: 'Taipei Nangang Exhibition Center',
        distanceFromPrev: 950,
        doorSideForward: 'left',
        transfers: [{ lineCode: 'BL', nameZh: '板南線', nameEn: 'Bannan Line', color: '#0070BD' }],
        elevated: true,
        curveHint: 0,
        isMajor: true,
        platformType: 'island',
      },
    ],
  },
};

export function buildActiveRoute(
  lineId: LineId,
  direction: Direction,
  startCode?: string,
  endCode?: string
): ActiveRoute {
  const line = TAIPEI_METRO_LINES[lineId];
  const baseStations = direction === 'forward' ? [...line.stations] : [...line.stations].reverse();

  // Compute segment distances aligned with direction
  const segmentDistances: number[] = baseStations.map((st, idx) => {
    if (idx === 0) return 0;
    if (direction === 'forward') {
      return st.distanceFromPrev;
    } else {
      // In reverse, distance between baseStations[idx-1] and baseStations[idx] was stored on baseStations[idx-1] in original array
      return baseStations[idx - 1].distanceFromPrev;
    }
  });

  let startIdx = 0;
  let endIdx = baseStations.length - 1;
  if (startCode) {
    const found = baseStations.findIndex((s) => s.code === startCode);
    if (found >= 0) startIdx = found;
  }
  if (endCode) {
    const found = baseStations.findIndex((s) => s.code === endCode);
    if (found > startIdx) endIdx = found;
  }

  const sliced = baseStations.slice(startIdx, endIdx + 1);
  const slicedDists = segmentDistances.slice(startIdx, endIdx + 1);

  let cumulative = 0;
  const instances: RouteStationInstance[] = sliced.map((st, idx) => {
    if (idx > 0) cumulative += slicedDists[idx];
    const isMajor = Boolean(
      st.isMajor ?? (st.transfers && st.transfers.length > 0)
    );
    const platformType: 'side' | 'island' =
      st.platformType ?? (isMajor ? 'island' : 'side');

    return {
      index: idx,
      code: st.code,
      nameZh: st.nameZh,
      nameEn: st.nameEn,
      stopMeters: cumulative,
      doorSide:
        direction === 'forward'
          ? st.doorSideForward
          : (st.doorSideReverse ?? st.doorSideForward),
      transfers: st.transfers ?? [],
      elevated: Boolean(st.elevated),
      curveHint: (st.curveHint ?? 0) * (direction === 'forward' ? 1 : -1),
      isMajor,
      platformType,
    };
  });

  return {
    lineId,
    lineNameZh: line.nameZh,
    lineNameEn: line.nameEn,
    lineColor: line.color,
    psdFrameColor: line.psdFrameColor,
    direction,
    destinationZh: direction === 'forward' ? line.forwardTerminalZh : line.reverseTerminalZh,
    destinationEn: direction === 'forward' ? line.forwardTerminalEn : line.reverseTerminalEn,
    stations: instances,
    totalLengthMeters: cumulative,
  };
}

/** Pick 3 consecutive stations on Tamsui-Xinyi Line (R) for the L5 practical exam */
export function pickL5ExamRoute(): ActiveRoute {
  const rLine = TAIPEI_METRO_LINES.R;
  // Pick a random 3-station segment (include transition across underground->elevated if possible, or any 3 consecutive stations)
  const maxStart = rLine.stations.length - 3;
  const startIdx = Math.floor(Math.random() * (maxStart + 1));
  const startCode = rLine.stations[startIdx].code;
  const endCode = rLine.stations[startIdx + 2].code;
  return buildActiveRoute('R', 'forward', startCode, endCode);
}
