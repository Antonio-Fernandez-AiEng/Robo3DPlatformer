---
title: Real-Time 3D Multiplayer PoC
emoji: 🕹️
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 8080
---

# 🕹️ Real-Time 3D Multiplayer PoC 

A real-time 3D multiplayer game proof-of-concept (PoC) built from scratch. Designed to showcase smooth visual feedback, high-performance physics, real-time network synchronization, and a clean modular architecture in TypeScript.

---

### 🚀 Key Technical Features

* **Real-Time Netcode & Synchronization:** Node.js WebSocket backend acting as the central game authority to synchronize player positions (`peer_pos`), item claims, and shared match timers.
* **High-Performance Physics (Wasm):** Integrated **Rapier3D** (Rust-based physics engine compiled to WebAssembly) utilizing static trimesh colliders extracted directly from 3D level geometry (`.glb`).
* **Professional Game Loop:** 60 FPS deterministic game loop featuring a fixed physics accumulator (`fixedDt`) decoupled from rendering frame rates to ensure stable, smooth movement.
* **Graphics & Game Feel:** Built with **Three.js** featuring orbital third-person camera constraints and dynamic gameplay mechanics (such as a magnet power-up with smooth magnetic coin attraction).
* **Strict Typing & Encapsulation:** Developed entirely in **TypeScript** using encapsulation patterns (closures and factory functions) and strict immutability (`as const`).

---

### 🛠️ Tech Stack

* **Frontend:** TypeScript, Vite, Three.js (WebGL).
* **Physics:** `@dimforge/rapier3d-compat` (WebAssembly / Rust).
* **Backend / Networking:** Node.js, WebSockets (`ws`).
* **Assets:** Optimized 3D assets in `.glb` format (Blender).

---

### 📦 Getting Started (Local Development)

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Antonio-Fernandez-AiEng/Robo3DPlatformer.git
   cd your-repository
   ```

2. **Install dependencies:**
   ```bash
   npm install
   cd server && npm install && cd ..
   ```

3. **Start the WebSocket server:**
   ```bash
   npx tsx server/index.ts
   ```

4. **Start the development client (in a separate terminal):**
   ```bash
   npm run dev
   ```

---

### 💡 About
*Developed as a technical prototype to explore the challenges of web-based multiplayer game development and rapid interactive experiences.*
 

