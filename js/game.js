/**
 * GameManager - Orquestrador Principal do Jogo de Corrida Realista
 * Controla renderização, física, câmera em 3ª pessoa ("Behind"),
 * partículas, colisões e sincronia de áudio.
 */

class GameManager {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.mirrorCanvas = document.getElementById('mirrorCanvas');
        this.mirrorCtx = this.mirrorCanvas ? this.mirrorCanvas.getContext('2d') : null;

        // Módulos
        this.audio = new AudioEngine();
        window.gameAudio = this.audio;
        this.physics = new CarPhysics();
        this.road = new RoadEngine();
        this.traffic = new TrafficManager(this.road);
        this.particles = new ParticleSystem();
        this.controls = new ControlsManager();
        this.hud = new HUDManager();

        // Câmera traseira ("Behind" chase camera)
        this.camera = {
            x: 0,
            y: 0,
            z: 0,
            lagX: 0,
            shake: 0,
            mode: 'chase_close' // 'chase_close', 'chase_far', 'bumper'
        };

        // Carro do Jogador & Sprites
        this.playerCarType = 'orange'; // 'orange' ou 'dark'
        this.carSprites = {
            orange: new Image(),
            dark: new Image()
        };
        this.carSpritesLoaded = false;
        this.loadSprites();

        // Estado do jogo
        this.isRunning = false;
        this.isPaused = false;
        this.lastTime = performance.now();
        this.skyOffset = 0;
        this.nearMissCooldown = 0;

        // Dimensões
        this.resize();
        window.addEventListener('resize', () => this.resize());
    }

    loadSprites() {
        this.carSprites.orange.src = 'assets/car_orange_trans.png';
        this.carSprites.dark.src = 'assets/car_dark.jpg';

        let loadedCount = 0;
        const onLoaded = () => {
            loadedCount++;
            if (loadedCount >= 1) {
                this.carSpritesLoaded = true;
            }
        };

        this.carSprites.orange.onload = onLoaded;
        this.carSprites.dark.onload = onLoaded;
    }

    resize() {
        const dpr = window.devicePixelRatio || 1;
        this.canvas.width = window.innerWidth * dpr;
        this.canvas.height = window.innerHeight * dpr;
        this.ctx.imageSmoothingEnabled = false; // Preserva o estilo pixel art nítido
    }

    start() {
        try {
            this.audio.init();
        } catch (e) {
            console.warn('AudioEngine init error:', e);
        }
        try {
            this.hud.init();
        } catch (e) {
            console.warn('HUDManager init error:', e);
        }
        this.isRunning = true;
        this.isPaused = false;
        this.lastTime = performance.now();
        requestAnimationFrame((t) => this.loop(t));
    }

    loop(currentTime) {
        if (!this.isRunning) return;

        const dt = Math.min(0.05, (currentTime - this.lastTime) / 1000);
        this.lastTime = currentTime;

        if (!this.isPaused) {
            this.update(dt);
        }

        this.render();

        requestAnimationFrame((t) => this.loop(t));
    }

    update(dt) {
        // Trata toggles de controle
        if (this.controls.consumeCameraToggle()) {
            this.toggleCamera();
        }
        if (this.controls.consumePause()) {
            this.isPaused = !this.isPaused;
            const pauseMenu = document.getElementById('pause-modal');
            if (pauseMenu) pauseMenu.classList.toggle('active', this.isPaused);
        }

        // Lê inputs do jogador
        const inputs = this.controls.poll();

        // Atualiza física veicular
        this.physics.update(dt, inputs);

        // Atualiza tráfego
        this.traffic.update(dt, this.physics.distanceTravelled, this.physics.speed);

        // Atualiza partículas
        this.particles.update(dt);

        // Efeitos de partículas do carro do jogador
        this.updatePlayerParticles(inputs, dt);

        // Verificação de colisões e ultrapassagens perigosas
        this.checkCollisions(dt);

        // Atualiza áudio do motor e efeitos
        const speedRatio = this.physics.speed / this.physics.maxSpeed;
        this.audio.update(
            this.physics.rpm,
            inputs.throttle,
            speedRatio,
            this.physics.slipAngle,
            this.physics.nitroActive
        );

        // Câmera "Behind": rastreia o carro com suavização e amortecimento
        this.updateCamera(dt);

        // Atualiza telemetria no HUD
        this.hud.update(this.physics, dt);
    }

    updatePlayerParticles(inputs, dt) {
        const speedKmh = this.physics.getSpeedKmh();

        // Fumaça de pneu em burnout ou drift acentuado
        if (this.physics.slipAngle > 0.35 || (inputs.throttle > 0.8 && speedKmh < 30)) {
            const screenX = this.canvas.width / 2 + (this.physics.positionX - this.camera.lagX) * (this.canvas.width / 2.2);
            const screenY = this.canvas.height * 0.88;
            this.particles.addTireSmoke(screenX - 70, screenY, speedKmh / 200, this.physics.slipAngle);
            this.particles.addTireSmoke(screenX + 70, screenY, speedKmh / 200, this.physics.slipAngle);
        }

        // Chamas no escapamento durante o Nitro
        if (this.physics.nitroActive) {
            const screenX = this.canvas.width / 2 + (this.physics.positionX - this.camera.lagX) * (this.canvas.width / 2.2);
            const screenY = this.canvas.height * 0.86;
            this.particles.addNitroFlame(screenX - 55, screenY);
            this.particles.addNitroFlame(screenX + 55, screenY);
        }
    }

    checkCollisions(dt) {
        if (this.nearMissCooldown > 0) {
            this.nearMissCooldown -= dt;
        }

        const collision = this.traffic.checkCollision(this.physics.distanceTravelled, this.physics.positionX);

        if (collision.collided) {
            // Impacto com outro carro
            this.physics.applyImpact(0.45);
            this.audio.playCrash(1.0);
            this.camera.shake = 0.6; // Tremor violento da câmera

            // Faíscas no ponto de colisão
            const screenX = this.canvas.width / 2;
            const screenY = this.canvas.height * 0.8;
            this.particles.addSparks(screenX, screenY, 35);
        } else if (collision.nearMiss && this.nearMissCooldown <= 0 && this.physics.getSpeedKmh() > 110) {
            // Ultrapassagem no limite (Near Miss)
            this.hud.triggerNearMiss();
            this.physics.nitroAmount = Math.min(this.physics.nitroCapacity, this.physics.nitroAmount + 20);
            this.nearMissCooldown = 1.0;
        }
    }

    updateCamera(dt) {
        // Amortecimento lateral da câmera (atraso para sensação de peso)
        const targetLagX = this.physics.positionX * 0.88;
        this.camera.lagX += (targetLagX - this.camera.lagX) * 12.0 * dt;

        // Tremor em alta velocidade e em batidas
        const speedRatio = this.physics.speed / this.physics.maxSpeed;
        let shakeAmount = 0;
        if (speedRatio > 0.65) {
            shakeAmount += Math.pow((speedRatio - 0.65) / 0.35, 2) * 3.5;
        }
        if (this.camera.shake > 0) {
            shakeAmount += this.camera.shake * 25;
            this.camera.shake = Math.max(0, this.camera.shake - dt * 2.5);
        }

        this.camera.currentShakeX = (Math.random() * 2 - 1) * shakeAmount;
        this.camera.currentShakeY = (Math.random() * 2 - 1) * shakeAmount;
    }

    toggleCamera() {
        if (this.camera.mode === 'chase_close') {
            this.camera.mode = 'chase_far';
            this.road.cameraHeight = 1350;
            this.road.cameraDepth = 0.72;
        } else if (this.camera.mode === 'chase_far') {
            this.camera.mode = 'bumper';
            this.road.cameraHeight = 650;
            this.road.cameraDepth = 0.95;
        } else {
            this.camera.mode = 'chase_close';
            this.road.cameraHeight = 1100;
            this.road.cameraDepth = 0.84;
        }
    }

    render() {
        const width = this.canvas.width;
        const height = this.canvas.height;

        this.ctx.save();

        // Aplica tremor da câmera
        if (this.camera.currentShakeX || this.camera.currentShakeY) {
            this.ctx.translate(this.camera.currentShakeX, this.camera.currentShakeY);
        }

        // 1. Renderiza Céu e Skyline da Cidade em Paralaxe
        this.renderSkyline(width, height);

        // 2. Renderiza a Pista Pseudo-3D
        this.road.render(
            this.ctx,
            width,
            height,
            this.physics.distanceTravelled,
            this.camera.lagX,
            this.physics.pitch,
            this.physics.roll,
            this.controls.keys.headlights
        );

        // 3. Renderiza o Carro do Jogador (se não estiver em modo capô/bumper)
        if (this.camera.mode !== 'bumper') {
            this.renderPlayerCar(width, height);
        }

        // 4. Renderiza Sistema de Partículas (fumaça, faíscas, nitro)
        this.particles.render(this.ctx);

        // 5. Linhas de velocidade (Speed warp) em velocidades extremas (> 250 km/h)
        if (this.physics.getSpeedKmh() > 240) {
            this.renderSpeedWarp(width, height);
        }

        this.ctx.restore();

        // 6. Espelho retrovisor
        this.renderRearMirror();
    }

    renderRearMirror() {
        if (!this.mirrorCtx || !this.mirrorCanvas) return;
        const mCtx = this.mirrorCtx;
        const mw = this.mirrorCanvas.width;
        const mh = this.mirrorCanvas.height;

        // Céu do retrovisor
        mCtx.fillStyle = (this.road.timeOfDay === 'night') ? '#090d16' : '#2d1b2e';
        mCtx.fillRect(0, 0, mw, mh * 0.5);

        // Asfalto do retrovisor
        mCtx.fillStyle = '#1c1e24';
        mCtx.fillRect(0, mh * 0.5, mw, mh * 0.5);

        // Linhas de faixa do retrovisor em perspectiva invertida
        mCtx.fillStyle = '#e2e8f0';
        const vanishX = mw * 0.5 - this.physics.positionX * 30;
        mCtx.beginPath();
        mCtx.moveTo(vanishX - 8, mh * 0.5);
        mCtx.lineTo(vanishX + 8, mh * 0.5);
        mCtx.lineTo(mw * 0.65, mh);
        mCtx.lineTo(mw * 0.55, mh);
        mCtx.closePath();
        mCtx.fill();

        // Carros do tráfego atrás do jogador
        const playerZ = this.physics.distanceTravelled;
        for (let i = 0; i < this.traffic.cars.length; i++) {
            const car = this.traffic.cars[i];
            // Carros que estão entre 0 e 500m atrás
            let distBehind = playerZ - car.z;
            if (distBehind < 0) distBehind += this.road.trackLength;

            if (distBehind > 10 && distBehind < 550) {
                const scale = 1 - (distBehind / 550);
                const carX = vanishX + (car.offset * mw * 0.45 * scale);
                const carY = mh * 0.5 + (mh * 0.45 * scale);
                const carW = Math.max(6, 45 * scale);
                const carH = Math.max(3, 24 * scale);

                // Carro visto de frente
                mCtx.fillStyle = car.color;
                mCtx.fillRect(carX - carW / 2, carY - carH, carW, carH);

                // Faróis dianteiros do carro atrás
                mCtx.fillStyle = '#fef08a';
                mCtx.fillRect(carX - carW * 0.45, carY - carH * 0.4, carW * 0.22, carH * 0.25);
                mCtx.fillRect(carX + carW * 0.23, carY - carH * 0.4, carW * 0.22, carH * 0.25);
            }
        }
    }

    renderSkyline(width, height) {
        const horizonY = height * 0.48;

        // Gradiente do Céu (Dusk / Golden Hour esportivo)
        const skyGrad = this.ctx.createLinearGradient(0, 0, 0, horizonY);
        if (this.road.timeOfDay === 'dusk') {
            skyGrad.addColorStop(0, '#0f172a');
            skyGrad.addColorStop(0.45, '#3b1c32');
            skyGrad.addColorStop(0.75, '#be3a34');
            skyGrad.addColorStop(1, '#f97316');
        } else if (this.road.timeOfDay === 'night') {
            skyGrad.addColorStop(0, '#030712');
            skyGrad.addColorStop(0.65, '#0b1329');
            skyGrad.addColorStop(1, '#1e293b');
        } else {
            skyGrad.addColorStop(0, '#1e3a8a');
            skyGrad.addColorStop(0.6, '#38bdf8');
            skyGrad.addColorStop(1, '#bae6fd');
        }

        this.ctx.fillStyle = skyGrad;
        this.ctx.fillRect(0, 0, width, horizonY + 2);

        // Camada 1: Montanhas distantes em silhueta
        const curveOffset = this.physics.positionX * 60;
        this.ctx.fillStyle = (this.road.timeOfDay === 'night') ? '#080d1a' : '#231226';
        this.ctx.beginPath();
        this.ctx.moveTo(0, horizonY);
        for (let x = 0; x <= width; x += 80) {
            const h = Math.sin((x + curveOffset) * 0.003) * 60 + Math.cos(x * 0.008) * 35;
            this.ctx.lineTo(x, horizonY - 45 - h);
        }
        this.ctx.lineTo(width, horizonY);
        this.ctx.closePath();
        this.ctx.fill();

        // Camada 2: Cidade / Arranha-céus com janelas iluminadas
        this.renderCityBuildings(width, horizonY, curveOffset);
    }

    renderCityBuildings(width, horizonY, curveOffset) {
        const buildingColor = (this.road.timeOfDay === 'night') ? '#090e17' : '#1b1424';
        this.ctx.fillStyle = buildingColor;

        const bWidth = 90;
        const totalBuildings = Math.ceil(width / bWidth) + 4;
        const shift = ((curveOffset * 0.6) % bWidth) - bWidth;

        for (let i = 0; i < totalBuildings; i++) {
            const bx = i * bWidth + shift;
            // Altura pseudo-aleatória estável por índice
            const seed = (i * 1234567) % 100;
            const bh = 70 + (seed % 140);
            const by = horizonY - bh;

            this.ctx.fillRect(bx, by, bWidth - 6, bh);

            // Janelas brilhantes dos prédios
            if (this.road.timeOfDay !== 'day') {
                this.ctx.fillStyle = (i % 2 === 0) ? '#fef08a' : '#38bdf8';
                for (let wy = by + 12; wy < horizonY - 10; wy += 16) {
                    for (let wx = bx + 10; wx < bx + bWidth - 16; wx += 14) {
                        if (((wx + wy) % 7) > 2) {
                            this.ctx.fillRect(wx, wy, 4, 6);
                        }
                    }
                }
                this.ctx.fillStyle = buildingColor;
            }
        }
    }

    renderPlayerCar(width, height) {
        const isBraking = this.controls.keys.brake > 0;
        const isTurning = this.physics.steeringAngle;

        // Posição na tela do carro
        // Ponto de ancoragem: centro inferior da tela
        const carY = height * 0.88;
        const carX = width / 2 + (this.physics.positionX - this.camera.lagX) * (width / 2.2);

        // Dimensões do sprite
        const carWidth = Math.min(480, width * 0.38);
        const carHeight = carWidth * (407 / 846);

        this.ctx.save();
        this.ctx.translate(carX, carY);

        // Dinâmica de rolagem da carroceria (Body Roll em curvas)
        this.ctx.rotate(this.physics.roll);

        // Efeito de afundamento do nariz ou traseira (Pitch)
        this.ctx.scale(1.0, 1.0 + this.physics.pitch * 0.8);

        // Sombra realista no solo
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
        this.ctx.beginPath();
        this.ctx.ellipse(0, 4, carWidth * 0.52, carHeight * 0.16, 0, 0, Math.PI * 2);
        this.ctx.fill();

        // Renderiza o Carro Selecionado
        if (this.playerCarType === 'orange' && this.carSprites.orange.complete && this.carSprites.orange.naturalWidth > 0) {
            // Desenha o sprite do usuário (Veloce GT Orange)
            this.ctx.drawImage(
                this.carSprites.orange,
                -carWidth / 2,
                -carHeight,
                carWidth,
                carHeight
            );

            // Efeito dinâmico de lanternas e luz de freio sobre o sprite
            this.renderBrakeLights(carWidth, carHeight, isBraking);
        } else {
            // Renderizador procedural vetorial/pixel-art de alta fidelidade
            this.drawProceduralSupercar(carWidth, carHeight, isBraking);
        }

        this.ctx.restore();
    }

    renderBrakeLights(w, h, isBraking) {
        // Coordenadas das lanternas traseiras no modelo Veloce GT
        const leftLightX = -w * 0.30;
        const rightLightX = w * 0.22;
        const lightY = -h * 0.52;
        const lightW = w * 0.14;
        const lightH = h * 0.18;

        if (isBraking) {
            // Brilho intenso de freio (Glow)
            this.ctx.shadowColor = '#ff1100';
            this.ctx.shadowBlur = 24;
            this.ctx.fillStyle = '#ff2200';
            this.ctx.fillRect(leftLightX, lightY, lightW, lightH);
            this.ctx.fillRect(rightLightX, lightY, lightW, lightH);

            // Núcleo branco das lâmpadas
            this.ctx.fillStyle = '#ffffff';
            this.ctx.fillRect(leftLightX + lightW * 0.25, lightY + lightH * 0.25, lightW * 0.5, lightH * 0.5);
            this.ctx.fillRect(rightLightX + lightW * 0.25, lightY + lightH * 0.25, lightW * 0.5, lightH * 0.5);
            this.ctx.shadowBlur = 0;
        } else {
            // Luzes de posição normais
            this.ctx.fillStyle = 'rgba(230, 20, 20, 0.45)';
            this.ctx.fillRect(leftLightX, lightY, lightW, lightH);
            this.ctx.fillRect(rightLightX, lightY, lightW, lightH);
        }
    }

    drawProceduralSupercar(w, h, isBraking) {
        // Renderiza o esportivo Monaco Nero inspirado no sprite do usuário
        // 1. Pneus traseiros ultra-largos
        this.ctx.fillStyle = '#111317';
        this.ctx.fillRect(-w * 0.49, -h * 0.42, w * 0.19, h * 0.42);
        this.ctx.fillRect(w * 0.30, -h * 0.42, w * 0.19, h * 0.42);

        // Textura dos sulcos dos pneus
        this.ctx.fillStyle = '#22262e';
        for (let ty = -h * 0.38; ty < 0; ty += 8) {
            this.ctx.fillRect(-w * 0.49, ty, w * 0.19, 3);
            this.ctx.fillRect(w * 0.30, ty, w * 0.19, 3);
        }

        // 2. Chassi e Carroceria Principal (Cinza Carvão Metálico)
        const bodyColor = (this.playerCarType === 'dark') ? '#27292f' : '#ea580c';
        const shadowColor = (this.playerCarType === 'dark') ? '#1c1d22' : '#c2410c';
        const highlightColor = (this.playerCarType === 'dark') ? '#3c3f47' : '#fb923c';

        // Base inferior da carroceria
        this.ctx.fillStyle = bodyColor;
        this.ctx.beginPath();
        if (this.ctx.roundRect) {
            this.ctx.roundRect(-w * 0.46, -h * 0.88, w * 0.92, h * 0.84, [12, 12, 6, 6]);
        } else {
            this.ctx.rect(-w * 0.46, -h * 0.88, w * 0.92, h * 0.84);
        }
        this.ctx.fill();

        // Linha de luz superior (Highlight)
        this.ctx.fillStyle = highlightColor;
        this.ctx.fillRect(-w * 0.42, -h * 0.88, w * 0.84, 4);

        // 3. Teto e Vidro Traseiro
        this.ctx.fillStyle = '#0e1117';
        this.ctx.beginPath();
        this.ctx.moveTo(-w * 0.35, -h * 0.54);
        this.ctx.lineTo(-w * 0.28, -h * 0.84);
        this.ctx.lineTo(w * 0.28, -h * 0.84);
        this.ctx.lineTo(w * 0.35, -h * 0.54);
        this.ctx.closePath();
        this.ctx.fill();

        // Reflexo do céu no vidro
        this.ctx.fillStyle = 'rgba(147, 197, 253, 0.25)';
        this.ctx.beginPath();
        this.ctx.moveTo(-w * 0.26, -h * 0.82);
        this.ctx.lineTo(w * 0.18, -h * 0.82);
        this.ctx.lineTo(w * 0.25, -h * 0.56);
        this.ctx.lineTo(-w * 0.20, -h * 0.56);
        this.ctx.closePath();
        this.ctx.fill();

        // 4. Grade Central Traseira
        this.ctx.fillStyle = '#16181c';
        this.ctx.fillRect(-w * 0.24, -h * 0.48, w * 0.48, h * 0.18);
        // Emblema cromado no centro
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(-2, -h * 0.42, 4, 6);

        // 5. Lanternas Circulares / Hexagonais Duplas (estilo Ferrari 599 / Nero GT)
        const leftLightX = -w * 0.38;
        const rightLightX = w * 0.24;
        const lightY = -h * 0.49;
        const lightR = h * 0.08;

        if (isBraking) {
            // Luz de freio em alta intensidade (Glow)
            this.ctx.shadowColor = '#ff1100';
            this.ctx.shadowBlur = 28;
            this.ctx.fillStyle = '#ff1e1e';
        } else {
            this.ctx.fillStyle = '#991b1b';
        }

        // Par esquerdo
        this.ctx.beginPath();
        this.ctx.arc(leftLightX, lightY, lightR, 0, Math.PI * 2);
        this.ctx.arc(leftLightX + lightR * 1.6, lightY, lightR, 0, Math.PI * 2);
        // Par direito
        this.ctx.arc(rightLightX, lightY, lightR, 0, Math.PI * 2);
        this.ctx.arc(rightLightX + lightR * 1.6, lightY, lightR, 0, Math.PI * 2);
        this.ctx.fill();

        if (isBraking) {
            // Núcleos brilhantes
            this.ctx.fillStyle = '#ffffff';
            this.ctx.beginPath();
            this.ctx.arc(leftLightX, lightY, lightR * 0.45, 0, Math.PI * 2);
            this.ctx.arc(leftLightX + lightR * 1.6, lightY, lightR * 0.45, 0, Math.PI * 2);
            this.ctx.arc(rightLightX, lightY, lightR * 0.45, 0, Math.PI * 2);
            this.ctx.arc(rightLightX + lightR * 1.6, lightY, lightR * 0.45, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.shadowBlur = 0;
        }

        // 6. Para-choque e Difusor Aerodinâmico Inferior
        this.ctx.fillStyle = '#141518';
        this.ctx.fillRect(-w * 0.45, -h * 0.25, w * 0.9, h * 0.23);

        // Aletas verticais do difusor
        this.ctx.fillStyle = '#22252a';
        for (let fx = -w * 0.2; fx <= w * 0.2; fx += w * 0.1) {
            this.ctx.fillRect(fx, -h * 0.24, 3, h * 0.2);
        }

        // 7. Saídas Duplas de Escapamento (Quatro ponteiras cromadas)
        this.ctx.fillStyle = '#475569';
        // Escapamento esquerdo duplo
        this.ctx.fillRect(-w * 0.38, -h * 0.18, w * 0.05, h * 0.1);
        this.ctx.fillRect(-w * 0.32, -h * 0.18, w * 0.05, h * 0.1);
        // Escapamento direito duplo
        this.ctx.fillRect(w * 0.27, -h * 0.18, w * 0.05, h * 0.1);
        this.ctx.fillRect(w * 0.33, -h * 0.18, w * 0.05, h * 0.1);

        // Placa
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(-w * 0.10, -h * 0.22, w * 0.20, h * 0.09);
        this.ctx.fillStyle = '#000000';
        this.ctx.fillRect(-w * 0.08, -h * 0.20, w * 0.16, h * 0.05);

        // Espelhos retrovisores externos com reflexo
        this.ctx.fillStyle = bodyColor;
        this.ctx.fillRect(-w * 0.50, -h * 0.62, w * 0.09, h * 0.07);
        this.ctx.fillRect(w * 0.41, -h * 0.62, w * 0.09, h * 0.07);
        this.ctx.fillStyle = '#60a5fa';
        this.ctx.fillRect(-w * 0.49, -h * 0.61, w * 0.07, h * 0.05);
        this.ctx.fillRect(w * 0.42, -h * 0.61, w * 0.07, h * 0.05);
    }

    renderSpeedWarp(width, height) {
        const speedRatio = (this.physics.getSpeedKmh() - 240) / 100;
        const lineCount = Math.floor(speedRatio * 18);
        this.ctx.strokeStyle = `rgba(255, 255, 255, ${speedRatio * 0.25})`;
        this.ctx.lineWidth = 2;

        const centerX = width / 2;
        const centerY = height * 0.55;

        for (let i = 0; i < lineCount; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist1 = 180 + Math.random() * 200;
            const dist2 = dist1 + 100 + Math.random() * 150;

            this.ctx.beginPath();
            this.ctx.moveTo(centerX + Math.cos(angle) * dist1, centerY + Math.sin(angle) * dist1);
            this.ctx.lineTo(centerX + Math.cos(angle) * dist2, centerY + Math.sin(angle) * dist2);
            this.ctx.stroke();
        }
    }
}

window.GameManager = GameManager;
