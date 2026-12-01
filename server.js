const http = require('http');
const WebSocket = require('ws');
const httpProxy = require('http');

const PORT = 8080;

// Simple static file server
const server = http.createServer((req, res) => {
    let filePath = req.url === '/' ? '/index.html' : req.url;
    
    // Handle Ollama proxy request to avoid CORS issues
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
        ollamaReq.on('error', (err) => {
            res.writeHead(503, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Ollama not running locally', details: err.message }));
        });
        req.pipe(ollamaReq);
        return;
    }

    const fs = require('fs');
    const path = require('path');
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
        if (ext === '.json') contentType = 'application/json';
        
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(data);
    });
});

const wss = new WebSocket.Server({ server });

// Multi-Agent State & Simulation Engine
const agents = [
    { id: 'pm', name: 'Aura (PM)', role: 'Project Manager', x: -4, z: -4, state: 'IDLE', thought: 'Planning project milestones...', memory: ['Initialized project backlog'], color: 0x3b82f6 },
    { id: 'researcher', name: 'Nova (Researcher)', role: 'AI Researcher', x: 4, z: -4, state: 'IDLE', thought: 'Analyzing state-of-the-art architectures...', memory: ['Reviewed RAG & multi-agent papers'], color: 0x10b981 },
    { id: 'developer', name: 'Devon (Coder)', role: 'Full-Stack Dev', x: -4, z: 4, state: 'IDLE', thought: 'Writing clean modular code...', memory: ['Drafted core orchestrator logic'], color: 0xf59e0b },
    { id: 'reviewer', name: 'Kael (Reviewer)', role: 'Quality & Security', x: 4, z: 4, state: 'IDLE', thought: 'Checking security boundaries & edge cases...', memory: ['Verified sandbox isolation rules'], color: 0xef4444 }
];

let projectArtifacts = [];
let isRunning = true;

// Broadcast helper
function broadcast(data) {
    const msg = JSON.stringify(data);
    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) client.send(msg);
    });
}

// Autonomous Agent Behavior Loop
setInterval(() => {
    if (!isRunning) return;

    agents.forEach(agent => {
        // Random movement or task execution
        if (Math.random() < 0.3) {
            // Pick a destination (desks, watercooler at 0,0, meeting table at 0,-2)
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

wss.on('connection', (ws) => {
    console.log('Client connected to 3D Agent Office');
    ws.send(JSON.stringify({ type: 'INIT_STATE', agents, artifacts: projectArtifacts }));

    ws.on('message', async (message) => {
        try {
            const data = JSON.parse(message);
            if (data.type === 'NEW_TASK') {
                const taskPrompt = data.prompt;
                broadcast({ type: 'AGENT_SPEAK', agentId: 'pm', text: `New Project Received: "${taskPrompt}". Let's mobilize the team!` });

                // Step 1: Researcher analyzes
                setTimeout(() => {
                    agents[1].state = 'WORKING';
                    agents[1].thought = `Researching optimal approach for: ${taskPrompt}`;
                    agents[1].memory.push(`Researched: ${taskPrompt}`);
                    broadcast({ type: 'AGENT_STATE', agentId: 'researcher', state: 'WORKING', thought: agents[1].thought });
                    broadcast({ type: 'AGENT_SPEAK', agentId: 'researcher', text: 'Analysis complete. Key requirements identified.' });
                }, 2000);

                // Step 2: Developer writes code
                setTimeout(() => {
                    agents[2].state = 'WORKING';
                    agents[2].thought = `Implementing solution for: ${taskPrompt}`;
                    agents[2].memory.push(`Implemented solution for ${taskPrompt}`);
                    broadcast({ type: 'AGENT_STATE', agentId: 'developer', state: 'WORKING', thought: agents[2].thought });
                    broadcast({ type: 'AGENT_SPEAK', agentId: 'developer', text: 'Core implementation drafted in staging workspace.' });
                }, 4500);

                // Step 3: Reviewer checks
                setTimeout(() => {
                    agents[3].state = 'WORKING';
                    agents[3].thought = `Reviewing code security and robustness`;
                    agents[3].memory.push(`Passed security review for ${taskPrompt}`);
                    broadcast({ type: 'AGENT_STATE', agentId: 'reviewer', state: 'WORKING', thought: agents[3].thought });
                    broadcast({ type: 'AGENT_SPEAK', agentId: 'reviewer', text: 'Code review passed with zero vulnerabilities.' });

                    // Generate Artifact
                    const artifact = {
                        id: Date.now(),
                        title: taskPrompt,
                        timestamp: new Date().toLocaleTimeString(),
                        content: `// Generated by AI Agent Office V1.2\n// Task: ${taskPrompt}\n\nfunction executeTask() {\n    console.log("Executing optimized multi-agent workflow...");\n    return { status: "SUCCESS", verified: true };\n}`
                    };
                    projectArtifacts.push(artifact);
                    broadcast({ type: 'TASK_ARTIFACT', artifact });
                }, 7000);
            }
        } catch (e) {
            console.error('Error handling message:', e);
        }
    });
});

server.listen(PORT, () => {
    console.log(`🚀 3D AI Agent Office Server running at http://localhost:${PORT}`);
});
