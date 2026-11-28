/**
 * CarPhysics - Simulação de Física Veicular Realista
 * Inclui transmissão de 6 marchas, curva de torque, transferência de peso,
 * arrasto aerodinâmico, atrito de pneus, drift por ângulo de slip e freio ABS.
 */
class CarPhysics {
    constructor() {
        // Propriedades físicas do carro (Baseado em Superesportivo moderno V10)
        this.mass = 1450; // kg
        this.wheelRadius = 0.33; // metros
        this.dragCoeff = 0.33; // Coeficiente aerodinâmico (Cd)
        this.frontalArea = 2.1; // m²
        this.airDensity = 1.225; // kg/m³
        this.rollingResistanceCoeff = 0.015;
        this.gravity = 9.81;

        // Transmissão
        this.gearRatios = [3.82, 2.36, 1.68, 1.31, 1.05, 0.85];
        this.finalDrive = 3.44;
        this.reverseRatio = 3.50;
        this.currentGear = 1; // 1 a 6
        this.transmissionMode = 'auto'; // 'auto' ou 'manual'
        this.shiftCooldown = 0; // Segundos

        // Motor & RPM
        this.idleRpm = 900;
        this.maxRpm = 8600;
        this.redlineRpm = 8000;
        this.rpm = 900;
        this.clutch = 1.0; // 0 (desengatado) a 1 (engatado)

        // Estado do veículo
        this.speed = 0; // m/s (1 m/s = 3.6 km/h)
        this.maxSpeed = 345 / 3.6; // ~95.8 m/s (~345 km/h)
        this.acceleration = 0; // m/s²
        this.lateralVelocity = 0; // Deslocamento lateral
        this.positionX = 0; // -1 (extrema esquerda) a 1 (extrema direita da pista)
        this.distanceTravelled = 0; // metros

        // Dinâmica e Transferência de Peso
        this.pitch = 0; // Dive (frenagem) / Squat (aceleração)
        this.roll = 0; // Rolagem lateral em curvas
        this.steeringAngle = 0; // Ângulo das rodas (-1 a 1)
        this.slipAngle = 0; // Fator de perda de aderência / drift (0 a 1)
        this.isDrifting = false;

        // Nitrogênio (NOS)
        this.nitroCapacity = 100;
        this.nitroAmount = 100;
        this.nitroActive = false;

        // Danos e Colisão
        this.health = 100;
        this.crashTimer = 0;
    }

    /**
     * Calcula o torque do motor em função da rotação (Nm)
     */
    getEngineTorque(rpm, nitro) {
        // Curva realista de torque: pico entre 4500 e 6800 RPM
        const normalized = Math.max(0, Math.min(1, (rpm - this.idleRpm) / (this.maxRpm - this.idleRpm)));
        let baseTorque = 300 + 380 * Math.sin(normalized * Math.PI * 0.95);
        if (nitro) {
            baseTorque += 220; // Boost de 220 Nm adicionais com NOS
        }
        return baseTorque;
    }

    /**
     * Atualização da física veicular por frame
     * @param {number} dt - delta time em segundos (~0.016)
     * @param {object} inputs - { throttle: 0..1, brake: 0..1, steer: -1..1, handbrake: bool, nitro: bool, shiftUp: bool, shiftDown: bool }
     */
    update(dt, inputs) {
        // Trata cooldown de troca de marcha
        if (this.shiftCooldown > 0) {
            this.shiftCooldown -= dt;
        }

        // Trocas manuais
        if (this.transmissionMode === 'manual' && this.shiftCooldown <= 0) {
            if (inputs.shiftUp && this.currentGear < 6) {
                this.currentGear++;
                this.shiftCooldown = 0.22;
                if (window.gameAudio) window.gameAudio.playGearShift();
            } else if (inputs.shiftDown && this.currentGear > 1) {
                this.currentGear--;
                this.shiftCooldown = 0.22;
                if (window.gameAudio) window.gameAudio.playGearShift();
            }
        }

        // Nitro
        if (inputs.nitro && this.nitroAmount > 0 && inputs.throttle > 0.5) {
            this.nitroActive = true;
            this.nitroAmount = Math.max(0, this.nitroAmount - 20 * dt);
        } else {
            this.nitroActive = false;
            // Regeneração suave de nitro se não estiver usando
            this.nitroAmount = Math.min(this.nitroCapacity, this.nitroAmount + 3.0 * dt);
        }

        // Cálculo de RPM baseado na velocidade e relação de marcha
        const currentRatio = this.gearRatios[this.currentGear - 1] * this.finalDrive;
        const wheelRps = this.speed / (2 * Math.PI * this.wheelRadius);
        let mechanicalRpm = wheelRps * currentRatio * 60;

        // Se o carro estiver parado ou com embreagem patinando
        if (mechanicalRpm < this.idleRpm) {
            mechanicalRpm = this.idleRpm + inputs.throttle * 2500;
        }

        // Transmissão Automática
        if (this.transmissionMode === 'auto' && this.shiftCooldown <= 0) {
            if (mechanicalRpm > 7500 && this.currentGear < 6) {
                this.currentGear++;
                this.shiftCooldown = 0.25;
                if (window.gameAudio) window.gameAudio.playGearShift();
            } else if (mechanicalRpm < 3200 && this.currentGear > 1) {
                this.currentGear--;
                this.shiftCooldown = 0.25;
            }
        }

        // Limita e interpola RPM
        this.rpm = Math.min(this.maxRpm, Math.max(this.idleRpm, mechanicalRpm));

        // Força de tração das rodas (Drive Force)
        const torque = this.getEngineTorque(this.rpm, this.nitroActive) * inputs.throttle;
        let driveForce = (torque * currentRatio) / this.wheelRadius;

        // Perda de aderência por excesso de torque em marcha baixa (Wheelspin)
        const maxTireGripForce = this.mass * this.gravity * 1.35; // Pneus de alta performance
        if (driveForce > maxTireGripForce) {
            driveForce = maxTireGripForce * 0.92;
            this.slipAngle = Math.min(1.0, this.slipAngle + 0.15 * dt);
        }

        // Força de frenagem (Braking Force com simulação de ABS)
        let brakeForce = 0;
        if (inputs.brake > 0) {
            brakeForce = inputs.brake * this.mass * this.gravity * 1.25; // ABS atua evitando travamento total
        }

        // Forças resistivas: Resistência ao Rolamento + Arrasto Aerodinâmico
        const rollingResistance = this.rollingResistanceCoeff * this.mass * this.gravity;
        const aerodynamicDrag = 0.5 * this.airDensity * this.dragCoeff * this.frontalArea * (this.speed * this.speed);

        // Força resultante longitudinal
        let netForce = driveForce - brakeForce - rollingResistance - aerodynamicDrag;
        if (this.speed <= 0.1 && inputs.throttle === 0 && inputs.brake > 0) {
            netForce = 0;
            this.speed = 0;
        }

        // Freio de mão (Handbrake drift)
        if (inputs.handbrake) {
            netForce -= this.mass * this.gravity * 0.8;
            this.slipAngle = Math.min(1.0, this.slipAngle + 3.0 * dt);
        }

        // Aceleração resultante
        this.acceleration = netForce / this.mass;
        this.speed += this.acceleration * dt;
        if (this.speed < 0) this.speed = 0;
        if (this.speed > this.maxSpeed) this.speed = this.maxSpeed;

        this.distanceTravelled += this.speed * dt;

        // Dinâmica de direção (Steering & Slip)
        const speedKmh = this.getSpeedKmh();
        // A sensibilidade de esterço diminui com alta velocidade para estabilidade realista
        const speedFactor = Math.max(0.35, 1.0 - (speedKmh / 400) * 0.65);
        this.steeringAngle = inputs.steer * speedFactor;

        // Comportamento de Drift / Sobreesterço (Oversteer)
        const lateralAcceleration = Math.abs(this.steeringAngle) * (this.speed * this.speed) / 100;
        if (lateralAcceleration > 14 || inputs.handbrake) {
            this.isDrifting = true;
            this.slipAngle = Math.min(1.0, this.slipAngle + (lateralAcceleration / 25) * dt);
        } else {
            this.slipAngle = Math.max(0, this.slipAngle - 2.5 * dt);
            if (this.slipAngle < 0.1) this.isDrifting = false;
        }

        // Deslocamento lateral na pista
        const steerSpeedMultiplier = (this.speed / 28) * (1.0 + this.slipAngle * 0.4);
        this.positionX += this.steeringAngle * steerSpeedMultiplier * dt;

        // Limites da pista com atrito de grama/zebras fora do asfalto
        if (Math.abs(this.positionX) > 1.0) {
            // Fora da pista (Grama/Terra): alta resistência e vibração
            this.speed = Math.max(0, this.speed - (this.mass * 0.8) * dt);
            this.slipAngle = Math.min(1.0, this.slipAngle + 0.8 * dt);
        }
        // Limita borda absoluta
        this.positionX = Math.max(-1.75, Math.min(1.75, this.positionX));

        // Transferência de peso (Suspensão e Câmera)
        // Pitch: afundamento do nariz na freada, elevação na aceleração
        const targetPitch = Math.max(-0.06, Math.min(0.06, this.acceleration / 80));
        this.pitch += (targetPitch - this.pitch) * 8.0 * dt;

        // Roll: inclinação lateral da carroceria em curvas
        const targetRoll = this.steeringAngle * (speedKmh / 160) * 0.08;
        this.roll += (targetRoll - this.roll) * 10.0 * dt;
    }

    /**
     * Aplica o efeito de colisão física
     */
    applyImpact(decelRatio = 0.4) {
        this.speed *= decelRatio;
        this.rpm = Math.max(this.idleRpm, this.rpm * 0.5);
        this.health = Math.max(0, this.health - 12);
        this.crashTimer = 0.5; // Segundos de camera shake
    }

    getSpeedKmh() {
        return Math.round(this.speed * 3.6);
    }

    getSpeedMph() {
        return Math.round(this.speed * 2.23694);
    }

    getGForce() {
        return (this.acceleration / this.gravity).toFixed(2);
    }
}

window.CarPhysics = CarPhysics;
