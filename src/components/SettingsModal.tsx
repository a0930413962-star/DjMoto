import React, { useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  Compass,
  DoorOpen,
  Download,
  FastForward,
  Gamepad2,
  Gauge,
  HelpCircle,
  Home,
  Keyboard,
  Music,
  Play,
  ShieldAlert,
  Sliders,
  Smartphone,
  Trophy,
  Tv,
  Volume1,
  Volume2,
  VolumeX,
  Warehouse,
  X,
  Zap,
} from 'lucide-react';
import { metroAudio } from '../audio/metroAudio';
import {
  Direction,
  LineId,
  TAIPEI_METRO_LINES,
} from '../data/taipeiMetroData';
import { SkipMode } from '../sim/trainPhysics';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  // Audio settings
  volume: number; // 0..1
  onVolumeChange: (vol: number) => void;
  soundEnabled: boolean;
  onToggleSound: (enabled: boolean) => void;
  speechEnabled: boolean;
  onToggleSpeech: (enabled: boolean) => void;
  // Skip mode
  skipMode: SkipMode;
  onSkipModeChange: (mode: SkipMode) => void;
  // Route selection
  currentLineId: LineId;
  onSelectRoute: (lineId: LineId, direction: Direction) => void;
  // Navigation
  onOpenAchievements: () => void;
  onReturnToTitle: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  volume,
  onVolumeChange,
  soundEnabled,
  onToggleSound,
  speechEnabled,
  onToggleSpeech,
  skipMode,
  onSkipModeChange,
  currentLineId,
  onSelectRoute,
  onOpenAchievements,
  onReturnToTitle,
}) => {
  const [showTutorial, setShowTutorial] = useState(false);
  const [bgmEnabled, setBgmEnabled] = useState(() => metroAudio.isBgmEnabled());
  const [bgmVolume, setBgmVolume] = useState(() => metroAudio.getBgmVolume());

  const handleToggleBgm = (enabled: boolean) => {
    setBgmEnabled(enabled);
    metroAudio.setBgmEnabled(enabled);
  };

  const handleBgmVolumeChange = (vol: number) => {
    setBgmVolume(vol);
    metroAudio.setBgmVolume(vol);
  };

  if (!isOpen) return null;

  const linesList: LineId[] = ['BL', 'R', 'G', 'O', 'BR', 'A', 'LB'];

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="relative flex flex-col w-full max-w-2xl max-h-[92vh] rounded-2xl border border-white/20 bg-[#101726] shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4 bg-[#141E33]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/20 border border-sky-400/40">
              {showTutorial ? (
                <BookOpen className="h-5 w-5 text-sky-400" />
              ) : (
                <Sliders className="h-5 w-5 text-sky-400" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-white tracking-wide">
                  {showTutorial ? '駕駛手冊與玩法說明' : '行車控制與系統設定'}
                </h3>
                <span className="text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-400/30 px-2 py-0.5 rounded-md">
                  遊戲暫停中
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {showTutorial
                  ? '捷運航天站完整駕駛指南、控制方案與儀表說明'
                  : '調整音訊音量、雙語播報、跳站模式與營運路線'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Help Question Mark Toggle Button */}
            <button
              type="button"
              onClick={() => setShowTutorial((v) => !v)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all active:scale-95 shadow-sm ${
                showTutorial
                  ? 'border-sky-400 bg-sky-500/30 text-sky-200'
                  : 'border-amber-400/40 bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
              }`}
              title="點擊查看完整玩法介紹與使用說明"
            >
              <HelpCircle className="h-4 w-4" />
              <span>{showTutorial ? '返回設定' : '玩法介紹 ❓'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {showTutorial ? (
            /* GAMEPLAY TUTORIAL & USER MANUAL */
            <div className="space-y-5 text-slate-200 text-xs sm:text-sm leading-relaxed">
              {/* Section 1: 駕駛操作 */}
              <div className="rounded-xl border border-sky-500/30 bg-[#0E1726] p-4.5 space-y-2.5">
                <h4 className="text-sm font-bold text-sky-300 flex items-center gap-2">
                  <Gauge className="h-4 w-4" />
                  1. 主控制器推杆與檔位操作
                </h4>
                <div className="space-y-1.5 text-slate-300 text-xs">
                  <p>
                    • <strong className="text-white">牽引加速 (P1 ~ P4)</strong>：推進檔位可增加動力電流，P4 為滿檔加速。最高行車時速限制為 <span className="text-amber-300 font-bold">500 km/h</span>。
                  </p>
                  <p>
                    • <strong className="text-white">惰行 (N)</strong>：切斷牽引動力，列車依靠慣性自由平穩滑行。
                  </p>
                  <p>
                    • <strong className="text-white">常用煞車 (B1 ~ B7)</strong>：提供電磁阻尼與氣軔制動，檔位越高煞車減速度越強。
                  </p>
                  <p>
                    • <strong className="text-red-400">緊急煞車 (EB / Space)</strong>：觸發最大安全急煞（-300 km/h/s）。進站距月台小於 10m 且時速大於 100 km/h 時將自動強制觸發防護。
                  </p>
                  <p>
                    • <strong className="text-sky-300">ATO 自動駕駛</strong>：自動精準控速巡航，停靠月台後切換為待機，開關門完成後自動加速出發。
                  </p>
                  <p>
                    • <strong className="text-emerald-300">CRUISE 定速巡航</strong>：車速高於 5 km/h 時可隨時鎖定當前時速。
                  </p>
                </div>
              </div>

              {/* Section 2: 月台對位與開關門 */}
              <div className="rounded-xl border border-amber-500/30 bg-[#0E1726] p-4.5 space-y-2.5">
                <h4 className="text-sm font-bold text-amber-300 flex items-center gap-2">
                  <DoorOpen className="h-4 w-4" />
                  2. 車站對位停靠與車門防呆安全
                </h4>
                <div className="space-y-1.5 text-slate-300 text-xs">
                  <p>
                    • <strong className="text-white">行車防呆鎖定</strong>：車速大於 1 km/h 時，車門處於安全互鎖狀態，無法開啟。
                  </p>
                  <p>
                    • <strong className="text-white">正確側開門</strong>：停靠各站前請注意廣播與月台位置。點擊開左門 (Q) 或開右門 (E)。若開錯側將受到扣分警告！
                  </p>
                  <p>
                    • <strong className="text-white">精準停靠</strong>：停靠誤差 ≤ 20 cm 可達成「精準停靠」榮譽並獲取最高評分。
                  </p>
                  <p>
                    • <strong className="text-white">關門警示 (C / ZL+ZR)</strong>：聽到關門提示蜂鳴音後，請按下「關門」確保旅客安全。
                  </p>
                </div>
              </div>

              {/* Section 3: 控制方案 */}
              <div className="rounded-xl border border-emerald-500/30 bg-[#0E1726] p-4.5 space-y-2.5">
                <h4 className="text-sm font-bold text-emerald-300 flex items-center gap-2">
                  <Gamepad2 className="h-4 w-4" />
                  3. 三種控制模式方案
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
                  <div className="rounded-lg bg-black/40 p-3 border border-white/10 space-y-1">
                    <span className="font-bold text-amber-300 flex items-center gap-1">
                      <Gamepad2 className="h-3.5 w-3.5" /> 手柄控制
                    </span>
                    <p className="text-slate-300">
                      • 十字鍵上/下：加檔/減檔<br />
                      • 十字鍵左/右：開左/右門<br />
                      • ZL / ZR 板機鍵：關閉車門<br />
                      • 搖桿任意方向（支援斜向）：自動跳轉虛擬選取框<br />
                      • B 鍵：選取並觸發當前按鈕
                    </p>
                  </div>

                  <div className="rounded-lg bg-black/40 p-3 border border-white/10 space-y-1">
                    <span className="font-bold text-sky-300 flex items-center gap-1">
                      <Keyboard className="h-3.5 w-3.5" /> 電腦鍵盤
                    </span>
                    <p className="text-slate-300">
                      • W / S：推杆檔位升降<br />
                      • X：推至 N 惰行<br />
                      • Space：緊急煞車 EB<br />
                      • Q / E：開啟左/右側車門<br />
                      • C：關閉車門<br />
                      • B：列車鳴笛 / L：車頭大燈<br />
                      • Tab：收合/展開下方操作台
                    </p>
                  </div>

                  <div className="rounded-lg bg-black/40 p-3 border border-white/10 space-y-1">
                    <span className="font-bold text-emerald-300 flex items-center gap-1">
                      <Smartphone className="h-3.5 w-3.5" /> 觸控螢幕
                    </span>
                    <p className="text-slate-300">
                      • 手機／平板橫屏專屬介面<br />
                      • 所有推杆、開關門按鈕、儀表均支援即時點擊觸控<br />
                      • CAM-01 / CAM-02 月台監視畫面支援即時監看
                    </p>
                  </div>
                </div>
              </div>

              {/* Section 4: 機廠與捷運幣 */}
              <div className="rounded-xl border border-purple-500/30 bg-[#0E1726] p-4.5 space-y-2.5">
                <h4 className="text-sm font-bold text-purple-300 flex items-center gap-2">
                  <Warehouse className="h-4 w-4" />
                  4. 列車調度機廠與捷運幣經濟
                </h4>
                <div className="space-y-1.5 text-slate-300 text-xs">
                  <p>
                    • <strong className="text-white">機廠 10 股道調度</strong>：停放 C301、C371、C381、機捷直達車等 10 款電聯車，每款售價 250 捷運幣。
                  </p>
                  <p>
                    • <strong className="text-white">專屬車身與車門塗裝</strong>：每輛列車擁有專屬車體與車門調色盤（每款 50 捷運幣）。
                  </p>
                  <p>
                    • <strong className="text-white">停靠與過站工資</strong>：每站成功停靠獲得工資 <span className="text-amber-300 font-bold">+30 捷運幣</span>；若選擇跳站過站不停，薪資減半獲得 <span className="text-amber-300 font-bold">+15 捷運幣</span>。捷運幣最高上限為 <span className="text-emerald-400 font-bold">80,000 幣</span>。初始資金 1,500 幣。
                  </p>
                  <p>
                    • <strong className="text-white">燃油與車況保養費</strong>：當油量剩餘 80% 時需支付 30 幣；剩餘 60% 時支付 70 幣；低於 30% 時支付 200 幣。休旅/工務車輛則在各階段基礎上額外加收 50 幣。
                  </p>
                </div>
              </div>

              {/* Section 5: 月台端牆門與 80 公尺進站警示燈 */}
              <div className="rounded-xl border border-rose-500/30 bg-[#0E1726] p-4.5 space-y-2.5">
                <h4 className="text-sm font-bold text-rose-300 flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4" />
                  5. 80 公尺進站警示燈號與月台端牆門系統
                </h4>
                <div className="space-y-1.5 text-slate-300 text-xs">
                  <p>
                    • <strong className="text-amber-300">80 公尺雙色進站警示燈</strong>：當列車接近月台距離 ≤ 80 公尺時開始亮燈：
                    <br />- 若判定為<span className="text-amber-400 font-bold">「跳站／過站不停」</span>：<strong className="text-amber-300">黃燈常亮 (Solid Amber)</strong>。
                    <br />- 若判定為<span className="text-rose-400 font-bold">「每站皆停」</span>：<strong className="text-rose-400">紅燈常亮 (Solid Red)</strong>。
                    <br />- 關門階段時紅燈同步閃爍；離站距離超過 80 公尺後燈號自動熄滅。
                  </p>
                  <p>
                    • <strong className="text-sky-300">端牆安全門與動態車號密碼鎖</strong>：設於月台前端，密碼動態對應目前駕駛列車車號（如駕駛 2000 型即為 <code className="text-amber-300 bg-black/40 px-1 rounded">2000</code>）。停妥後輸入正確車號即可旋轉開啟 90°，站出執行行車專員指差確認。
                  </p>
                  <p>
                    • <strong className="text-emerald-400">三色安全迴路指示燈</strong>：
                    <br />- 【安全迴路燈】：列車與月台門皆完全鎖定無異常亮綠燈；任一扇未鎖亮紅燈。
                    <br />- 【月台門燈】：月台門全閉亮綠燈，開啟或過站不停時閃黃燈。
                    <br />- 【車廂門燈】：列車車門全閉亮綠燈，開啟或動作中閃黃燈。
                  </p>
                  <p>
                    • <strong className="text-amber-400">24 顆月台門運轉測試箱</strong>：關閉時上方 12 顆全亮綠燈；開啟時下方 12 顆全亮紅燈；跳站過站時 24 顆同步閃黃燈。
                  </p>
                </div>
              </div>

              {/* Section 6: 即時多分割 42 吋月台 CCTV 電視 */}
              <div className="rounded-xl border border-sky-500/30 bg-[#0E1726] p-4.5 space-y-2.5">
                <h4 className="text-sm font-bold text-sky-300 flex items-center gap-2">
                  <Tv className="h-4 w-4" />
                  6. 42 吋即時多分割月台駕駛 CCTV 螢幕
                </h4>
                <div className="space-y-1.5 text-slate-300 text-xs">
                  <p>
                    • <strong className="text-white">動態客流與車門即時畫面</strong>：懸掛於月台端部，非靜態文字！即時顯示車門滑動開閉、旅客依序上下車走動與月台間隙安全。
                  </p>
                  <p>
                    • <strong className="text-white">CAM-01 至 CAM-04 四分割</strong>：包含車門防夾間隙監視、月台候車客流、端牆門安全鎖定與前方出發閉塞號誌。
                  </p>
                </div>
              </div>

              {/* Section 7: 逼真分散天際雲層、陽光聖光束與空靈天魚 */}
              <div className="rounded-xl border border-cyan-500/30 bg-[#0E1726] p-4.5 space-y-2.5">
                <h4 className="text-sm font-bold text-cyan-300 flex items-center gap-2">
                  <Compass className="h-4 w-4" />
                  7. 高架路段自然分散雲層、聖光束與空靈天魚
                </h4>
                <div className="space-y-1.5 text-slate-300 text-xs">
                  <p>
                    • <strong className="text-white">現實世界不規則分散雲</strong>：採用多層自然碎卷雲與透光雲層，呈現非卡通、細緻分散的天空光澤。
                  </p>
                  <p>
                    • <strong className="text-white">丁達爾光束（God Rays）</strong>：陽光自分散雲層間隙傾瀉灑下，形成光芒灑落高架軌道與城市之壯麗視覺。
                  </p>
                  <p>
                    • <strong className="text-white">空靈天魚翱翔</strong>：在高架天際雲層與聖光束間，有空靈半透明天魚悠游翱翔，擺動魚尾隨風遊弋。
                  </p>
                </div>
              </div>

              {/* Section 8: 隱藏機關與駕駛稱號歸零 */}
              <div className="rounded-xl border border-amber-500/30 bg-[#0E1726] p-4.5 space-y-2.5">
                <h4 className="text-sm font-bold text-amber-300 flex items-center gap-2">
                  <Zap className="h-4 w-4" />
                  8. 駕駛職稱時效、手動歸零與神秘彩蛋機關
                </h4>
                <div className="space-y-1.5 text-slate-300 text-xs">
                  <p>
                    • <strong className="text-white">稱號時效（2.5 小時）</strong>：考試獲得之職稱與金鑰時效為 2.5 小時，逾期或點擊「重新歸零」可重置駕駛資格。
                  </p>
                  <p>
                    • <strong className="text-white">神秘機關彩蛋</strong>：在無稱號或登出狀態下，1.5 秒內「連點 3 次開始開車」，即可繞過未考駕駛彈窗並解鎖專屬鑰匙輸入欄，輸入神秘指令碼可領取專屬福利！
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* STANDARD SETTINGS CONTROLS */
            <>
              {/* Group 1: 音效與主音量設定 */}
              <div className="space-y-4 rounded-xl border border-white/10 bg-[#0E1524] p-5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                  <Volume2 className="h-4 w-4 text-sky-400" />
                  音效與音量控制 (Audio & Volume)
                </h4>

                {/* Master Volume Slider */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                      {volume <= 0 ? (
                        <VolumeX className="h-4 w-4 text-slate-400" />
                      ) : volume < 0.5 ? (
                        <Volume1 className="h-4 w-4 text-sky-400" />
                      ) : (
                        <Volume2 className="h-4 w-4 text-sky-400" />
                      )}
                      遊戲主音量
                    </span>
                    <span className="font-mono-tabular text-xs font-bold text-sky-300">
                      {Math.round(volume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={volume}
                    onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                    className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-[#0070BD]"
                  />
                </div>

                {/* Theme BGM (純音樂電音 + Beat 風格) Controls */}
                <div className="rounded-lg bg-[#141C2E] p-3.5 border border-white/5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400">
                        <Music className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white flex items-center gap-1.5">
                          主題曲電音（純音樂 Beat）
                          <span className="text-[10px] text-indigo-300 font-mono bg-indigo-500/20 px-1.5 py-0.5 rounded">
                            ELECTRONIC BGM
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400">
                          125 BPM 4-on-the-floor 賽博電音節奏（無歌詞純音樂）
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleBgm(!bgmEnabled)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                        bgmEnabled ? 'bg-indigo-600' : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          bgmEnabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  {bgmEnabled && (
                    <div className="space-y-1.5 pt-1 border-t border-white/5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-300 font-medium">主題曲獨立音量</span>
                        <span className="font-mono-tabular font-bold text-indigo-300">
                          {Math.round(bgmVolume * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.01"
                        value={bgmVolume}
                        onChange={(e) => handleBgmVolumeChange(parseFloat(e.target.value))}
                        className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                      />
                    </div>
                  )}
                </div>

                {/* Sound & Speech Switches */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="flex items-center justify-between rounded-lg bg-[#141C2E] p-3 border border-white/5">
                    <div>
                      <div className="text-xs font-bold text-white">列車運行音效</div>
                      <div className="text-[10px] text-slate-400">馬達牽引、軌道接縫、氣軔音</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleSound(!soundEnabled)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                        soundEnabled ? 'bg-[#0070BD]' : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          soundEnabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center justify-between rounded-lg bg-[#141C2E] p-3 border border-white/5">
                    <div>
                      <div className="text-xs font-bold text-white">進站語音播報</div>
                      <div className="text-[10px] text-slate-400">雙語報站、轉乘提示音</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleSpeech(!speechEnabled)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                        speechEnabled ? 'bg-[#0070BD]' : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          speechEnabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>

              {/* Group 2: 跳站與進站停靠模式 */}
              <div className="space-y-4 rounded-xl border border-white/10 bg-[#0E1524] p-5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                  <FastForward className="h-4 w-4 text-amber-400" />
                  停靠與跳站模式 (Station Stop Modes)
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSkipModeChange('ALL_STOP')}
                    className={`flex flex-col text-left p-3 rounded-xl border transition-all ${
                      skipMode === 'ALL_STOP'
                        ? 'border-sky-400 bg-sky-500/20 text-white'
                        : 'border-white/10 bg-[#141C2E] text-slate-300 hover:bg-[#1C263D]'
                    }`}
                  >
                    <span className="text-xs font-bold">各站皆停</span>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      標準營運，每站均減速停靠
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSkipModeChange('SKIP_ALL')}
                    className={`flex flex-col text-left p-3 rounded-xl border transition-all ${
                      skipMode === 'SKIP_ALL'
                        ? 'border-amber-400 bg-amber-500/20 text-white'
                        : 'border-white/10 bg-[#141C2E] text-slate-300 hover:bg-[#1C263D]'
                    }`}
                  >
                    <span className="text-xs font-bold">各站皆跳過</span>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      全線直達，高速過站不停
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSkipModeChange('ASK_EACH')}
                    className={`flex flex-col text-left p-3 rounded-xl border transition-all ${
                      skipMode === 'ASK_EACH'
                        ? 'border-emerald-400 bg-emerald-500/20 text-white'
                        : 'border-white/10 bg-[#141C2E] text-slate-300 hover:bg-[#1C263D]'
                    }`}
                  >
                    <span className="text-xs font-bold">選擇是否跳站</span>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      每站 500m 前彈窗調度確認
                    </span>
                  </button>
                </div>
              </div>

              {/* Group 3: 營運路線切換 */}
              <div className="space-y-4 rounded-xl border border-white/10 bg-[#0E1524] p-5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                  <Compass className="h-4 w-4 text-emerald-400" />
                  切換營運路線 (Switch Active Metro Line)
                </h4>

                <div className="space-y-2">
                  {linesList.map((id) => {
                    const line = TAIPEI_METRO_LINES[id];
                    const isSelected = line.id === currentLineId;
                    return (
                      <div
                        key={id}
                        className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                          isSelected
                            ? 'border-sky-400/80 bg-sky-950/40'
                            : 'border-white/10 bg-[#141C2E]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="inline-block h-3.5 w-3.5 rounded-full"
                            style={{ backgroundColor: line.color }}
                          />
                          <div>
                            <div className="text-xs font-bold text-white flex items-center gap-1.5">
                              {line.nameZh}
                              <span className="text-[10px] text-slate-400 font-mono-tabular">
                                ({line.id})
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {line.nameEn} · 共 {line.stations.length} 站
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectRoute(id, 'reverse')}
                            className="px-2.5 py-1.5 rounded-lg border border-white/15 bg-slate-800 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 active:scale-95"
                          >
                            往 {line.reverseTerminalZh}
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectRoute(id, 'forward')}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-white transition-all hover:brightness-110 active:scale-95 shadow-sm"
                            style={{ backgroundColor: line.color }}
                          >
                            往 {line.forwardTerminalZh}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Group 4: 離線單機版下載與完整原始碼專區 */}
              <div className="space-y-3 rounded-xl border border-sky-400/30 bg-sky-950/20 p-5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-sky-300 flex items-center gap-2">
                  <Download className="h-4 w-4 text-sky-400" />
                  離線單機 HTML 版下載 (Standalone Offline HTML Export)
                </h4>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  將整個 3D 模擬器（包含 Three.js 引擎、程序化 Web Audio 擬真音效、5 條捷運路網與 10 輛列車車隊）打包為單一 HTML 檔案。下載後無須網路連線與安裝任何軟體，直接以瀏覽器雙擊即可離線永久遊玩。
                </p>
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <a
                    href="/taipei_metro_offline.html"
                    download="捷運航天站_離線單檔版.html"
                    className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-sky-500 active:scale-95 shadow transition-all"
                  >
                    <Download className="h-4 w-4" />
                    <span>💾 下載單機離線版 (.html)</span>
                  </a>
                  <a
                    href="/download.html"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-[#162032] px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-[#1E2C44] active:scale-95 transition-all"
                  >
                    <span>📦 原始碼下載中心</span>
                  </a>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-white/10 px-6 py-4 bg-[#141E33]">
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onOpenAchievements}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/25 active:scale-95 transition-all"
            >
              <Trophy className="h-4 w-4" />
              <span>成就獎盃</span>
            </button>

            <a
              href="/taipei_metro_offline.html"
              download="捷運航天站_離線單檔版.html"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-300 hover:bg-sky-500/25 active:scale-95 transition-all"
              title="下載單檔離線版"
            >
              <Download className="h-4 w-4 text-sky-400" />
              <span>下載離線版</span>
            </a>

            <button
              type="button"
              onClick={onReturnToTitle}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#1E273A] px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-[#253149] active:scale-95 transition-all"
            >
              <Home className="h-4 w-4" />
              <span>返回主頁面</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[#0070BD] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#0284C7] active:scale-95 transition-all shadow-md w-full sm:w-auto"
          >
            <Play className="h-3.5 w-3.5 fill-white" />
            <span>繼續開車</span>
          </button>
        </div>
      </div>
    </div>
  );
};
