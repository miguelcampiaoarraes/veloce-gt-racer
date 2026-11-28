/**
 * ParticleSystem - Efeitos Visuais Realistas de Fumaça de Pneu, Chamas de Nitro e Faíscas
 */

class ParticleSystem {
    constructor() {
        this.particles = [];
        this.maxParticles = 300;
    }

    addTireSmoke(x, y, speedRatio, intensity = 1.0) {
        if (this.particles.length >= this.maxParticles) return;
        const count = Math.ceil(intensity * 3);

        for (let i = 0; i < count; i++) {
            this.particles.push({
                type: 'smoke',
                x: x + (Math.random() * 24 - 12),
                y: y + (Math.random() * 8 - 4),
                vx: (Math.random() * 60 - 30),
                vy: -(Math.random() * 40 + 20),
                size: 8 + Math.random() * 12,
                maxSize: 32 + Math.random() * 24,
                alpha: 0.65 * intensity,
                life: 0,
                maxLife: 0.45 + Math.random() * 0.35,
                color: 'rgba(210, 215, 225,'
            });
        }
    }

    addNitroFlame(x, y) {
        // Chamas de nitrogênio azuis e laranjas saindo do escapamento duplo
        for (let i = 0; i < 4; i++) {
            this.particles.push({
                type: 'flame',
                x: x + (Math.random() * 10 - 5),
                y: y + (Math.random() * 12),
                vx: (Math.random() * 20 - 10),
                vy: (Math.random() * 80 + 120), // Jato para trás/baixo
                size: 6 + Math.random() * 8,
                maxSize: 18,
                alpha: 0.9,
                life: 0,
                maxLife: 0.16 + Math.random() * 0.1,
                color: (Math.random() > 0.4) ? 'rgba(56, 189, 248,' : 'rgba(249, 115, 22,'
            });
        }
    }

    addSparks(x, y, count = 15) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 120 + Math.random() * 280;
            this.particles.push({
                type: 'spark',
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: 2 + Math.random() * 3,
                maxSize: 4,
                alpha: 1.0,
                life: 0,
                maxLife: 0.3 + Math.random() * 0.3,
                color: 'rgba(255, 220, 100,'
            });
        }
    }

    update(dt) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.life += dt;

            if (p.life >= p.maxLife) {
                this.particles.splice(i, 1);
                continue;
            }

            p.x += p.vx * dt;
            p.y += p.vy * dt;

            const progress = p.life / p.maxLife;

            if (p.type === 'smoke') {
                p.size += (p.maxSize - p.size) * 4.0 * dt;
                p.alpha = (1 - progress) * 0.6;
            } else if (p.type === 'flame') {
                p.size += 15 * dt;
                p.alpha = (1 - progress);
            } else if (p.type === 'spark') {
                p.vy += 400 * dt; // Gravidade nas faíscas
                p.alpha = (1 - progress);
            }
        }
    }

    render(ctx) {
        for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];
            ctx.fillStyle = `${p.color} ${Math.max(0, p.alpha)})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    clear() {
        this.particles = [];
    }
}

window.ParticleSystem = ParticleSystem;
