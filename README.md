# 🏎️ Veloce GT - Realistic Behind-the-Car Racer

Um jogo de corrida completo em **HTML5 Canvas, CSS3 e JavaScript puro**, com perspectiva em 3ª pessoa (**Behind the Car**) e experiência de pilotagem realista com estilo visual pixel-art / arcade clássico modernizado.

---

## 📸 Características Principais

- **Perspectiva "Behind" (Chase Camera Realista)**:
  - Câmera traseira com dinâmica de inércia e amortecimento lateral.
  - Zoom de campo de visão (FOV) e vibração em velocidades superiores a 240 km/h.
  - Alternância de 3 modos de câmera com a tecla `C` (*Close Chase*, *Far Chase* e *Bumper/Hood Cam*).
  - Espelho retrovisor funcional no topo da tela renderizando o tráfego que vem atrás.
- **Física Veicular Realista**:
  - Transmissão de 6 marchas (Modo Automático ou Manual sequencial via teclas `Q` e `E`).
  - Curva de torque autêntica com motor V10/V8 (redline em 8.000+ RPM e corte de giro dinâmico).
  - Arrasto aerodinâmico ($F_{drag} = \frac{1}{2} C_d \rho v^2$) e resistência ao rolamento.
  - Simulação de freios com ABS e freio de mão (`ESPAÇO`) para drifts controlados.
  - Transferência de peso: inclinação lateral em curvas (*body roll*) e mergulho na frenagem (*pitch dive*).
  - Sistema de Óxido Nitroso (NOS) com regeneração em ultrapassagens no limite (*Near Miss*).
- **Áudio Procedural em Web Audio API (Sem dependência de arquivos MP3 externos)**:
  - Ronco do motor sintetizado em tempo real baseado na rotação (RPM) e abertura da borboleta.
  - Válvula de alívio do turbo (*Blow-off valve / Stututu*) ao aliviar o acelerador ou trocar marchas.
  - Canto de pneus proporcional ao ângulo de derrapagem (*slip angle*).
  - Ruído de vento aerodinâmico em alta velocidade e som de impacto/colisão metálica.
- **Pista Pseudo-3D Contínua & Tráfego com IA**:
  - Rodovia de 4 faixas com colinas, curvas de alta velocidade e cenários em paralaxe (skyscrapers, montanhas e postes com reflexo).
  - Tráfego autônomo com múltiplos tipos de veículos (sedans, coupes, SUVs) com troca de faixas, setas e luzes de freio.
  - Modos de horário dinâmicos: **Entardecer (Dusk)**, **Noturno com iluminação de faróis (Night)** e **Diurno (Day)**.
- **Cockpit HUD & Telemetria**:
  - Velocímetro digital em KM/H e indicador de marcha.
  - Tacômetro com barra de RPM e alerta vermelho pulsante de corte de giro (*redline*).
  - Medidor de forças G laterais e longitudinais (*Friction Circle*).
  - Controles 100% responsivos para Teclado, Gamepad USB/Bluetooth e Touch na tela para celular/tablet.

---

## 🎮 Controles

| Ação | Teclado | Gamepad | Mobile (Touch) |
| :--- | :--- | :--- | :--- |
| **Acelerar** | `W` ou `Seta ↑` | Gatilho `RT` / `R2` | Pedal "GAS" |
| **Frear / Ré** | `S` ou `Seta ↓` | Gatilho `LT` / `L2` | Pedal "FREIO" |
| **Virar Esquerda / Direita** | `A` / `D` ou `←` / `→` | Analógico Esquerdo / D-Pad | Botões `◀` e `▶` |
| **Freio de Mão (Drift)** | `ESPAÇO` | Botão `A` / `X` | - |
| **Nitro (NOS Boost)** | `SHIFT` ou `N` | Botão `B` / `Y` | Botão "NOS" |
| **Subir / Reduzir Marcha** | `E` (Up) / `Q` (Down) | Botões `RB` / `LB` | Automático / Manual |
| **Alternar Câmera** | `C` | Botão Câmera | Botão 📷 |
| **Ligar/Desligar Faróis** | `L` | - | Botão 💡 |
| **Pausar Jogo** | `ESC` ou `P` | Botão `Start` | Botão ⏸️ |

---

## 📁 Estrutura do Projeto

```text
retro-realistic-racer/
├── index.html          # Estrutura do jogo, HUD, modais e controles
├── style.css           # Glassmorphism cockpit UI e responsividade
├── README.md           # Documentação completa
├── assets/
│   ├── car_orange_trans.png   # Sprite supercarro Veloce GT (Transparente)
│   ├── car_dark.jpg           # Sprite original do supercarro Monaco Nero
│   └── ...
└── js/
    ├── audio.js        # Sintetizador procedural de áudio (Web Audio API)
    ├── physics.js      # Dinâmica veicular, 6 marchas, torque, drift e atrito
    ├── road.js         # Motor gráfico pseudo-3D, elevações, curvas e postes
    ├── traffic.js      # Tráfego inteligente, detecção de colisões e near-miss
    ├── particles.js    # Fumaça de pneus, labaredas de nitro e faíscas
    ├── controls.js     # Unificação de teclado, gamepad e touch
    ├── hud.js          # Telemetria, velocímetro digital, RPM e forças G
    └── game.js         # Loop principal e pipeline de renderização
```

---

## 🚀 Como Executar

### 🌐 Jogar Online (GitHub Pages)
Você pode jogar diretamente no seu navegador através do link:
👉 **[https://miguelcampiaoarraes.github.io/veloce-gt-racer/](https://miguelcampiaoarraes.github.io/veloce-gt-racer/)**

### 💻 Execução Local
Basta abrir o arquivo [index.html](index.html) diretamente em qualquer navegador moderno (Google Chrome, Microsoft Edge, Firefox, Safari ou Opera), ou servir através de qualquer servidor HTTP de sua preferência.
