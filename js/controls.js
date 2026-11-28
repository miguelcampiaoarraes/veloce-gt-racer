/**
 * ControlsManager - Gerenciador Unificado de Teclado, Gamepad e Touch
 */

class ControlsManager {
    constructor() {
        this.keys = {
            throttle: 0,
            brake: 0,
            steer: 0,
            handbrake: false,
            nitro: false,
            shiftUp: false,
            shiftDown: false,
            headlights: false,
            cameraToggle: false,
            pause: false
        };

        this.rawKeys = {};
        this.touchInputs = {
            throttle: 0,
            brake: 0,
            steer: 0,
            nitro: false,
            handbrake: false
        };

        this.gamepadIndex = null;
        this.initKeyboard();
        this.initGamepad();
    }

    initKeyboard() {
        window.addEventListener('keydown', (e) => {
            this.rawKeys[e.code] = true;

            // Previne scroll da barra de espaço e setas
            if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
                e.preventDefault();
            }

            if (e.code === 'KeyC') {
                this.keys.cameraToggle = true;
            }
            if (e.code === 'KeyL') {
                this.keys.headlights = !this.keys.headlights;
            }
            if (e.code === 'Escape' || e.code === 'KeyP') {
                this.keys.pause = true;
            }
        });

        window.addEventListener('keyup', (e) => {
            this.rawKeys[e.code] = false;
        });
    }

    initGamepad() {
        window.addEventListener('gamepadconnected', (e) => {
            console.log('Gamepad conectado:', e.gamepad.id);
            this.gamepadIndex = e.gamepad.index;
        });

        window.addEventListener('gamepaddisconnected', (e) => {
            console.log('Gamepad desconectado');
            if (this.gamepadIndex === e.gamepad.index) {
                this.gamepadIndex = null;
            }
        });
    }

    poll() {
        // 1. Teclado
        let throttle = 0;
        let brake = 0;
        let steer = 0;

        if (this.rawKeys['KeyW'] || this.rawKeys['ArrowUp']) throttle = 1.0;
        if (this.rawKeys['KeyS'] || this.rawKeys['ArrowDown']) brake = 1.0;
        if (this.rawKeys['KeyA'] || this.rawKeys['ArrowLeft']) steer -= 1.0;
        if (this.rawKeys['KeyD'] || this.rawKeys['ArrowRight']) steer += 1.0;

        const handbrake = !!this.rawKeys['Space'];
        const nitro = !!(this.rawKeys['ShiftLeft'] || this.rawKeys['ShiftRight'] || this.rawKeys['KeyN']);
        const shiftUp = !!this.rawKeys['KeyE'];
        const shiftDown = !!this.rawKeys['KeyQ'];

        // 2. Gamepad
        if (this.gamepadIndex !== null) {
            const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
            const gp = gamepads[this.gamepadIndex];
            if (gp) {
                // Eixo X analógico ou D-Pad
                const axisX = gp.axes[0];
                if (Math.abs(axisX) > 0.15) {
                    steer = axisX;
                } else if (gp.buttons[14]?.pressed) {
                    steer = -1.0; // Dpad left
                } else if (gp.buttons[15]?.pressed) {
                    steer = 1.0; // Dpad right
                }

                // Gatilhos RT / R2 (Aceleração analógica)
                if (gp.buttons[7]) {
                    throttle = Math.max(throttle, gp.buttons[7].value);
                } else if (gp.buttons[0]?.pressed) {
                    throttle = 1.0;
                }

                // Gatilhos LT / L2 (Freio analógico)
                if (gp.buttons[6]) {
                    brake = Math.max(brake, gp.buttons[6].value);
                } else if (gp.buttons[2]?.pressed) {
                    brake = 1.0;
                }
            }
        }

        // 3. Touch
        throttle = Math.max(throttle, this.touchInputs.throttle);
        brake = Math.max(brake, this.touchInputs.brake);
        if (this.touchInputs.steer !== 0) steer = this.touchInputs.steer;

        this.keys.throttle = throttle;
        this.keys.brake = brake;
        this.keys.steer = steer;
        this.keys.handbrake = handbrake || this.touchInputs.handbrake;
        this.keys.nitro = nitro || this.touchInputs.nitro;
        this.keys.shiftUp = shiftUp;
        this.keys.shiftDown = shiftDown;

        return this.keys;
    }

    consumeCameraToggle() {
        const val = this.keys.cameraToggle;
        this.keys.cameraToggle = false;
        return val;
    }

    consumePause() {
        const val = this.keys.pause;
        this.keys.pause = false;
        return val;
    }
}

window.ControlsManager = ControlsManager;
