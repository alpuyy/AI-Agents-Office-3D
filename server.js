const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer, WebSocket } = require('ws');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1'; // hanya komputer ini; ubah dengan sadar bila perlu diakses perangkat lain

// Hanya file ini yang boleh diakses lewat HTTP
const STATIC_FILES = {
    '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
    '/index.html': { file: 'index.html', type: 'text/html; charset=utf-8' }
};

// Hanya endpoint Ollama ini yang diteruskan
const OLLAMA_ALLOWED = new Set(['GET /api/tags', 'POST /api/generate', 'POST /api/chat']);
const OLLAMA_HOST = process.env.OLLAMA_HOST || '127.0.0.1'; // pakai IPv4 eksplisit; "localhost" bisa memilih ::1 di Windows
const OLLAMA_PORT = Number(process.env.OLLAMA_PORT) || 11434;
const MAX_PROXY_BODY = 1024 * 1024; // 1 MB

const MAX_PROMPT_LENGTH = 500;
const MAX_ARTIFACTS = 50;

// Multi-Agent State & Simulation Engine
const agents = [
    { id: 'pm', name: 'Aura (PM)', role: 'Project Manager', x: -4, z: -4, state: 'IDLE', thought: 'Planning project milestones...', memory: ['Initialized project backlog'], color: 0x3b82f6 },
    { id: 'researcher', name: 'Nova (Researcher)', role: 'AI Researcher', x: 4, z: -4, state: 'IDLE', thought: 'Analyzing state-of-the-art architectures...', memory: ['Reviewed RAG & multi-agent papers'], color: 0x10b981 },
    { id: 'developer', name: 'Devon (Coder)', role: 'Full-Stack Dev', x: -4, z: 4, state: 'IDLE', thought: 'Writing clean modular code...', memory: ['Drafted core orchestrator logic'], color: 0xf59e0b },
    { id: 'reviewer', name: 'Kael (Reviewer)', role: 'Quality & Security', x: 4, z: 4, state: 'IDLE', thought: 'Checking security boundaries & edge cases...', memory: ['Verified sandbox isolation rules'], color: 0xef4444 }
];

let projectArtifacts = [];

function send(ws, data) {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}

// Broadcast ke semua klien WebSocket
function broadcast(data) {
    wss.clients.forEach(ws => send(ws, data));
}

// Autonomous Agent Behavior Loop
setInterval(() => {
    agents.forEach(agent => {
        if (Math.random() < 0.3) {
            const destinations = [
                { x: agent.x + (Math.random() * 2 - 1), z: agent.z + (Math.random() * 2 - 1) },
                { x: 0, z: -2 }, // Meeting table
                { x: 2, z: 2 }   // Watercooler
            ];
            const dest = destinations[Math.floor(Math.random() * destinations.length)];
            agent.x = Math.max(-6, Math.min(6, dest.x));
            agent.z = Math.max(-6, Math.min(6, dest.z));
            agent.state = 'WALKING';
            
            broadcast({ type: 'AGENT_MOVE', agentId: agent.id, x: agent.x, z: agent.z, state: agent.state });
            
            setTimeout(() => {
                agent.state = 'WORKING';
                agent.thought = `Working on tasks near (${agent.x.toFixed(1)}, ${agent.z.toFixed(1)})`;
                broadcast({ type: 'AGENT_STATE', agentId: agent.id, state: agent.state, thought: agent.thought });
            }, 1500);
        }
    });
}, 4000);

// Tolak permintaan dari situs lain (dan DNS rebinding saat hanya melayani localhost)
function isAllowed(req) {
    const host = (req.headers.host || '').toLowerCase();
    const loopbackOnly = ['127.0.0.1', 'localhost', '::1'].includes(HOST);
    if (loopbackOnly && !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return false;
    const origin = req.headers.origin;
    if (!origin) return true;
    try {
        return new URL(origin).host === host;
    } catch {
        return false;
    }
}

function reply(res, status, body, type = 'text/plain; charset=utf-8') {
    res.writeHead(status, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' });
    res.end(body);
}

function proxyOllama(req, res, ollamaPath) {
    if (!OLLAMA_ALLOWED.has(`${req.method} ${ollamaPath}`)) {
        reply(res, 403, 'Forbidden');
        return;
    }
    if (Number(req.headers['content-length'] || 0) > MAX_PROXY_BODY) {
        reply(res, 413, 'Payload Too Large');
        req.resume();
        return;
    }

    let tooLarge = false;
    const ollamaReq = http.request({
        hostname: OLLAMA_HOST,
        port: OLLAMA_PORT,
        path: ollamaPath,
        method: req.method,
        headers: { 'Content-Type': 'application/json' }
    }, (ollamaRes) => {
        // Streaming (NDJSON) diteruskan apa adanya
        res.writeHead(ollamaRes.statusCode, { 'Content-Type': ollamaRes.headers['content-type'] || 'application/json', 'X-Content-Type-Options': 'nosniff' });
        ollamaRes.on('error', () => res.destroy());
        ollamaRes.pipe(res);
    });
    ollamaReq.on('error', () => {
        if (tooLarge) return;
        if (res.headersSent) {
            res.destroy();
        } else if (ollamaPath === '/api/tags') {
            // offline: true dipakai halaman untuk beralih ke mode simulasi
            reply(res, 200, JSON.stringify({ offline: true, models: [{ name: 'simulated-offline-model' }] }), 'application/json');
        } else {
            reply(res, 502, JSON.stringify({ error: 'Ollama tidak dapat dihubungi. Jalankan "ollama serve" lalu coba lagi.' }), 'application/json');
        }
    });

    // Batalkan permintaan ke Ollama bila browser menutup koneksi
    res.on('close', () => { if (!res.writableFinished) ollamaReq.destroy(); });

    let size = 0;
    req.on('data', (chunk) => {
        size += chunk.length;
        if (!tooLarge && size > MAX_PROXY_BODY) {
            tooLarge = true;
            req.unpipe(ollamaReq);
            ollamaReq.destroy();
            if (!res.headersSent) reply(res, 413, 'Payload Too Large');
        }
    });
    req.pipe(ollamaReq);
}

const server = http.createServer((req, res) => {
    if (!isAllowed(req)) {
        reply(res, 403, 'Forbidden');
        return;
    }

    const pathname = req.url.split('?')[0];

    // Handle Ollama Proxy
    if (pathname.startsWith('/api/ollama/')) {
        proxyOllama(req, res, pathname.slice('/api/ollama'.length));
        return;
    }

    if (!Object.hasOwn(STATIC_FILES, pathname)) {
        reply(res, 404, 'Not Found');
        return;
    }

    const { file, type } = STATIC_FILES[pathname];
    fs.readFile(path.join(__dirname, file), (err, data) => {
        if (err) {
            reply(res, 404, 'Not Found');
            return;
        }
        reply(res, 200, data, type);
    });
});

// WebSocket (library ws menangani handshake, framing, dan fragmentasi)
const wss = new WebSocketServer({
    server,
    maxPayload: 16 * 1024,
    verifyClient: ({ req }) => isAllowed(req)
});

function runTask(prompt) {
    broadcast({ type: 'AGENT_SPEAK', agentId: 'pm', text: `New Project: "${prompt}". Let's build it!` });

    setTimeout(() => {
        broadcast({ type: 'AGENT_STATE', agentId: 'researcher', state: 'WORKING' });
        broadcast({ type: 'AGENT_SPEAK', agentId: 'researcher', text: 'Researched optimal tech stack & architecture.' });
    }, 2000);

    setTimeout(() => {
        broadcast({ type: 'AGENT_STATE', agentId: 'developer', state: 'WORKING' });
        broadcast({ type: 'AGENT_SPEAK', agentId: 'developer', text: 'Implementation coded and staged successfully.' });
    }, 4500);

    setTimeout(() => {
        broadcast({ type: 'AGENT_STATE', agentId: 'reviewer', state: 'WORKING' });
        broadcast({ type: 'AGENT_SPEAK', agentId: 'reviewer', text: 'Code review and security audit passed.' });

        // Baris baru pada prompt tidak boleh keluar dari komentar kode
        const oneLine = prompt.replace(/[\r\n\u2028\u2029]+/g, ' ');
        const artifact = {
            id: Date.now(),
            title: prompt,
            timestamp: new Date().toLocaleTimeString(),
            content: `// AI Agent Office V1.2 Artifact\n// Project: ${oneLine}\n\nfunction runProject() {\n    console.log("Multi-agent workflow executed successfully.");\n    return true;\n}`
        };
        projectArtifacts.push(artifact);
        if (projectArtifacts.length > MAX_ARTIFACTS) projectArtifacts.shift();
        broadcast({ type: 'TASK_ARTIFACT', artifact });
    }, 7000);
}

wss.on('connection', (ws) => {
    // Tanpa handler ini, koneksi yang terputus paksa bisa mematikan server
    ws.on('error', (err) => console.warn('WebSocket error:', err.message));

    send(ws, { type: 'INIT_STATE', agents, artifacts: projectArtifacts });

    ws.on('message', (raw) => {
        let message;
        try {
            message = JSON.parse(raw.toString());
        } catch {
            return;
        }
        if (message?.type !== 'NEW_TASK' || typeof message.prompt !== 'string') return;
        const prompt = message.prompt.trim().slice(0, MAX_PROMPT_LENGTH);
        if (prompt) runTask(prompt);
    });
});

function onServerError(err) {
    console.error('Server gagal berjalan:', err.message);
    process.exit(1);
}
server.on('error', onServerError);
wss.on('error', () => {}); // error yang sama sudah ditangani oleh server

server.listen(PORT, HOST, () => {
    console.log(`🚀 3D AI Agent Office (Native Server) running at http://localhost:${PORT}`);
});
