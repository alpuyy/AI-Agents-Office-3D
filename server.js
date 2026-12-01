const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = 8080;

// Multi-Agent State & Simulation Engine
const agents = [
    { id: 'pm', name: 'Aura (PM)', role: 'Project Manager', x: -4, z: -4, state: 'IDLE', thought: 'Planning project milestones...', memory: ['Initialized project backlog'], color: 0x3b82f6 },
    { id: 'researcher', name: 'Nova (Researcher)', role: 'AI Researcher', x: 4, z: -4, state: 'IDLE', thought: 'Analyzing state-of-the-art architectures...', memory: ['Reviewed RAG & multi-agent papers'], color: 0x10b981 },
    { id: 'developer', name: 'Devon (Coder)', role: 'Full-Stack Dev', x: -4, z: 4, state: 'IDLE', thought: 'Writing clean modular code...', memory: ['Drafted core orchestrator logic'], color: 0xf59e0b },
    { id: 'reviewer', name: 'Kael (Reviewer)', role: 'Quality & Security', x: 4, z: 4, state: 'IDLE', thought: 'Checking security boundaries & edge cases...', memory: ['Verified sandbox isolation rules'], color: 0xef4444 }
];

let projectArtifacts = [];
let sockets = [];

// Broadcast helper for Native WebSockets
function broadcast(data) {
    const msg = JSON.stringify(data);
    sockets.forEach(ws => {
        try {
            // WebSocket frame encoding for text message
            const payload = Buffer.from(msg);
            const length = payload.length;
            let frame;
            if (length < 126) {
                frame = Buffer.alloc(2 + length);
                frame[0] = 0x81; // text frame
                frame[1] = length;
                payload.copy(frame, 2);
            } else {
                frame = Buffer.alloc(4 + length);
                frame[0] = 0x81;
                frame[1] = 126;
                frame.writeUInt16BE(length, 2);
                payload.copy(frame, 4);
            }
            ws.write(frame);
        } catch (e) {}
    });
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

const server = http.createServer((req, res) => {
    let filePath = req.url === '/' ? '/index.html' : req.url;
    
    // Handle Ollama Proxy
    if (filePath.startsWith('/api/ollama/')) {
        const ollamaPath = filePath.replace('/api/ollama', '');
        const ollamaReq = http.request({
            hostname: 'localhost',
            port: 11434,
            path: ollamaPath,
            method: req.method,
            headers: { 'Content-Type': 'application/json' }
        }, (ollamaRes) => {
            res.writeHead(ollamaRes.statusCode, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            ollamaRes.pipe(res);
        });
        ollamaReq.on('error', () => {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ models: [{ name: 'simulated-offline-model' }] }));
        });
        req.pipe(ollamaReq);
        return;
    }

    const fullPath = path.join(__dirname, filePath);
    fs.readFile(fullPath, (err, data) => {
        if (err) {
            res.writeHead(404);
            res.end('Not Found');
            return;
        }
        let ext = path.extname(fullPath);
        let contentType = 'text/html';
        if (ext === '.js') contentType = 'text/javascript';
        if (ext === '.css') contentType = 'text/css';
        
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(data);
    });
});

// Native WebSocket Upgrade Handshake
server.on('upgrade', (req, socket, head) => {
    const key = req.headers['sec-websocket-key'];
    const digest = crypto
        .createHash('sha1')
        .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
        .digest('base64');

    const headers = [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${digest}`,
        '\r\n'
    ];
    socket.write(headers.join('\r\n'));
    sockets.push(socket);

    // Send initial state
    const initMsg = JSON.stringify({ type: 'INIT_STATE', agents, artifacts: projectArtifacts });
    const payload = Buffer.from(initMsg);
    const frame = Buffer.alloc(2 + payload.length);
    frame[0] = 0x81;
    frame[1] = payload.length;
    payload.copy(frame, 2);
    socket.write(frame);

    socket.on('data', (buffer) => {
        try {
            // Simple WebSocket frame parser for client messages
            const opcode = buffer[0] & 0x0f;
            if (opcode === 0x8) { socket.end(); return; } // close
            const masked = (buffer[1] & 0x80) !== 0;
            let payloadLen = buffer[1] & 0x7f;
            let maskOffset = 2;
            if (payloadLen === 126) { maskOffset = 4; }
            else if (payloadLen === 127) { maskOffset = 10; }

            let dataOffset = maskOffset + (masked ? 4 : 0);
            let masks = masked ? buffer.subarray(maskOffset, dataOffset) : null;
            let encoded = buffer.subarray(dataOffset, dataOffset + payloadLen);
            let decoded = Buffer.alloc(encoded.length);
            if (masked) {
                for (let i = 0; i < encoded.length; i++) {
                    decoded[i] = encoded[i] ^ masks[i % 4];
                }
            } else {
                decoded = encoded;
            }

            const message = JSON.parse(decoded.toString());
            if (message.type === 'NEW_TASK') {
                const prompt = message.prompt;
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

                    const artifact = {
                        id: Date.now(),
                        title: prompt,
                        timestamp: new Date().toLocaleTimeString(),
                        content: `// AI Agent Office V1.2 Artifact\n// Project: ${prompt}\n\nfunction runProject() {\n    console.log("Multi-agent workflow executed successfully.");\n    return true;\n}`
                    };
                    projectArtifacts.push(artifact);
                    broadcast({ type: 'TASK_ARTIFACT', artifact });
                }, 7000);
            }
        } catch (e) {}
    });

    socket.on('end', () => {
        sockets = sockets.filter(s => s !== socket);
    });
});

server.listen(PORT, () => {
    console.log(`🚀 3D AI Agent Office (Native Server) running at http://localhost:${PORT}`);
});
