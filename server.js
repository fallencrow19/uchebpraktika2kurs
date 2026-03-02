const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');
const path = require('path');

const server = http.createServer((req, res) => {
    let filePath = '.' + req.url;
    if (filePath === './') filePath = './draw.html';
    
    const extname = path.extname(filePath);
    let contentType = 'text/html';
    
    switch (extname) {
        case '.js':
            contentType = 'text/javascript';
            break;
        case '.css':
            contentType = 'text/css';
            break;
        case '.json':
            contentType = 'application/json';
            break;
        case '.png':
            contentType = 'image/png';
            break;
    }
    
    fs.readFile(filePath, (error, content) => {
        if (error) {
            if(error.code == 'ENOENT') {
                res.writeHead(404);
                res.end('File not found');
            } else {
                res.writeHead(500);
                res.end('Server error: ' + error.code);
            }
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content, 'utf-8');
        }
    });
});

const wss = new WebSocket.Server({ server });

// Храним состояние всех клиентов и историю действий
const clients = new Set();
let drawingHistory = [];

wss.on('connection', (ws) => {
    console.log('New client connected');
    clients.add(ws);
    
    // Отправляем историю рисования новому клиенту
    if (drawingHistory.length > 0) {
        ws.send(JSON.stringify({
            type: 'history',
            data: drawingHistory
        }));
    }
    
    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            
            // Рассылаем действие всем клиентам
            clients.forEach((client) => {
                if (client !== ws && client.readyState === WebSocket.OPEN) {
                    client.send(message);
                }
            });
            
            // Сохраняем в историю (кроме команд clear)
            if (data.type !== 'clear') {
                drawingHistory.push(data);
                
                // Ограничиваем историю (чтобы не росла бесконечно)
                if (drawingHistory.length > 1000) {
                    drawingHistory = drawingHistory.slice(-500);
                }
            }
            
        } catch (error) {
            console.error('Error parsing message:', error);
        }
    });
    
    ws.on('close', () => {
        console.log('Client disconnected');
        clients.delete(ws);
    });
    
    ws.on('error', (error) => {
        console.error('WebSocket error:', error);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on http://0.0.0.0:${PORT}`);
    console.log(`Для доступа с телефона откройте в браузере телефона:`);
    console.log(`http://[ВАШ_IP_АДРЕС]:${PORT}`);
    console.log(``);
    console.log(`Чтобы узнать IP адрес компьютера:`);
    console.log(`- Windows: ipconfig (ищите IPv4 адрес)`);
    console.log(`- Mac/Linux: ifconfig или ip addr`);
});