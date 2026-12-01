# AI-Agents-Office-3D

An interactive 3D multi-agent workspace and office simulation (**V1.5 Ultimate Studio**) built with Three.js, Tailwind CSS, and a lightweight native Node.js HTTP/WebSocket server.

## Overview

`AI-Agents-Office-3D` visualizes four autonomous AI agents collaborating inside a neon-lit 3D studio office with zero-clipping workstations, live speech bubbles, an agent inspector, task dispatching, and staged artifact output.

## Key Features

- **3D Studio Environment (`index.html`)**:
  - Built with Three.js (`r128`) and `OrbitControls` (damped camera orbit, zoom bounds `4`–`30`, and polar angle clamping).
  - Four wooden workstations with dual monitors and non-clipping chairs, a central conference table, a whiteboard, shadow-casting directional lighting, and cyan/violet neon point lights.
- **4 Distinct Agent Personalities**:
  - **Aura (`pm`)** — *Project Manager*: Leads strategy and meetings near the whiteboard.
  - **Nova (`researcher`)** — *AI Researcher*: Analytical & curious; gathers specifications and data requirements.
  - **Devon (`developer`)** — *Full-Stack Dev*: Focused coder attached to their workstation.
  - **Kael (`reviewer`)** — *Quality & Security*: Audits code quality and security checks.
- **Interactive HUD & Controls**:
  - **Team Personalities & Inspector**: Click any agent card to inspect their role trait, current status, and live `(X, Z)` coordinates.
  - **Task Dispatcher**: Broadcast a new project prompt from the UI to trigger sequential agent movement, 3D-projected speech bubbles, and generated artifact cards in the **Staged Code & Artifacts** panel.
  - **Simulation Toggle**: Pause or resume autonomous agent movement and animations anytime via **Pause Sim / Resume Sim**.
- **Native Node.js Server & Ollama Proxy (`server.js`)**:
  - Serves static files on `http://localhost:3000` using Node.js built-in modules (`http`, `crypto`, `fs`, `path`) with no external runtime dependencies required.
  - Implements a native RFC 6455 WebSocket upgrade/frame handler supporting `INIT_STATE`, `NEW_TASK`, `AGENT_MOVE`, `AGENT_STATE`, `AGENT_SPEAK`, and `TASK_ARTIFACT` events.
  - Proxies `/api/ollama/*` requests to a local Ollama instance (`http://localhost:11434`), falling back to a simulated offline model response if Ollama is unavailable.

## Project Structure

```text
.
├── index.html          # 3D Three.js frontend, agent animations, and glassmorphism HUD (V1.5 Ultimate)
├── server.js           # Native Node.js HTTP server, WebSocket handler, and /api/ollama/ proxy
├── package.json        # Package metadata and npm start script
├── export_bundle.sh    # Helper script to package the project into a .tar.gz archive
└── README.md           # Project documentation
```

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) installed on your machine.
- *(Optional)* [Ollama](https://ollama.com/) running on `http://localhost:11434` if you use the `/api/ollama/` proxy endpoint.

### Run Locally

1. Clone the repository:
   ```bash
   git clone https://github.com/alpuyy/AI-Agents-Office-3D.git
   cd AI-Agents-Office-3D
   ```

2. *(Optional)* Install `package.json` dependencies:
   ```bash
   npm install
   ```
   > Note: `server.js` relies only on Node.js built-in modules, so `npm start` works even without installing external packages.

3. Start the server:
   ```bash
   npm start
   ```
   Or directly:
   ```bash
   node server.js
   ```

4. Open your browser at:
   ```text
   http://localhost:3000
   ```

## License

MIT
