import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  DollarSign,
  FastForward,
  Gauge,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { ActiveRoute } from '../data/taipeiMetroData';
import {
  buyAndApplyColor,
  buySkipMode,
  buyTrain,
  COLOR_PALETTE,
  ColorOptionDef,
  getActiveTrainColors,
  PlayerFleetState,
  TRAIN_FLEET,
  TrainModelDef,
} from '../sim/economy';
import { MetroCoinIcon } from './MetroCoinIcon';
import { Depot3DCanvas } from './Depot3DCanvas';

interface DepotYardScreenProps {
  route: ActiveRoute;
  fleetState: PlayerFleetState;
  onUpdateFleetState: (next: PlayerFleetState) => void;
  onConfirmDepart: (selectedTrainId: string, fromDepot?: boolean) => void;
  onBackToRouteSelect: () => void;
  onShowToast: (msg: string, variant?: 'info' | 'warning' | 'success') => void;
}

export const DepotYardScreen: React.FC<DepotYardScreenProps> = ({
  route,
  fleetState,
  onUpdateFleetState,
  onConfirmDepart,
  onBackToRouteSelect,
  onShowToast,
}) => {
  const [selectedTrainId, setSelectedTrainId] = useState<string>(
    fleetState.selectedTrainId || TRAIN_FLEET[0].id
  );
  const [colorTab, setColorTab] = useState<'body' | 'door'>('body');
  const [isDeparting, setIsDeparting] = useState<boolean>(false);
  const [showPreDepartNotice, setShowPreDepartNotice] = useState<boolean>(false);

  const selectedTrain =
    TRAIN_FLEET.find((t) => t.id === selectedTrainId) ?? TRAIN_FLEET[0];
  const isOwned = fleetState.ownedTrainIds.includes(selectedTrain.id);

  // 當前列車自訂色彩
  const carColors = fleetState.activeColors[selectedTrain.id] ?? {
    bodyHex: selectedTrain.defaultBodyColor,
    doorHex: selectedTrain.defaultDoorColor,
  };

  const ownedColorsList =
    colorTab === 'body'
      ? fleetState.ownedBodyColors[selectedTrain.id] ?? []
      : fleetState.ownedDoorColors[selectedTrain.id] ?? [];

  const handleSelectTrain = (train: TrainModelDef) => {
    setSelectedTrainId(train.id);
    if (fleetState.ownedTrainIds.includes(train.id)) {
      onUpdateFleetState({
        ...fleetState,
        selectedTrainId: train.id,
      });
    }
  };

  const handleBuyTrainClick = () => {
    const res = buyTrain(fleetState, selectedTrain.id);
    if (res.success) {
      onUpdateFleetState(res.next);
      onShowToast(res.message, 'success');
    } else {
      onShowToast(res.message, 'warning');
    }
  };

  const handleSelectColorOption = (colorDef: ColorOptionDef) => {
    if (!isOwned) {
      onShowToast('請先購買並入列該列車後，再進行車身塗裝改裝！', 'warning');
      return;
    }
    const res = buyAndApplyColor(fleetState, selectedTrain.id, colorTab, colorDef);
    if (res.success) {
      onUpdateFleetState(res.next);
      onShowToast(res.message, 'success');
    } else {
      onShowToast(res.message, 'warning');
    }
  };

  const handleBuySkipModeClick = (mode: 'SKIP_ALL' | 'ASK_EACH') => {
    const res = buySkipMode(fleetState, mode);
    if (res.success) {
      onUpdateFleetState(res.next);
      onShowToast(res.message, 'success');
    } else {
      onShowToast(res.message, 'warning');
    }
  };

  return (
    <div className="flex h-full w-full flex-col justify-between overflow-y-auto bg-[#090D15] p-4 sm:p-6 text-slate-100">
      {/* Top Header Bar */}
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between border-b border-white/10 pb-4">
        <button
          type="button"
          onClick={onBackToRouteSelect}
          className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#141B28] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-[#1E273A] active:scale-95 transition-all"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>重選路線</span>
        </button>

        <div className="text-center">
          <div className="flex items-center justify-center gap-2">
            <span
              className="inline-block h-3.5 w-3.5 rounded-sm"
              style={{ backgroundColor: route.lineColor }}
            />
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-wide">
              列車調度機廠 · 10 股道檢修車庫
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            即將從機廠出庫整備：{route.lineNameZh}（往 {route.destinationZh}）
          </p>
        </div>

        {/* Metro Coin Balance Header Display */}
        <div className="flex items-center gap-2 rounded-xl border border-amber-400/40 bg-[#161A24] px-4 py-2 shadow-lg">
          <MetroCoinIcon className="h-6 w-6" />
          <div className="flex flex-col text-right">
            <span className="text-[10px] font-semibold text-amber-300/80">捷運幣持有額</span>
            <span className="font-mono-tabular text-base font-bold text-amber-300">
              {fleetState.coins} 🪙
            </span>
          </div>
        </div>
      </div>

      {/* Main Yard Bay Grid */}
      <div className="mx-auto my-4 grid w-full max-w-7xl grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column (4 cols): Train Fleet Carousel / List */}
        <div className="lg:col-span-4 flex flex-col gap-2 max-h-[72vh] overflow-y-auto pr-1">
          <div className="flex items-center justify-between text-xs text-slate-400 px-1 mb-1">
            <span>機廠整備股道 (共 {TRAIN_FLEET.length} 輛列車)</span>
            <span>售價：250 幣 / 輛（首發與三鶯專屬免費）</span>
          </div>

          {TRAIN_FLEET.map((train, idx) => {
            const owned = fleetState.ownedTrainIds.includes(train.id);
            const selected = train.id === selectedTrainId;
            const thisCarColors = fleetState.activeColors[train.id] ?? {
              bodyHex: train.defaultBodyColor,
              doorHex: train.defaultDoorColor,
            };

            return (
              <div
                key={train.id}
                onClick={() => handleSelectTrain(train)}
                className={`relative flex items-center justify-between rounded-xl border p-3 cursor-pointer transition-all ${
                  selected
                    ? 'border-sky-400/80 bg-[#142036] shadow-lg ring-1 ring-sky-400/50'
                    : 'border-white/10 bg-[#101622] hover:bg-[#161F30]'
                }`}
              >
                <div className="flex items-center gap-3">
                  {/* Train mini icon indicator */}
                  <div
                    className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/20 overflow-hidden shadow-inner"
                    style={{ backgroundColor: thisCarColors.bodyHex }}
                  >
                    <div
                      className="absolute inset-y-1 w-2 rounded-sm shadow-sm"
                      style={{ backgroundColor: thisCarColors.doorHex }}
                    />
                    <span className="text-[9px] font-mono-tabular font-bold text-slate-900 bg-white/75 px-0.5 rounded z-10">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>

                  <div className="flex flex-col">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs sm:text-sm font-bold text-white truncate max-w-[150px]">{train.nameZh}</span>
                      {train.id === 'train_bt_innovia' ? (
                        <span className="rounded bg-amber-500/25 border border-amber-400/50 px-1 py-0.2 text-[9px] font-bold text-amber-200 shrink-0">
                          文湖專屬
                        </span>
                      ) : train.id === 'train_lb_hitachi' ? (
                        <span className="rounded bg-sky-500/25 border border-sky-400/50 px-1 py-0.2 text-[9px] font-bold text-sky-200 shrink-0">
                          三鶯首選
                        </span>
                      ) : train.price === 0 ? (
                        <span className="rounded bg-sky-500/20 px-1 py-0.2 text-[9px] font-bold text-sky-300 shrink-0">
                          首發
                        </span>
                      ) : null}
                    </div>
                    <span className="text-[10px] text-slate-400 truncate max-w-[160px]">
                      {train.tractionRating}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {owned ? (
                    <span className="flex items-center gap-0.5 rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[11px] font-bold text-emerald-300 border border-emerald-500/40">
                      <Check className="h-3 w-3" />
                      已擁有
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-bold text-amber-300 border border-amber-500/40">
                      <MetroCoinIcon className="h-3 w-3" />
                      250 幣
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Column (8 cols): 3D Depot Warehouse Scene & Color Customization */}
        <div className="lg:col-span-8 flex flex-col justify-between rounded-2xl border border-white/15 bg-[#121926] p-5 shadow-2xl">
          <div className="space-y-4">
            {/* Selected Train Header Showcase & Depart Action */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg sm:text-xl font-bold text-white">{selectedTrain.nameZh}</h3>
                  <span className="rounded-md border border-white/20 bg-black/40 px-2 py-0.5 font-mono-tabular text-xs font-bold text-slate-300">
                    編組：{selectedTrain.code} (12節車廂)
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1 max-w-xl leading-relaxed">
                  {selectedTrain.description}
                </p>
              </div>

              {/* Action Buttons: Buy or Depart */}
              <div>
                {isOwned ? (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateFleetState({ ...fleetState, selectedTrainId: selectedTrain.id });
                      setShowPreDepartNotice(true);
                    }}
                    className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg transition-transform hover:scale-[1.02] active:scale-95 hover:brightness-110"
                  >
                    <Play className="h-4 w-4 fill-white" />
                    <span>駕駛出庫出發</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleBuyTrainClick}
                    className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-600 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg transition-transform hover:scale-[1.02] active:scale-95"
                  >
                    <MetroCoinIcon className="h-4 w-4" />
                    <span>花費 250 捷運幣入列</span>
                  </button>
                )}
              </div>
            </div>

            {/* 3D Interactive Warehouse & 10-Track Depot Scene */}
            <div className="relative">
              <Depot3DCanvas
                selectedTrainId={selectedTrain.id}
                fleetState={fleetState}
                onSelectTrain={handleSelectTrain}
                isDeparting={isDeparting}
                onDepartureComplete={() => onConfirmDepart(selectedTrain.id)}
              />
            </div>

            {/* 10-Track Switcher Quick Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
              {TRAIN_FLEET.map((tr, idx) => {
                const isSel = tr.id === selectedTrain.id;
                const isTrOwned = fleetState.ownedTrainIds.includes(tr.id);
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => handleSelectTrain(tr)}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                      isSel
                        ? 'bg-[#0070BD] text-white shadow-md ring-1 ring-sky-300'
                        : isTrOwned
                          ? 'bg-[#182234] text-slate-200 hover:bg-[#202D45]'
                          : 'bg-[#121926] text-slate-400 hover:bg-[#1A2335]'
                    }`}
                  >
                    <span>股道 0{idx + 1}</span>
                    <span className="text-[10px] opacity-75 font-mono">({tr.code})</span>
                  </button>
                );
              })}
            </div>

            {/* Exclusive Color Customization Shop (50 幣 / 色，每台車專屬) */}
            <div className="rounded-xl border border-white/10 bg-[#0D1320] p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  <span className="text-xs font-bold text-white">列車專屬客製化塗裝工作台</span>
                  <span className="text-[10px] text-amber-300/80">（每台車專屬，定價 50 幣）</span>
                </div>

                {/* Tabs: 車架顏色 vs 車門顏色 */}
                <div className="flex items-center rounded-lg border border-white/15 bg-black/40 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setColorTab('body')}
                    className={`rounded-md px-3 py-1 font-bold transition-all ${
                      colorTab === 'body'
                        ? 'bg-sky-500 text-white shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    車架顏色 ({carColors.bodyHex})
                  </button>
                  <button
                    type="button"
                    onClick={() => setColorTab('door')}
                    className={`rounded-md px-3 py-1 font-bold transition-all ${
                      colorTab === 'door'
                        ? 'bg-sky-500 text-white shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    車門顏色 ({carColors.doorHex})
                  </button>
                </div>
              </div>

              {/* Color Swatch Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {COLOR_PALETTE.map((color) => {
                  const alreadyOwned = ownedColorsList.includes(color.id);
                  const isCurrentActive =
                    colorTab === 'body'
                      ? carColors.bodyHex === color.hex
                      : carColors.doorHex === color.hex;

                  return (
                    <button
                      key={color.id}
                      type="button"
                      onClick={() => handleSelectColorOption(color)}
                      className={`relative flex items-center gap-2 rounded-xl border p-2 text-left transition-all ${
                        isCurrentActive
                          ? 'border-amber-400 bg-amber-500/20 shadow-md ring-1 ring-amber-400/60'
                          : alreadyOwned
                            ? 'border-white/20 bg-[#161F30] hover:bg-[#1E2940]'
                            : 'border-white/10 bg-[#101622] hover:bg-[#172030]'
                      }`}
                    >
                      <span
                        className="h-5 w-5 shrink-0 rounded-full border border-white/30 shadow-sm"
                        style={{ backgroundColor: color.hex }}
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="text-[11px] font-bold text-white truncate">{color.nameZh}</span>
                        <span className="text-[10px] text-slate-400">
                          {isCurrentActive
                            ? '✓ 套用中'
                            : alreadyOwned
                              ? '已解鎖'
                              : '50 捷運幣'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Skip Mode Unlock Station */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0E1524] p-3.5">
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <FastForward className="h-3.5 w-3.5 text-amber-400" />
                    各站皆跳過 (過站不停)
                  </div>
                  <div className="text-[10px] text-slate-400">定價 450 捷運幣 · 解鎖直達營運</div>
                </div>
                {fleetState.unlockedSkipModes.SKIP_ALL ? (
                  <span className="rounded-md bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300 border border-emerald-500/40">
                    已解鎖
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleBuySkipModeClick('SKIP_ALL')}
                    className="flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 active:scale-95 transition-all shadow"
                  >
                    <MetroCoinIcon className="h-3.5 w-3.5" />
                    450 幣
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0E1524] p-3.5">
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <FastForward className="h-3.5 w-3.5 text-emerald-400" />
                    選擇是否跳站 (500m 提示)
                  </div>
                  <div className="text-[10px] text-slate-400">定價 600 捷運幣 · 彈窗調度確認</div>
                </div>
                {fleetState.unlockedSkipModes.ASK_EACH ? (
                  <span className="rounded-md bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300 border border-emerald-500/40">
                    已解鎖
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleBuySkipModeClick('ASK_EACH')}
                    className="flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 active:scale-95 transition-all shadow"
                  >
                    <MetroCoinIcon className="h-3.5 w-3.5" />
                    600 幣
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Info */}
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between border-t border-white/10 pt-3 text-[11px] text-slate-500">
        <span>機廠檢修車庫 · 10 股道整備對接系統 · 塗裝即時連鎖 12 節車廂</span>
        <span>停靠各站載客每次 +10 捷運幣</span>
      </div>

      {/* Pre-Departure Safety Briefing Notice Modal (行前安全檢核通知) */}
      {showPreDepartNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-lg rounded-2xl border border-sky-400/40 bg-[#0F1728] p-6 shadow-2xl text-slate-100">
            <div className="flex items-center gap-3 border-b border-white/10 pb-4 mb-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/20 border border-sky-400/40">
                <ShieldCheck className="h-6 w-6 text-sky-400" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-white">
                  機廠出庫 · 行前安全檢核確認通知
                </h3>
                <p className="text-xs text-sky-300">
                  列車編組：{selectedTrain.code}（{selectedTrain.nameZh} · 12 節車廂）
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs leading-relaxed text-slate-300 bg-[#090D15] rounded-xl p-4 border border-white/10">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                <div>
                  <span className="font-bold text-white">軔機煞車氣壓檢測：</span>
                  主風缸氣壓正常維持在 750 ~ 850 kPa，緊急煞車閥制動靈敏。
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                <div>
                  <span className="font-bold text-white">牽引動力與集電靴：</span>
                  第三軌 DC 750V 供電正常，油量/能源充足 100%，機件耐久度良好。
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                <div>
                  <span className="font-bold text-white">機廠道岔與出庫號誌：</span>
                  車庫門已捲起升頂，前方出口號誌燈顯示常綠（🟢 進行）。
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                <div>
                  <span className="font-bold text-amber-300">手動駕駛出庫指引：</span>
                  確認後將立即進入駕駛室（車庫位置 -260m），請手動推進 P1~P4 檔位親自駕駛駛出車庫，沿引導軌道匯流進入主線第一站（0m）。
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowPreDepartNotice(false)}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:bg-white/10 active:scale-95 transition-all"
              >
                返回車庫調整
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPreDepartNotice(false);
                  onConfirmDepart(selectedTrain.id, true);
                }}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-6 py-2.5 text-xs font-bold text-white shadow-lg transition-all hover:scale-[1.02] active:scale-95"
              >
                <Play className="h-4 w-4 fill-white" />
                <span>同意檢核 · 親自駕駛出庫</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
