/**
 * RoadEngine - Motor de Pista Pseudo-3D Realista com Elevações e Curvaturas
 * Renderiza pista tridimensional contínua com colinas, curvas acentuadas,
 * iluminação dinâmica dia/entardecer/noite e postes com reflexo no asfalto.
 */

// Polyfill de compatibilidade para navegadores sem roundRect nativo
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, radii) {
        this.rect(x, y, w, h);
    };
}

class RoadEngine {
    constructor() {
        this.segments = [];
        this.segmentLength = 200; // Comprimento de cada fatia da pista
        this.roadWidth = 2400; // Largura total da pista
        this.lanes = 4; // 4 faixas de rodagem
        this.drawDistance = 280; // Quantos segmentos desenhar à frente da câmera
        this.trackLength = 0;

        // Câmera traseira ("Behind" perspective)
        this.cameraHeight = 1100; // Altura da câmera acima da pista
        this.cameraDepth = 0.84; // Campo de visão (FOV / Projeção Z)
        this.playerZ = 0; // Posição Z do carro relativo à câmera

        // Ambiente & Iluminação
        this.timeOfDay = 'dusk'; // 'day', 'dusk', 'night'
        this.fogDensity = 14;

        this.initTrack();
    }

    project(p, cameraX, cameraY, cameraZ, cameraDepth, width, height, roadWidth) {
        p.camera.x = (p.world.x || 0) - cameraX;
        p.camera.y = (p.world.y || 0) - cameraY;
        p.camera.z = (p.world.z || 0) - cameraZ;
        p.screen.scale = cameraDepth / (p.camera.z || 0.001);
        p.screen.x = Math.round((width / 2) + (p.screen.scale * p.camera.x * width / 2));
        p.screen.y = Math.round((height / 2) - (p.screen.scale * p.camera.y * height / 2));
        p.screen.w = Math.round(p.screen.scale * roadWidth * width / 2);
    }

    addSegment(curve, y) {
        const n = this.segments.length;
        this.segments.push({
            index: n,
            p1: { world: { y: this.lastY(), z: n * this.segmentLength }, camera: {}, screen: {} },
            p2: { world: { y: y, z: (n + 1) * this.segmentLength }, camera: {}, screen: {} },
            curve: curve,
            sprites: [],
            cars: [],
            color: Math.floor(n / 3) % 2 ? {
                road: '#22232a', // Asfalto escuro fosco
                grass: '#1a3020',
                rumble: '#e52b38', // Zebra vermelha esportiva
                lane: '#e8eaed' // Linha branca
            } : {
                road: '#1e1f26', // Variação de textura de asfalto
                grass: '#15271b',
                rumble: '#ffffff', // Zebra branca
                lane: '#1e1f26' // Intervalo entre linhas tracejadas
            }
        });
    }

    lastY() {
        return (this.segments.length === 0) ? 0 : this.segments[this.segments.length - 1].p2.world.y;
    }

    addRoad(enter, hold, leave, curve, y) {
        const startY = this.lastY();
        const endY = startY + (Math.floor(y) * this.segmentLength);
        const total = enter + hold + leave;

        for (let n = 0; n < enter; n++) {
            this.addSegment(this.easeIn(0, curve, n / enter), this.easeInOut(startY, endY, n / total));
        }
        for (let n = 0; n < hold; n++) {
            this.addSegment(curve, this.easeInOut(startY, endY, (enter + n) / total));
        }
        for (let n = 0; n < leave; n++) {
            this.addSegment(this.easeInOut(curve, 0, n / leave), this.easeInOut(startY, endY, (enter + hold + n) / total));
        }
    }

    easeIn(a, b, percent) {
        return a + (b - a) * Math.pow(percent, 2);
    }

    easeInOut(a, b, percent) {
        return a + (b - a) * ((-Math.cos(percent * Math.PI) / 2) + 0.5);
    }

    initTrack() {
        this.segments = [];
        // Constrói um circuito realista com retas de alta velocidade, colinas e curvas de pista
        this.addRoad(50, 50, 50, 0, 0); // Reta de largada plana
        this.addRoad(60, 80, 60, 2.5, 30); // Subida suave virando à direita
        this.addRoad(40, 60, 40, -1.8, -40); // Descida veloz virando à esquerda
        this.addRoad(60, 100, 60, 0, 10); // Reta com pequena colina
        this.addRoad(80, 100, 80, -3.2, 50); // Curva aberta acentuada à esquerda em aclive
        this.addRoad(50, 70, 50, 0, -60); // Descida rápida em alta velocidade
        this.addRoad(70, 120, 70, 3.8, 20); // Curva de alta velocidade à direita
        this.addRoad(60, 90, 60, -2.5, -10); // Curva em S
        this.addRoad(50, 80, 50, 2.0, 0);
        this.addRoad(80, 140, 80, 0, 0); // Longa reta de aceleração máxima (Top Speed Run)
        this.addRoad(60, 80, 60, -3.5, 35); // Curva técnica
        this.addRoad(50, 50, 50, 0, 0); // Retorno à reta final

        this.trackLength = this.segments.length * this.segmentLength;

        // Adiciona elementos cenográficos na beira da estrada
        this.populateScenery();
    }

    populateScenery() {
        for (let n = 10; n < this.segments.length; n += 6) {
            // Postes de luz de alta velocidade a cada 12 segmentos
            if (n % 12 === 0) {
                this.segments[n].sprites.push({
                    type: 'streetlight',
                    offset: -1.35
                });
                this.segments[n].sprites.push({
                    type: 'streetlight',
                    offset: 1.35
                });
            }

            // Palmeiras e árvores urbanas
            if (n % 8 === 0) {
                const side = (n % 16 === 0) ? -1.8 : 1.8;
                this.segments[n].sprites.push({
                    type: (n % 32 === 0) ? 'billboard' : 'palm',
                    offset: side
                });
            }
        }
    }

    findSegment(z) {
        if (!this.segments || this.segments.length === 0) return null;
        let index = Math.floor(z / this.segmentLength) % this.segments.length;
        if (index < 0) index += this.segments.length;
        return this.segments[index];
    }

    /**
     * Renderização da Pista em Canvas
     */
    render(ctx, width, height, cameraPositionZ, playerX, playerPitch, playerRoll, headlightActive) {
        if (!this.segments || this.segments.length === 0) return;
        let baseSegment = this.findSegment(cameraPositionZ);
        if (!baseSegment) baseSegment = this.segments[0];
        if (!baseSegment) return;

        const basePercent = (((cameraPositionZ % this.segmentLength) + this.segmentLength) % this.segmentLength) / this.segmentLength;
        const playerSegment = this.findSegment(cameraPositionZ + this.playerZ) || baseSegment;

        let maxY = height;
        let x = 0;
        let dx = -( (baseSegment.curve || 0) * basePercent );

        const cameraX = playerX * this.roadWidth;
        // Altura dinâmica da câmera reagindo a subidas/descidas e aceleração
        const cameraY = this.cameraHeight + (baseSegment.p1?.world?.y || 0) + (playerPitch * 800);

        // Desenha os segmentos da frente para trás (Painter's Algorithm invertido com clip)
        for (let n = 0; n < this.drawDistance; n++) {
            const segment = this.segments[(baseSegment.index + n) % this.segments.length];
            if (!segment) continue;

            segment.looped = segment.index < baseSegment.index;
            segment.fog = this.calculateFog(n, this.drawDistance);

            this.project(
                segment.p1,
                cameraX - x,
                cameraY,
                cameraPositionZ - (segment.looped ? this.trackLength : 0),
                this.cameraDepth,
                width,
                height,
                this.roadWidth
            );

            this.project(
                segment.p2,
                cameraX - x - dx,
                cameraY,
                cameraPositionZ - (segment.looped ? this.trackLength : 0),
                this.cameraDepth,
                width,
                height,
                this.roadWidth
            );

            x = x + dx;
            dx = dx + (segment.curve || 0);

            if ((segment.p1.camera.z <= this.cameraDepth) ||
                (segment.p2.screen.y >= segment.p1.screen.y) ||
                (segment.p2.screen.y >= maxY)) {
                continue;
            }

            // Renderiza o segmento da estrada
            this.renderSegment(ctx, width, height, segment, headlightActive, n);
            maxY = segment.p1.screen.y;
        }

        // Renderiza objetos da beira da estrada e carros em ordem reversa (do mais distante ao mais próximo)
        for (let n = this.drawDistance - 1; n > 0; n--) {
            const segment = this.segments[(baseSegment.index + n) % this.segments.length];
            if (!segment) continue;

            // Renderiza carros do tráfego nesse segmento
            if (segment.cars && segment.cars.length > 0) {
                for (let c = 0; c < segment.cars.length; c++) {
                    const car = segment.cars[c];
                    car.render(ctx, segment, width, height, this.roadWidth);
                }
            }

            // Renderiza sprites cenográficos
            if (segment.sprites && segment.sprites.length > 0) {
                for (let s = 0; s < segment.sprites.length; s++) {
                    this.renderScenerySprite(ctx, segment, segment.sprites[s], width, height);
                }
            }
        }
    }

            // Renderiza carros do tráfego nesse segmento
            if (segment.cars && segment.cars.length > 0) {
                for (let c = 0; c < segment.cars.length; c++) {
                    const car = segment.cars[c];
                    car.render(ctx, segment, width, height, this.roadWidth);
                }
            }

            // Renderiza sprites cenográficos
            if (segment.sprites && segment.sprites.length > 0) {
                for (let s = 0; s < segment.sprites.length; s++) {
                    this.renderScenerySprite(ctx, segment, segment.sprites[s], width, height);
                }
            }
        }
    }

    calculateFog(distance, maxDistance) {
        return Math.pow(distance / maxDistance, 2.2);
    }

    renderSegment(ctx, width, height, segment, headlightActive, distIndex) {
        const p1 = segment.p1.screen;
        const p2 = segment.p2.screen;

        const r1 = this.rumbleWidth(p1.w, this.lanes);
        const r2 = this.rumbleWidth(p2.w, this.lanes);
        const l1 = this.laneMarkerWidth(p1.w, this.lanes);
        const l2 = this.laneMarkerWidth(p2.w, this.lanes);

        // Cor do asfalto com iluminação e faróis
        let roadColor = segment.color.road;
        if (headlightActive && distIndex < 40) {
            // Farol ilumina o asfalto à frente
            const lightBoost = Math.max(0, 1 - distIndex / 38);
            roadColor = this.brightenColor(roadColor, lightBoost * 45);
        }

        // Grama / Terreno ao redor
        ctx.fillStyle = segment.color.grass;
        ctx.fillRect(0, p2.y, width, p1.y - p2.y);

        // Zebras (Rumble strips)
        this.drawPolygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, segment.color.rumble);
        this.drawPolygon(ctx, p1.x + p1.w, p1.y, p1.x + p1.w + r1, p1.y, p2.x + p2.w + r2, p2.y, p2.x + p2.w, p2.y, segment.color.rumble);

        // Pista de asfalto
        this.drawPolygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, roadColor);

        // Linhas divisórias das faixas (4 faixas = 3 divisórias)
        if (segment.color.lane !== segment.color.road) {
            const laneW1 = (p1.w * 2) / this.lanes;
            const laneW2 = (p2.w * 2) / this.lanes;

            for (let lane = 1; lane < this.lanes; lane++) {
                const laneX1 = p1.x - p1.w + (laneW1 * lane);
                const laneX2 = p2.x - p2.w + (laneW2 * lane);

                this.drawPolygon(
                    ctx,
                    laneX1 - l1 / 2, p1.y,
                    laneX1 + l1 / 2, p1.y,
                    laneX2 + l2 / 2, p2.y,
                    laneX2 - l2 / 2, p2.y,
                    segment.color.lane
                );
            }
        }

        // Neblina atmosférica no horizonte
        if (segment.fog > 0.1) {
            const fogColor = (this.timeOfDay === 'night') ? 'rgba(8, 10, 18,' :
                             (this.timeOfDay === 'dusk') ? 'rgba(45, 25, 48,' : 'rgba(120, 160, 200,';
            ctx.fillStyle = `${fogColor} ${Math.min(0.95, segment.fog * 1.2)})`;
            ctx.fillRect(0, p2.y, width, p1.y - p2.y);
        }
    }

    drawPolygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.lineTo(x4, y4);
        ctx.closePath();
        ctx.fill();
    }

    rumbleWidth(projectedRoadWidth, lanes) {
        return projectedRoadWidth / Math.max(6, 2 * lanes);
    }

    laneMarkerWidth(projectedRoadWidth, lanes) {
        return projectedRoadWidth / 36;
    }

    brightenColor(hex, amount) {
        const num = parseInt(hex.replace('#', ''), 16);
        const r = Math.min(255, (num >> 16) + amount);
        const g = Math.min(255, ((num >> 8) & 0x00FF) + amount);
        const b = Math.min(255, (num & 0x0000FF) + amount);
        return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
    }

    renderScenerySprite(ctx, segment, sprite, width, height) {
        const scale = segment.p1.screen.scale;
        const spriteX = segment.p1.screen.x + (scale * sprite.offset * this.roadWidth * width / 2);
        const spriteY = segment.p1.screen.y;

        if (sprite.type === 'streetlight') {
            this.drawStreetlight(ctx, spriteX, spriteY, scale);
        } else if (sprite.type === 'palm') {
            this.drawPalmTree(ctx, spriteX, spriteY, scale);
        } else if (sprite.type === 'billboard') {
            this.drawBillboard(ctx, spriteX, spriteY, scale);
        }
    }

    drawStreetlight(ctx, x, y, scale) {
        const poleH = 2800 * scale;
        const poleW = Math.max(2, 60 * scale);
        if (poleH < 3) return;

        ctx.fillStyle = '#6d7580';
        ctx.fillRect(x - poleW / 2, y - poleH, poleW, poleH);

        // Haste horizontal
        const armW = 400 * scale;
        ctx.fillRect(x - (armW / 2), y - poleH, armW, poleW * 0.9);

        // Lâmpada brilhante com glow
        const glowR = 260 * scale;
        if (glowR > 2) {
            const glow = ctx.createRadialGradient(x, y - poleH, 0, x, y - poleH, glowR);
            glow.addColorStop(0, 'rgba(255, 230, 150, 0.9)');
            glow.addColorStop(0.4, 'rgba(255, 200, 80, 0.4)');
            glow.addColorStop(1, 'rgba(255, 180, 50, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(x, y - poleH, glowR, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    drawPalmTree(ctx, x, y, scale) {
        const trunkH = 2400 * scale;
        const trunkW = Math.max(3, 80 * scale);
        if (trunkH < 3) return;

        // Tronco
        ctx.fillStyle = '#4a3525';
        ctx.fillRect(x - trunkW / 2, y - trunkH, trunkW, trunkH);

        // Folhas da palmeira estilizada
        ctx.fillStyle = '#1c5e2a';
        const crownR = 650 * scale;
        ctx.beginPath();
        ctx.arc(x, y - trunkH, crownR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#267b37';
        ctx.beginPath();
        ctx.arc(x - crownR * 0.2, y - trunkH - crownR * 0.2, crownR * 0.7, 0, Math.PI * 2);
        ctx.fill();
    }

    drawBillboard(ctx, x, y, scale) {
        const h = 1800 * scale;
        const w = 3200 * scale;
        if (h < 5) return;

        // Pilares de sustentação
        ctx.fillStyle = '#333b42';
        ctx.fillRect(x - w * 0.35, y - h, 40 * scale, h);
        ctx.fillRect(x + w * 0.35, y - h, 40 * scale, h);

        // Painel
        const boardY = y - h - 900 * scale;
        ctx.fillStyle = '#111827';
        ctx.fillRect(x - w / 2, boardY, w, 900 * scale);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = Math.max(1, 10 * scale);
        ctx.strokeRect(x - w / 2, boardY, w, 900 * scale);

        // Texto luminoso no outdoor
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.round(240 * scale)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('VELOCE GT 2026', x, boardY + 450 * scale);
    }
}

window.RoadEngine = RoadEngine;
