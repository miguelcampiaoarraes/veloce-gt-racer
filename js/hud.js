/**
 * HUDManager - Cockpit Virtual e Telemetria Realista
 * Renderiza velocímetro digital/analógico, tacômetro (RPM com redline e agulha),
 * mostrador de marcha, medidor de forças G, indicador de nitro e espelho retrovisor.
 */

class HUDManager {
    constructor() {
        this.speedElem = null;
        this.unitElem = null;
        this.gearElem = null;
        this.rpmNeedle = null;
        this.rpmBar = null;
        this.nitroBar = null;
        this.gDot = null;
        this.scoreElem = null;
        this.nearMissNotice = null;

        this.score = 0;
        this.combo = 1;
        this.comboTimer = 0;
        this.nearMissTimeout = null;
    }

    init() {
        this.speedElem = document.getElementById('hud-speed-value');
        this.unitElem = document.getElementById('hud-unit');
        this.gearElem = document.getElementById('hud-gear-val');
        this.rpmNeedle = document.getElementById('hud-rpm-needle');
        this.rpmBar = document.getElementById('hud-rpm-progress');
        this.nitroBar = document.getElementById('hud-nitro-fill');
        this.gDot = document.getElementById('g-dot');
        this.scoreElem = document.getElementById('hud-score-value');
        this.nearMissNotice = document.getElementById('near-miss-banner');
    }

    update(physics, dt) {
        const speedKmh = physics.getSpeedKmh();

        // 1. Velocidade
        if (this.speedElem) {
            this.speedElem.textContent = speedKmh;
        }

        // 2. Marcha
        if (this.gearElem) {
            this.gearElem.textContent = physics.currentGear;
        }

        // 3. RPM e Tacômetro
        const rpmPercent = Math.min(1.0, Math.max(0, (physics.rpm - physics.idleRpm) / (physics.maxRpm - physics.idleRpm)));
        if (this.rpmNeedle) {
            // Ângulo de -120 deg (idle) até +120 deg (redline max)
            const angle = -120 + (rpmPercent * 240);
            this.rpmNeedle.style.transform = `rotate(${angle}deg)`;
        }
        if (this.rpmBar) {
            this.rpmBar.style.width = `${rpmPercent * 100}%`;
            if (physics.rpm >= physics.redlineRpm) {
                this.rpmBar.classList.add('redline-pulse');
            } else {
                this.rpmBar.classList.remove('redline-pulse');
            }
        }

        // 4. Nitro
        if (this.nitroBar) {
            const nitroPercent = (physics.nitroAmount / physics.nitroCapacity) * 100;
            this.nitroBar.style.width = `${nitroPercent}%`;
            if (physics.nitroActive) {
                this.nitroBar.classList.add('nitro-active-glow');
            } else {
                this.nitroBar.classList.remove('nitro-active-glow');
            }
        }

        // 5. Medidor de Forças G (Friction Circle)
        if (this.gDot) {
            const lateralG = -physics.steeringAngle * (speedKmh / 120);
            const longG = physics.acceleration / physics.gravity;
            // Converte para coordenadas em pixels (raio de 25px)
            const dotX = Math.max(-25, Math.min(25, lateralG * 18));
            const dotY = Math.max(-25, Math.min(25, -longG * 18));
            this.gDot.style.transform = `translate(${dotX}px, ${dotY}px)`;
        }

        // 6. Pontuação por velocidade contínua
        if (speedKmh > 100) {
            const pts = Math.floor((speedKmh / 10) * dt * 10);
            this.score += pts;
            if (this.scoreElem) {
                this.scoreElem.textContent = this.score.toLocaleString();
            }
        }

        // Combo decay
        if (this.comboTimer > 0) {
            this.comboTimer -= dt;
            if (this.comboTimer <= 0) {
                this.combo = 1;
            }
        }
    }

    triggerNearMiss() {
        this.score += 250 * this.combo;
        this.combo = Math.min(5, this.combo + 1);
        this.comboTimer = 3.5;

        if (this.nearMissNotice) {
            this.nearMissNotice.textContent = `+${250 * this.combo} NEAR MISS! (${this.combo}x)`;
            this.nearMissNotice.classList.add('show-banner');

            clearTimeout(this.nearMissTimeout);
            this.nearMissTimeout = setTimeout(() => {
                if (this.nearMissNotice) {
                    this.nearMissNotice.classList.remove('show-banner');
                }
            }, 1200);
        }
    }
}

window.HUDManager = HUDManager;
