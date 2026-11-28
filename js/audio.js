/**
 * AudioEngine - Gerador de Áudio Procedural Realista para Veículo
 * Utiliza a Web Audio API pura sem necessidade de arquivos externos de áudio.
 */
class AudioEngine {
    constructor() {
        this.ctx = null;
        this.initialized = false;
        this.muted = false;

        // Nós de áudio do motor
        this.engineGain = null;
        this.masterGain = null;
        this.oscillators = [];
        this.engineFilter = null;
        this.distortion = null;

        // Efeitos
        this.skidGain = null;
        this.skidFilter = null;
        this.windGain = null;
        this.windFilter = null;
        this.nitroGain = null;

        // Estado
        this.lastRpm = 800;
        this.lastThrottle = 0;
        this.isBouncingLimiter = false;
        this.limiterTimer = 0;
    }

    init() {
        if (this.initialized) return;
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;

        this.ctx = new AudioContext();
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }

        // Master Gain
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(0.7, this.ctx.currentTime);
        this.masterGain.connect(this.ctx.destination);

        // 1. Sintetizador do Motor (Motor V10/V8 com múltiplos harmônicos)
        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.setValueAtTime(0.15, this.ctx.currentTime);

        this.engineFilter = this.ctx.createBiquadFilter();
        this.engineFilter.type = 'lowpass';
        this.engineFilter.frequency.setValueAtTime(400, this.ctx.currentTime);
        this.engineFilter.Q.setValueAtTime(3.5, this.ctx.currentTime);

        // Cria curvas de distorção suave para ronco esportivo
        this.distortion = this.ctx.createWaveShaper();
        this.distortion.curve = this.makeDistortionCurve(18);
        this.distortion.oversample = '2x';

        // Harmônicos do motor (fundamental, 2x, 3x, 4x, sub-bass)
        const harmonics = [1, 2, 3, 4, 0.5];
        const harmonicGains = [0.4, 0.35, 0.25, 0.15, 0.5];

        this.oscillators = harmonics.map((mult, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
            osc.frequency.setValueAtTime(30 * mult, this.ctx.currentTime);
            gain.gain.setValueAtTime(harmonicGains[idx], this.ctx.currentTime);

            osc.connect(gain);
            gain.connect(this.engineFilter);
            osc.start();
            return { osc, gain, mult };
        });

        this.engineFilter.connect(this.distortion);
        this.distortion.connect(this.engineGain);
        this.engineGain.connect(this.masterGain);

        // 2. Barulho de Pneu Derrapando / Canto de Pneu (Tire Skid)
        this.initSkidAudio();

        // 3. Ruído de Vento Aerodinâmico
        this.initWindAudio();

        // 4. Som de Nitro (NOS)
        this.initNitroAudio();

        this.initialized = true;
    }

    makeDistortionCurve(amount) {
        const k = typeof amount === 'number' ? amount : 20;
        const n_samples = 44100;
        const curve = new Float32Array(n_samples);
        const deg = Math.PI / 180;
        for (let i = 0; i < n_samples; ++i) {
            const x = (i * 2) / n_samples - 1;
            curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
        }
        return curve;
    }

    initSkidAudio() {
        const bufferSize = this.ctx.sampleRate * 2;
        const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
        }

        const whiteNoise = this.ctx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;
        whiteNoise.loop = true;

        this.skidFilter = this.ctx.createBiquadFilter();
        this.skidFilter.type = 'bandpass';
        this.skidFilter.frequency.setValueAtTime(1200, this.ctx.currentTime);
        this.skidFilter.Q.setValueAtTime(4.0, this.ctx.currentTime);

        this.skidGain = this.ctx.createGain();
        this.skidGain.gain.setValueAtTime(0, this.ctx.currentTime);

        whiteNoise.connect(this.skidFilter);
        this.skidFilter.connect(this.skidGain);
        this.skidGain.connect(this.masterGain);
        whiteNoise.start();
    }

    initWindAudio() {
        const bufferSize = this.ctx.sampleRate * 2;
        const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
        }

        const windSource = this.ctx.createBufferSource();
        windSource.buffer = noiseBuffer;
        windSource.loop = true;

        this.windFilter = this.ctx.createBiquadFilter();
        this.windFilter.type = 'lowpass';
        this.windFilter.frequency.setValueAtTime(200, this.ctx.currentTime);

        this.windGain = this.ctx.createGain();
        this.windGain.gain.setValueAtTime(0, this.ctx.currentTime);

        windSource.connect(this.windFilter);
        this.windFilter.connect(this.windGain);
        this.windGain.connect(this.masterGain);
        windSource.start();
    }

    initNitroAudio() {
        this.nitroGain = this.ctx.createGain();
        this.nitroGain.gain.setValueAtTime(0, this.ctx.currentTime);

        const nitroOsc = this.ctx.createOscillator();
        nitroOsc.type = 'sawtooth';
        nitroOsc.frequency.setValueAtTime(140, this.ctx.currentTime);

        const nitroFilter = this.ctx.createBiquadFilter();
        nitroFilter.type = 'bandpass';
        nitroFilter.frequency.setValueAtTime(800, this.ctx.currentTime);
        nitroFilter.Q.setValueAtTime(2.0, this.ctx.currentTime);

        nitroOsc.connect(nitroFilter);
        nitroFilter.connect(this.nitroGain);
        this.nitroGain.connect(this.masterGain);
        nitroOsc.start();
    }

    /**
     * Atualiza os parâmetros sonoros em tempo real
     * @param {number} rpm - Rotações por minuto (800 a 9000)
     * @param {number} throttle - Aceleração (0 a 1)
     * @param {number} speedRatio - Razão de velocidade (0 a 1)
     * @param {number} slip - Fator de derrapagem dos pneus (0 a 1)
     * @param {boolean} nitroActive - Se o nitro está disparado
     */
    update(rpm, throttle, speedRatio, slip, nitroActive) {
        if (!this.initialized || this.muted) return;
        const now = this.ctx.currentTime;

        // Frequência fundamental do motor baseada em RPM
        // Ex: 800 RPM = ~26Hz fundamental; 8500 RPM = ~280Hz
        const baseFreq = (rpm / 60) * 2.0;

        // Detecção de corte de giro (Rev Limiter bouncing)
        if (rpm >= 8200) {
            this.limiterTimer += 0.016;
            if (this.limiterTimer > 0.08) {
                this.isBouncingLimiter = !this.isBouncingLimiter;
                this.limiterTimer = 0;
            }
        } else {
            this.isBouncingLimiter = false;
        }

        const effectiveRpm = this.isBouncingLimiter ? baseFreq * 0.92 : baseFreq;

        this.oscillators.forEach(({ osc, mult }) => {
            const f = effectiveRpm * mult;
            osc.frequency.setTargetAtTime(Math.max(15, f), now, 0.04);
        });

        // Abertura do filtro de exaustão com borboleta de aceleração
        const targetFilterFreq = 250 + (rpm / 9000) * 1800 + (throttle * 900);
        this.engineFilter.frequency.setTargetAtTime(targetFilterFreq, now, 0.05);

        // Volume do motor dinâmico
        const targetVol = 0.08 + (throttle * 0.15) + (rpm / 9000) * 0.12;
        this.engineGain.gain.setTargetAtTime(targetVol, now, 0.03);

        // Válvula de alívio do turbo (Blow-Off / Pop) ao soltar o acelerador em alto RPM
        if (this.lastThrottle > 0.7 && throttle < 0.2 && this.lastRpm > 4500) {
            this.playBlowOff();
        }
        this.lastThrottle = throttle;
        this.lastRpm = rpm;

        // Áudio do pneu cantando (Skid / Drift)
        const skidVol = Math.pow(Math.min(1, Math.max(0, slip)), 1.5) * 0.45;
        this.skidGain.gain.setTargetAtTime(skidVol, now, 0.05);
        this.skidFilter.frequency.setTargetAtTime(900 + slip * 800, now, 0.05);

        // Áudio do vento relativo à velocidade
        const windVol = Math.pow(speedRatio, 2.2) * 0.25;
        this.windGain.gain.setTargetAtTime(windVol, now, 0.1);
        this.windFilter.frequency.setTargetAtTime(150 + speedRatio * 900, now, 0.1);

        // Nitro som
        const nitroVol = nitroActive ? 0.35 : 0;
        this.nitroGain.gain.setTargetAtTime(nitroVol, now, 0.08);
    }

    /**
     * Efeito Blow-Off Valve (Stututu do Turbo)
     */
    playBlowOff() {
        if (!this.initialized || this.muted) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(650, now);
        osc.frequency.exponentialRampToValueAtTime(120, now + 0.35);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1400, now);
        filter.Q.setValueAtTime(4.0, now);

        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 0.4);
    }

    /**
     * Efeito sonoro de troca de marcha
     */
    playGearShift() {
        if (!this.initialized || this.muted) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(45, now + 0.08);

        gain.gain.setValueAtTime(0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 0.1);
    }

    /**
     * Efeito de colisão / batida
     */
    playCrash(severity = 1.0) {
        if (!this.initialized || this.muted) return;
        const now = this.ctx.currentTime;
        const bufferSize = this.ctx.sampleRate * 0.5;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.15));
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(600, now);
        filter.frequency.exponentialRampToValueAtTime(100, now + 0.4);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(Math.min(1.0, 0.6 * severity), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);

        noise.start(now);
    }

    toggleMute() {
        this.muted = !this.muted;
        if (this.masterGain) {
            this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.7, this.ctx.currentTime);
        }
        return this.muted;
    }
}

window.AudioEngine = AudioEngine;
