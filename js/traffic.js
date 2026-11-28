/**
 * TrafficManager - Sistema de Tráfego de Rodovia com IA Realista
 * Carros autônomos trafegam nas pistas em diferentes velocidades,
 * acionam setas ao trocar de faixa e luzes de freio.
 */

class TrafficCar {
    constructor(z, laneIndex, speedKmh, type, color) {
        this.z = z;
        this.lane = laneIndex; // 0, 1, 2 ou 3
        this.targetLane = laneIndex;
        // Posição lateral calculada a partir da faixa (-0.75, -0.25, 0.25, 0.75)
        this.offset = this.laneToOffset(laneIndex);
        this.speed = (speedKmh / 3.6); // m/s
        this.type = type || 'sedan';
        this.color = color || '#3b82f6';
        this.width = 1100;
        this.height = 750;

        // IA
        this.changeLaneTimer = 4 + Math.random() * 8;
        this.turnSignal = null; // 'left' ou 'right' ou null
        this.signalBlink = 0;
        this.isBraking = false;
    }

    laneToOffset(lane) {
        const offsets = [-0.75, -0.25, 0.25, 0.75];
        return offsets[lane] || 0;
    }

    update(dt, roadEngine, playerZ, playerSpeed) {
        // Movimento do veículo no circuito
        this.z += this.speed * dt;
        if (this.z >= roadEngine.trackLength) {
            this.z -= roadEngine.trackLength;
        }

        // Timer para troca de faixa inteligente
        this.changeLaneTimer -= dt;
        if (this.changeLaneTimer <= 0) {
            this.changeLaneTimer = 6 + Math.random() * 10;
            const newLane = Math.max(0, Math.min(3, this.lane + (Math.random() > 0.5 ? 1 : -1)));
            if (newLane !== this.lane) {
                this.targetLane = newLane;
                this.turnSignal = (newLane < this.lane) ? 'left' : 'right';
            }
        }

        // Animação de transição suave de faixa
        const targetOffset = this.laneToOffset(this.targetLane);
        if (Math.abs(this.offset - targetOffset) > 0.02) {
            this.offset += (targetOffset - this.offset) * 2.0 * dt;
            this.signalBlink += dt * 8;
        } else {
            this.offset = targetOffset;
            this.lane = this.targetLane;
            this.turnSignal = null;
        }
    }

    render(ctx, segment, canvasWidth, canvasHeight, roadWidth) {
        const scale = segment.p1.screen.scale;
        const x = segment.p1.screen.x + (scale * this.offset * roadWidth * canvasWidth / 2);
        const y = segment.p1.screen.y;

        const w = this.width * scale * (canvasWidth / 800);
        const h = this.height * scale * (canvasWidth / 800);

        if (w < 4 || h < 2) return;

        // Renderiza o veículo do tráfego visto por trás
        ctx.save();
        ctx.translate(x, y);

        // Sombra realista no asfalto
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.beginPath();
        ctx.ellipse(0, 0, w * 0.55, h * 0.15, 0, 0, Math.PI * 2);
        ctx.fill();

        // Pneus traseiros
        ctx.fillStyle = '#111111';
        ctx.fillRect(-w * 0.48, -h * 0.4, w * 0.18, h * 0.4);
        ctx.fillRect(w * 0.30, -h * 0.4, w * 0.18, h * 0.4);

        // Carroceria principal
        ctx.fillStyle = this.color;
        this.drawVehicleBody(ctx, -w * 0.45, -h * 0.85, w * 0.9, h * 0.8, this.type);

        // Vidro traseiro fumê
        ctx.fillStyle = '#1c2430';
        ctx.beginPath();
        ctx.moveTo(-w * 0.34, -h * 0.55);
        ctx.lineTo(-w * 0.28, -h * 0.82);
        ctx.lineTo(w * 0.28, -h * 0.82);
        ctx.lineTo(w * 0.34, -h * 0.55);
        ctx.closePath();
        ctx.fill();

        // Lanternas traseiras vermelhas
        ctx.fillStyle = this.isBraking ? '#ff1100' : '#880808';
        // Esquerda
        ctx.fillRect(-w * 0.42, -h * 0.52, w * 0.15, h * 0.12);
        // Direita
        ctx.fillRect(w * 0.27, -h * 0.52, w * 0.15, h * 0.12);

        // Luz de freio intensa
        if (this.isBraking) {
            ctx.shadowColor = '#ff2200';
            ctx.shadowBlur = 15;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(-w * 0.38, -h * 0.50, w * 0.08, h * 0.08);
            ctx.fillRect(w * 0.30, -h * 0.50, w * 0.08, h * 0.08);
            ctx.shadowBlur = 0;
        }

        // Setas piscando (Turn signals)
        if (this.turnSignal && Math.sin(this.signalBlink) > 0) {
            ctx.fillStyle = '#f59e0b'; // Âmbar
            if (this.turnSignal === 'left') {
                ctx.fillRect(-w * 0.44, -h * 0.48, w * 0.08, h * 0.08);
            } else {
                ctx.fillRect(w * 0.36, -h * 0.48, w * 0.08, h * 0.08);
            }
        }

        // Placa
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-w * 0.12, -h * 0.35, w * 0.24, h * 0.10);
        ctx.fillStyle = '#000000';
        ctx.fillRect(-w * 0.10, -h * 0.33, w * 0.20, h * 0.06);

        ctx.restore();
    }

    drawVehicleBody(ctx, x, y, w, h, type) {
        ctx.beginPath();
        if (ctx.roundRect) {
            if (type === 'suv') {
                ctx.roundRect(x, y, w, h, [6, 6, 2, 2]);
            } else {
                ctx.roundRect(x, y + h * 0.15, w, h * 0.85, [8, 8, 4, 4]);
            }
        } else {
            if (type === 'suv') {
                ctx.rect(x, y, w, h);
            } else {
                ctx.rect(x, y + h * 0.15, w, h * 0.85);
            }
        }
        ctx.fill();

        // Linha do para-choque
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.fillRect(x, y + h * 0.7, w, h * 0.28);
    }
}

class TrafficManager {
    constructor(roadEngine) {
        this.roadEngine = roadEngine;
        this.cars = [];
        this.totalCars = 24; // Densidade realista de tráfego
        this.initTraffic();
    }

    initTraffic() {
        this.cars = [];
        const types = ['sedan', 'coupe', 'suv'];
        const colors = [
            '#ef4444', '#3b82f6', '#10b981', '#f59e0b',
            '#6366f1', '#e2e8f0', '#1f2937', '#9333ea'
        ];

        // Distribui os carros pela extensão total da pista
        const spacing = this.roadEngine.trackLength / this.totalCars;
        for (let i = 0; i < this.totalCars; i++) {
            const z = 800 + i * spacing + (Math.random() * 200 - 100);
            const lane = Math.floor(Math.random() * 4);
            const speedKmh = 85 + Math.random() * 65; // 85 a 150 km/h
            const type = types[Math.floor(Math.random() * types.length)];
            const color = colors[Math.floor(Math.random() * colors.length)];

            const car = new TrafficCar(z, lane, speedKmh, type, color);
            this.cars.push(car);
        }
    }

    update(dt, playerZ, playerSpeed) {
        // Limpa referências nos segmentos
        for (let i = 0; i < this.roadEngine.segments.length; i++) {
            this.roadEngine.segments[i].cars = [];
        }

        // Atualiza cada carro e aloca no segmento correspondente
        for (let i = 0; i < this.cars.length; i++) {
            const car = this.cars[i];
            car.update(dt, this.roadEngine, playerZ, playerSpeed);

            const segment = this.roadEngine.findSegment(car.z);
            if (segment) {
                segment.cars.push(car);
            }
        }
    }

    /**
     * Verifica colisão entre o carro do jogador e veículos do tráfego
     */
    checkCollision(playerZ, playerX) {
        const playerSegment = this.roadEngine.findSegment(playerZ);
        const playerWidth = 0.52; // Largura normalizada do jogador

        for (let i = 0; i < this.cars.length; i++) {
            const car = this.cars[i];
            const distZ = Math.abs(car.z - playerZ);

            if (distZ < 160) {
                // Checa sobreposição lateral
                const lateralDist = Math.abs(playerX - car.offset);
                if (lateralDist < (playerWidth * 0.65)) {
                    return { collided: true, car: car };
                } else if (lateralDist < (playerWidth * 1.05)) {
                    // Quase colisão (Near Miss)
                    return { nearMiss: true, car: car };
                }
            }
        }
        return { collided: false };
    }
}

window.TrafficManager = TrafficManager;
