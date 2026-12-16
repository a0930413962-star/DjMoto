import { LineId, RouteStationInstance } from '../data/taipeiMetroData';

/**
 * ============================================================================
 * 【自訂音樂填寫區 — 請將您找到的音樂網址或路徑填入下方引號 '' 中】
 * 支援格式：.mp3 / .wav / .ogg 網址、public 資料夾路徑（如 '/audio/arrival.mp3'）或 Base64
 * ============================================================================
 */
export const CUSTOM_AUDIO_SLOTS = {
  // 1. 【進站音樂】請將各路線進站音樂網址或路徑（例如 '/audio/bl_arrival.mp3'）填入 '' 中
  arrivalMusicByLine: {
    BL: '', // 板南線 進站音樂：請填在 '' 內
    R: '',  // 淡水信義線 進站音樂：請填在 '' 內
    G: '',  // 松山新店線 進站音樂：請填在 '' 內
    O: '',  // 中和新蘆線 進站音樂：請填在 '' 內
    A: '',  // 桃園機場捷運 進站音樂：請填在 '' 內
    LB: '', // 新北三鶯線 進站音樂：請填在 '' 內
    BR: '', // 台北文湖線 進站音樂：請填在 '' 內
  } as Record<LineId, string>,

  // 2. 【轉乘提示音】請將各路線轉乘提示音網址或路徑填入 '' 中
  transferPromptByLine: {
    BL: '', // 板南線 轉乘提示音：請填在 '' 內
    R: '',  // 淡水信義線 轉乘提示音：請填在 '' 內
    G: '',  // 松山新店線 轉乘提示音：請填在 '' 內
    O: '',  // 中和新蘆線 轉乘提示音：請填在 '' 內
    A: '',  // 桃園機場捷運 轉乘提示音：請填在 '' 內
    LB: '', // 新北三鶯線 轉乘提示音：請填在 '' 內
    BR: '', // 台北文湖線 轉乘提示音：請填在 '' 內
  } as Record<LineId, string>,

  // 3. 【關門指示音】請將各路線關門指示音網址或路徑填入 '' 中
  doorClosingByLine: {
    BL: '', // 板南線 關門指示音：請填在 '' 內
    R: '',  // 淡水信義線 關門指示音：請填在 '' 內
    G: '',  // 松山新店線 關門指示音：請填在 '' 內
    O: '',  // 中和新蘆線 關門指示音：請填在 '' 內
    A: '',  // 桃園機場捷運 關門指示音：請填在 '' 內
    LB: '', // 新北三鶯線 關門指示音：請填在 '' 內
    BR: '', // 台北文湖線 關門指示音：請填在 '' 內
  } as Record<LineId, string>,
};

/**
 * Procedural Web Audio + Speech Synthesis engine for Taipei Metro Cab Simulator.
 */
class MetroAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private volume = 0.85;
  private lastJointMeters = 0;
  private beepIntervalId: number | null = null;
  private speechEnabled = true;
  private activeCustomAudio: HTMLAudioElement | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Electronic Beat Theme BGM state
  private bgmGain: GainNode | null = null;
  private bgmEnabled = true;
  private bgmVolume = 0.5;
  private bgmRunning = false;
  private bgmTimerId: number | null = null;
  private bgmStep = 0;
  private bgmNextTime = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const storedEnabled = localStorage.getItem('metro_bgm_enabled');
        if (storedEnabled !== null) this.bgmEnabled = storedEnabled === 'true';
        const storedVol = localStorage.getItem('metro_bgm_vol');
        if (storedVol !== null) this.bgmVolume = parseFloat(storedVol) || 0.5;
      } catch {}
    }
  }

  public ensureUnlocked(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume * 0.55;
      this.masterGain.connect(this.ctx.destination);

      // Dedicated BGM Gain channel
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = (!this.bgmEnabled || this.muted) ? 0 : this.bgmVolume * 0.38;
      this.bgmGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      const target = muted ? 0 : this.volume * 0.55;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
    }
    if (this.bgmGain && this.ctx) {
      const bgmTarget = (!this.bgmEnabled || muted) ? 0 : this.bgmVolume * 0.38;
      this.bgmGain.gain.setTargetAtTime(bgmTarget, this.ctx.currentTime, 0.04);
    }
    if (muted && this.activeCustomAudio) {
      this.activeCustomAudio.pause();
      this.activeCustomAudio.currentTime = 0;
    }
    if (muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      const target = this.muted ? 0 : this.volume * 0.55;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
    }
    if (this.activeCustomAudio) {
      this.activeCustomAudio.volume = this.volume;
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isSpeechEnabled(): boolean {
    return this.speechEnabled;
  }

  public setSpeechEnabled(enabled: boolean): void {
    this.speechEnabled = enabled;
    if (!enabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public updateRunningSound(speedKmh: number, _tractionEffort: number, positionMeters: number): void {
    if (!this.ctx || this.ctx.state !== 'running') return;

    // Gentle rail joint click every ~24 meters (zero harsh starting motor screech)
    if (speedKmh > 6 && Math.abs(positionMeters - this.lastJointMeters) >= 24) {
      this.lastJointMeters = positionMeters;
      this.playRailClick(Math.min(1, speedKmh / 120));
    }
  }

  private playRailClick(intensity: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.045);

    g.gain.setValueAtTime(0.06 * intensity, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playHorn(): void {
    const ctx = this.ensureUnlocked();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const freqs = [370, 493.88];
    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.04);
      g.gain.setValueAtTime(0.14, now + 0.36);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.55);
    });
  }

  public playBrakeHiss(heavy = false): void {
    const ctx = this.ensureUnlocked();
    if (!ctx || !this.masterGain || this.muted) return;
    const duration = heavy ? 0.36 : 0.18;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1900;

    const g = ctx.createGain();
    g.gain.value = heavy ? 0.16 : 0.07;

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start();
  }

  private playCustomAudioSlot(srcUrl: string): boolean {
    const trimmed = srcUrl.trim();
    if (!trimmed || this.muted || typeof Audio === 'undefined') {
      return false;
    }
    try {
      if (this.activeCustomAudio) {
        this.activeCustomAudio.pause();
        this.activeCustomAudio.currentTime = 0;
      }
      const audio = new Audio(trimmed);
      audio.volume = 0.75;
      this.activeCustomAudio = audio;
      void audio.play().catch(() => {
        // 避免瀏覽器自動播放限制或網址錯誤拋出未捕捉例外
      });
      return true;
    } catch {
      return false;
    }
  }

  private getAudioSlots(): typeof CUSTOM_AUDIO_SLOTS {
    if (typeof window !== 'undefined') {
      const winSlots = (window as unknown as { CUSTOM_AUDIO_SLOTS?: typeof CUSTOM_AUDIO_SLOTS })
        .CUSTOM_AUDIO_SLOTS;
      if (winSlots) return winSlots;
    }
    return CUSTOM_AUDIO_SLOTS;
  }

  /** 【進站音樂】依路線讀取 CUSTOM_AUDIO_SLOTS.arrivalMusicByLine */
  public playArrivalMusic(lineId: LineId = 'BL'): void {
    const targetUrl = (this.getAudioSlots().arrivalMusicByLine?.[lineId] ?? '').trim();
    if (!targetUrl) {
      // 進站音樂欄位目前為空，待使用者自行填入音樂網址或檔案路徑
      return;
    }
    this.playCustomAudioSlot(targetUrl);
  }

  /** 【轉乘提示音】依路線讀取 CUSTOM_AUDIO_SLOTS.transferPromptByLine */
  public playTransferChime(lineId: LineId = 'BL'): void {
    const targetUrl = (this.getAudioSlots().transferPromptByLine?.[lineId] ?? '').trim();
    if (!targetUrl) {
      // 轉乘提示音欄位目前為空，待使用者自行填入音樂網址或檔案路徑
      return;
    }
    this.playCustomAudioSlot(targetUrl);
  }

  /** 【關門指示音】依路線讀取 CUSTOM_AUDIO_SLOTS.doorClosingByLine */
  public playDoorClosingBeeps(_cycles = 4, lineId: LineId = 'BL'): void {
    this.stopDoorBeeps();
    const targetUrl = (this.getAudioSlots().doorClosingByLine?.[lineId] ?? '').trim();
    if (!targetUrl) {
      // 關門指示音欄位目前為空，待使用者自行填入音樂網址或檔案路徑
      return;
    }
    this.playCustomAudioSlot(targetUrl);
  }

  public stopDoorBeeps(): void {
    if (this.beepIntervalId !== null) {
      window.clearInterval(this.beepIntervalId);
      this.beepIntervalId = null;
    }
  }

  public playAtpAlarm(): void {
    const ctx = this.ensureUnlocked();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1180, now);
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playBuzzer(): void {
    const ctx = this.ensureUnlocked();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    
    // First high tone
    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(987.77, now); // B5
    g1.gain.setValueAtTime(0.08, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc1.connect(g1);
    g1.connect(this.masterGain);
    osc1.start(now);
    osc1.stop(now + 0.15);

    // Second confirmation chord
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1318.51, now + 0.14); // E6
    g2.gain.setValueAtTime(0.09, now + 0.14);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc2.connect(g2);
    g2.connect(this.masterGain);
    osc2.start(now + 0.14);
    osc2.stop(now + 0.33);
  }

  /**
   * 捷運離站警示音（經典真實捷運發車離站警示三音和弦 G5 -> E5 -> C5）
   */
  public playDepartureWarningChime(_lineId?: LineId): void {
    const ctx = this.ensureUnlocked();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;

    const notes = [
      { freq: 783.99, time: 0.00, dur: 0.22, vol: 0.11 }, // G5
      { freq: 659.25, time: 0.24, dur: 0.22, vol: 0.10 }, // E5
      { freq: 523.25, time: 0.48, dur: 0.45, vol: 0.13 }, // C5
    ];

    notes.forEach(({ freq, time, dur, vol }) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + time);
      g.gain.setValueAtTime(0.001, now + time);
      g.gain.linearRampToValueAtTime(vol, now + time + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + time + dur);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + time);
      osc.stop(now + time + dur + 0.02);
    });
  }

  /**
   * 月台門開啟瞬間解鎖氣壓與機械卡榫「喀」聲 (門開啟時發出較明顯的喀一聲)
   */
  public playDoorLatchClick(): void {
    const ctx = this.ensureUnlocked();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;

    // 1. Sharp mechanical transient click
    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(1800, now);
    osc1.frequency.exponentialRampToValueAtTime(320, now + 0.035);
    g1.gain.setValueAtTime(0.18, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc1.connect(g1);
    g1.connect(this.masterGain);
    osc1.start(now);
    osc1.stop(now + 0.042);

    // 2. Pneumatic pop "喀"
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(280, now + 0.012);
    osc2.frequency.exponentialRampToValueAtTime(65, now + 0.075);
    g2.gain.setValueAtTime(0.16, now + 0.012);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc2.connect(g2);
    g2.connect(this.masterGain);
    osc2.start(now + 0.012);
    osc2.stop(now + 0.085);
  }

  /**
   * 按鍵反饋：觸覺震動 (12ms) + 俐落機械按鈕點擊聲（軟體實體手感）
   */
  public playButtonClick(isHeavy = false): void {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(isHeavy ? [14, 8, 16] : 12);
      }
    } catch {}

    const ctx = this.ensureUnlocked();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isHeavy ? 420 : 680, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + (isHeavy ? 0.04 : 0.025));
    g.gain.setValueAtTime(isHeavy ? 0.07 : 0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.045 : 0.03));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (isHeavy ? 0.05 : 0.035));
  }

  /**
   * 起步與煞車微震反饋（觸覺微震 + 電機低頻低鳴）
   */
  public triggerTrainShudderFeedback(type: 'depart' | 'brake' | 'eb'): void {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        if (type === 'eb') {
          navigator.vibrate([40, 25, 40, 25, 60]);
        } else if (type === 'brake') {
          navigator.vibrate([16, 12, 18]);
        } else {
          navigator.vibrate([12, 10, 16]);
        }
      }
    } catch {}
  }

  // --- Electronic Beat BGM Theme Engine (純音樂電音 + Beat 風格主題曲) ---
  private getNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (!this.noiseBuffer) {
      const bufferSize = Math.floor(this.ctx.sampleRate * 1.5);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.noiseBuffer;
  }

  public setBgmVolume(vol: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
    try {
      localStorage.setItem('metro_bgm_vol', String(this.bgmVolume));
    } catch {}
    if (this.bgmGain && this.ctx) {
      const target = (!this.bgmEnabled || this.muted) ? 0 : this.bgmVolume * 0.38;
      this.bgmGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
    }
  }

  public getBgmVolume(): number {
    return this.bgmVolume;
  }

  public setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    try {
      localStorage.setItem('metro_bgm_enabled', enabled ? 'true' : 'false');
    } catch {}
    if (this.bgmGain && this.ctx) {
      const target = (!enabled || this.muted) ? 0 : this.bgmVolume * 0.38;
      this.bgmGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
    }
    if (enabled) {
      this.startBgm();
    } else {
      this.stopBgm();
    }
  }

  public isBgmEnabled(): boolean {
    return this.bgmEnabled;
  }

  public startBgm(): void {
    if (!this.bgmEnabled || this.bgmRunning) return;
    const ctx = this.ensureUnlocked();
    if (!ctx) return;
    this.bgmRunning = true;
    this.bgmStep = 0;
    this.bgmNextTime = ctx.currentTime + 0.08;
    this.runBgmScheduler();
  }

  public stopBgm(): void {
    this.bgmRunning = false;
    if (this.bgmTimerId !== null) {
      window.clearTimeout(this.bgmTimerId);
      this.bgmTimerId = null;
    }
  }

  private runBgmScheduler = (): void => {
    if (!this.bgmRunning || !this.bgmEnabled || !this.ctx || !this.bgmGain) return;
    const scheduleAheadTime = 0.16;
    const stepDuration = 0.120; // 125 BPM 16th note

    while (this.bgmNextTime < this.ctx.currentTime + scheduleAheadTime) {
      this.scheduleBgmStep(this.bgmStep, this.bgmNextTime, stepDuration);
      this.bgmNextTime += stepDuration;
      this.bgmStep = (this.bgmStep + 1) % 64; // 64 16th-notes = 4 full bars loop
    }

    this.bgmTimerId = window.setTimeout(this.runBgmScheduler, 40);
  };

  private scheduleBgmStep(step: number, time: number, stepDur: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const beatInBar = step % 16;
    const bar = Math.floor(step / 16); // 0, 1, 2, 3

    // 1. Drum: Kick on 0, 4, 8, 12, and bounce on 14
    if (beatInBar === 0 || beatInBar === 4 || beatInBar === 8 || beatInBar === 12 || beatInBar === 14) {
      this.playSynthKick(time);
    }

    // 2. Drum: Snare on 4, 12 with extra ghost hit on 15 of bar 3
    if (beatInBar === 4 || beatInBar === 12 || (bar === 3 && beatInBar === 15)) {
      this.playSynthSnare(time, beatInBar === 15 ? 0.06 : 0.16);
    }

    // 3. Drum: Hi-Hats on every even step, open hat on offbeats
    if (beatInBar % 2 === 0) {
      const isOpen = beatInBar === 2 || beatInBar === 6 || beatInBar === 10 || beatInBar === 14;
      this.playSynthHat(time, isOpen);
    }

    // 4. Bass synth: Driving cyber metro bassline (Dm -> Bb -> F -> C)
    const bassNotes = [
      73.42, // D2 (bar 0)
      58.27, // Bb1 (bar 1)
      87.31, // F2 (bar 2)
      65.41, // C2 (bar 3)
    ];
    const rootFreq = bassNotes[bar];
    if (beatInBar === 0 || beatInBar === 3 || beatInBar === 6 || beatInBar === 8 || beatInBar === 10 || beatInBar === 13) {
      const dur = beatInBar === 6 || beatInBar === 13 ? stepDur * 0.7 : stepDur * 1.6;
      this.playSynthBass(time, rootFreq, dur);
    }

    // 5. Melodic Electro Lead Arpeggiator (energetic cyber driving hook)
    const arpChords = [
      [293.66, 349.23, 440.00, 523.25, 587.33], // Dm9: D4, F4, A4, C5, D5
      [293.66, 349.23, 466.16, 587.33, 698.46], // BbMaj7: D4, F4, Bb4, D5, F5
      [261.63, 349.23, 440.00, 523.25, 659.25], // FMaj9: C4, F4, A4, C5, E5
      [261.63, 329.63, 392.00, 523.25, 587.33], // C9: C4, E4, G4, C5, D5
    ];
    const chord = arpChords[bar];
    const noteIdx = [0, 1, 2, 3, 4, 3, 2, 1, 0, 2, 4, 3, 1, 3, 2, 4][beatInBar];
    const leadFreq = chord[noteIdx % chord.length];
    if (beatInBar % 2 === 0 || beatInBar === 7 || beatInBar === 15) {
      this.playSynthLead(time, leadFreq, stepDur * 1.2);
    }
  }

  private playSynthKick(time: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.08);
    g.gain.setValueAtTime(0.24, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
    osc.connect(g);
    g.connect(this.bgmGain);
    osc.start(time);
    osc.stop(time + 0.13);
  }

  private playSynthSnare(time: number, vol = 0.16): void {
    if (!this.ctx || !this.bgmGain) return;
    const buffer = this.getNoiseBuffer();
    if (!buffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1000, time);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.bgmGain);
    noise.start(time);
    noise.stop(time + 0.12);

    // Snare tonal body
    const bodyOsc = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(185, time);
    bodyOsc.frequency.exponentialRampToValueAtTime(80, time + 0.05);
    bodyGain.gain.setValueAtTime(vol * 0.6, time);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(this.bgmGain);
    bodyOsc.start(time);
    bodyOsc.stop(time + 0.065);
  }

  private playSynthHat(time: number, isOpen: boolean): void {
    if (!this.ctx || !this.bgmGain) return;
    const buffer = this.getNoiseBuffer();
    if (!buffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(8500, time);
    filter.Q.value = 2.5;
    const g = this.ctx.createGain();
    const dur = isOpen ? 0.09 : 0.035;
    g.gain.setValueAtTime(isOpen ? 0.08 : 0.05, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.bgmGain);
    noise.start(time);
    noise.stop(time + dur + 0.005);
  }

  private playSynthBass(time: number, freq: number, dur: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(850, time);
    filter.frequency.exponentialRampToValueAtTime(260, time + dur);
    filter.Q.value = 3.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.13, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.bgmGain);
    osc.start(time);
    osc.stop(time + dur + 0.01);
  }

  private playSynthLead(time: number, freq: number, dur: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2800, time);
    filter.frequency.exponentialRampToValueAtTime(700, time + dur);
    filter.Q.value = 2.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.07, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.bgmGain);
    osc.start(time);
    osc.stop(time + dur + 0.01);
  }

  private speechTimerId: number | null = null;

  public speakBilingual(textZh: string, textEn: string): void {
    if (this.muted || !this.speechEnabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      if (this.speechTimerId !== null) {
        window.clearTimeout(this.speechTimerId);
        this.speechTimerId = null;
      }
      const synth = window.speechSynthesis;
      const wasSpeaking = synth.speaking || synth.pending;
      if (wasSpeaking) {
        synth.cancel();
      }
      const startSpeak = () => {
        const utterZh = new SpeechSynthesisUtterance(textZh);
        utterZh.lang = 'zh-TW';
        utterZh.rate = 1.02;

        const utterEn = new SpeechSynthesisUtterance(textEn);
        utterEn.lang = 'en-US';
        utterEn.rate = 1.0;

        synth.speak(utterZh);
        synth.speak(utterEn);
      };
      if (wasSpeaking) {
        this.speechTimerId = window.setTimeout(startSpeak, 50);
      } else {
        startSpeak();
      }
    } catch {
      // Speech synthesis may be unavailable in headless environments
    }
  }

  public announceDeparture10m(
    nextStation: RouteStationInstance,
    destZh: string,
    destEn: string,
    lineId: LineId = 'BL',
    isInitialOrTerminal = false
  ): { zh: string; en: string } {
    const transferZh = nextStation.transfers.map((t) => t.nameZh).join('、');
    const transferEn = nextStation.transfers.map((t) => t.nameEn).join(', ');
    if (transferZh) {
      this.playTransferChime(lineId);
    }
    const transferSuffixZh = transferZh ? `轉乘${transferZh}的旅客，請在本站換車。` : '';
    const transferSuffixEn = transferEn
      ? ` Passengers transferring to ${transferEn}, please change trains at this station.`
      : '';

    let zh = '';
    let en = '';
    if (isInitialOrTerminal) {
      zh = transferSuffixZh
        ? `本列車開往 ${destZh}，下一站：${nextStation.nameZh}，${transferSuffixZh}`
        : `本列車開往 ${destZh}，下一站：${nextStation.nameZh}。`;
      en = transferSuffixEn
        ? `This train is bound for ${destEn}. Next station: ${nextStation.nameEn}.${transferSuffixEn}`
        : `This train is bound for ${destEn}. Next station: ${nextStation.nameEn}.`;
    } else {
      zh = transferSuffixZh
        ? `下一站：${nextStation.nameZh}，${transferSuffixZh}`
        : `下一站：${nextStation.nameZh}。`;
      en = transferSuffixEn
        ? `Next station: ${nextStation.nameEn}.${transferSuffixEn}`
        : `Next station: ${nextStation.nameEn}.`;
    }

    this.speakBilingual(zh, en);
    return { zh, en };
  }

  /**
   * 列車接近月台進站廣播 (150m 處觸發)：
   * 順序：站名中文 -> 站名英文 -> 若有轉乘則播報轉乘 -> 開門方向中文 -> 開門方向英文
   * 依規章「不說到站了/站到了，轉乘時亦不說到站」
   */
  public announceApproach150m(
    station: RouteStationInstance,
    lineId: LineId = 'BL'
  ): { zh: string; en: string } {
    const hasTransfer = station.transfers.length > 0;
    if (hasTransfer) {
      this.playTransferChime(lineId);
    }
    const transferZh = station.transfers.map((t) => t.nameZh).join('、');
    const transferEn = station.transfers.map((t) => t.nameEn).join(', ');
    const doorZh = station.doorSide === 'left' ? '左側開門。' : '右側開門。';
    const doorEn =
      station.doorSide === 'left'
        ? 'Doors will open on the left.'
        : 'Doors will open on the right.';

    const zhParts = [station.nameZh];
    if (transferZh) {
      zhParts.push(`轉乘${transferZh}的旅客，請在本站換車。`);
    }
    zhParts.push(doorZh);

    const enParts = [station.nameEn + '.'];
    if (transferEn) {
      enParts.push(`Passengers transferring to ${transferEn}, please change trains at this station.`);
    }
    enParts.push(doorEn);

    const zh = zhParts.join(' ');
    const en = enParts.join(' ');
    this.speakBilingual(zh, en);
    return { zh, en };
  }

  /** 【已依規章移除「到了」冗餘語音，進站停靠僅播放音樂與儀表提示】 */
  public announceArrivalTransfer(station: RouteStationInstance): { zh: string; en: string } {
    const doorZh = station.doorSide === 'left' ? '左側開門。' : '右側開門。';
    const doorEn =
      station.doorSide === 'left'
        ? 'Doors will open on the left.'
        : 'Doors will open on the right.';
    return { zh: `${station.nameZh} ${doorZh}`, en: `${station.nameEn}. ${doorEn}` };
  }

  public announceDoorsClosing(lineId: LineId = 'BL'): { zh: string; en: string } {
    this.playDoorClosingBeeps(4, lineId);
    const zh = '車門即將關閉';
    const en = 'Doors closing';
    window.setTimeout(() => {
      this.speakBilingual(zh, en);
    }, 350);
    return { zh, en };
  }
}

export const metroAudio = new MetroAudioEngine();
