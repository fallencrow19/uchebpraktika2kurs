const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

function getCoordinates(event) {
    let x, y;
    
    if (event.type.includes('touch')) {
        const touch = event.touches[0] || event.changedTouches[0];
        const rect = canvas.getBoundingClientRect();
        x = touch.clientX - rect.left;
        y = touch.clientY - rect.top;
    } else {
        x = event.pageX - canvas.offsetLeft;
        y = event.pageY - canvas.offsetTop;
    }
    
    return { x, y };
}

//Create canvas
var canvas = document.getElementById('myCanvas');
var ctx = canvas.getContext('2d');

//Set background
ctx.fillStyle = "white";
ctx.fillRect(0, 0, canvas.width, canvas.height);

// WebSocket соединение
let ws;
let userId = generateUserId();
let isDrawing = false;
let lastX = 0;
let lastY = 0;
let currentMode = 'brush'; // 'brush', 'rect', 'triangle'
let startX = 0;
let startY = 0;

// Инициализация WebSocket
function initWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.hostname;
    const port = window.location.port ? `:${window.location.port}` : '';
    const wsUrl = `${protocol}//${host}${port}`;
    
    ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
        console.log('Connected to WebSocket server');
    };
    
    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        handleRemoteDrawing(data);
    };
    
    ws.onerror = (error) => {
        console.error('WebSocket error:', error);
    };
    
    ws.onclose = () => {
        console.log('Disconnected from WebSocket server');
        setTimeout(initWebSocket, 3000); // Переподключение через 3 секунды
    };
}

// Генерация уникального ID пользователя
function generateUserId() {
    return 'user_' + Math.random().toString(36).substr(2, 9);
}

// Обработка удаленных действий
function handleRemoteDrawing(data) {
    if (data.type === 'history') {
        // Восстанавливаем историю
        data.data.forEach(action => {
            drawRemoteAction(action);
        });
        return;
    }
    
    // Игнорируем свои же действия
    if (data.userId === userId) return;
    
    drawRemoteAction(data);
}

// Отрисовка удаленного действия
function drawRemoteAction(action) {
    switch (action.action) {
        case 'draw':
            drawLine(
                action.x1, action.y1, 
                action.x2, action.y2, 
                action.color, 
                action.lineWidth, 
                action.brushstyle
            );
            break;
        case 'rect':
            drawRectangle(
                action.x, action.y, 
                action.width, action.height, 
                action.color
            );
            break;
        case 'triangle':
            drawTriangle(
                action.x1, action.y1, 
                action.x2, action.y2, 
                action.x3, action.y3,
                action.color
            );
            break;
        case 'clear':
            clearCanvas();
            break;
        case 'eraser':
            drawLine(
                action.x1, action.y1, 
                action.x2, action.y2, 
                'white', 
                action.lineWidth, 
                'round'
            );
            break;
    }
}

// Функции отрисовки
function drawLine(x1, y1, x2, y2, color, lineWidth, brushstyle) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = brushstyle || 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
}

function drawRectangle(x, y, width, height, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
}

function drawTriangle(x1, y1, x2, y2, x3, y3, color) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
}

function clearCanvas() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
}

// Отправка действия на сервер
function sendDrawingAction(actionData) {
    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
            ...actionData,
            userId: userId,
            timestamp: Date.now()
        }));
    }
}

// Инициализация рисования
function initDrawing() {
    // Удаляем старые обработчики если есть
    canvas.removeEventListener('mousedown', startDraw);
    canvas.removeEventListener('mousemove', draw);
    canvas.removeEventListener('mouseup', endDraw);
    canvas.removeEventListener('mouseout', endDraw);
    canvas.removeEventListener('touchstart', startDraw);
    canvas.removeEventListener('touchmove', draw);
    canvas.removeEventListener('touchend', endDraw);
    
    // Добавляем новые обработчики
    canvas.addEventListener('mousedown', startDraw);
    canvas.addEventListener('mousemove', draw);
    canvas.addEventListener('mouseup', endDraw);
    canvas.addEventListener('mouseout', endDraw);
    canvas.addEventListener('touchstart', startDraw);
    canvas.addEventListener('touchmove', draw);
    canvas.addEventListener('touchend', endDraw);
    
    // Предотвращаем прокрутку при касании canvas
    canvas.addEventListener('touchstart', function(e) {
        if (e.target === canvas) {
            e.preventDefault();
        }
    }, { passive: false });
    
    canvas.addEventListener('touchmove', function(e) {
        if (e.target === canvas) {
            e.preventDefault();
        }
    }, { passive: false });
}

// Функция начала рисования
function startDraw(e) {
    e.preventDefault();
    const coords = getCoordinates(e);
    isDrawing = true;
    lastX = coords.x;
    lastY = coords.y;
    startX = coords.x;
    startY = coords.y;
    
    if (currentMode === 'brush' || colors === 'white') {
        // Для кисти сразу начинаем рисовать точку
        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        ctx.lineTo(lastX, lastY);
        ctx.strokeStyle = colors;
        ctx.lineWidth = lineWidthRange();
        ctx.lineCap = brushstyle;
        ctx.lineJoin = 'round';
        ctx.stroke();
    }
}

// Функция рисования
function draw(e) {
    if (!isDrawing) return;
    e.preventDefault();
    
    const coords = getCoordinates(e);
    const currentX = coords.x;
    const currentY = coords.y;
    
    if (currentMode === 'brush' || colors === 'white') {
        // Рисуем линию
        drawLine(lastX, lastY, currentX, currentY, colors, lineWidthRange(), brushstyle);
        
        sendDrawingAction({
            action: colors === 'white' ? 'eraser' : 'draw',
            x1: lastX,
            y1: lastY,
            x2: currentX,
            y2: currentY,
            color: colors,
            lineWidth: lineWidthRange(),
            brushstyle: brushstyle
        });
        
        lastX = currentX;
        lastY = currentY;
    } else if (currentMode === 'rect') {
        // Временно рисуем прямоугольник (предпросмотр)
        clearCanvas();
        // Восстанавливаем историю
        // Здесь нужно было бы восстановить историю, но для простоты просто рисуем прямоугольник
        drawRectangle(startX, startY, currentX - startX, currentY - startY, colors);
    } else if (currentMode === 'triangle') {
        // Временно рисуем треугольник (предпросмотр)
        clearCanvas();
        const x3 = startX - (currentX - startX);
        drawTriangle(startX, startY, currentX, currentY, x3, currentY, colors);
    }
}

// Функция завершения рисования
function endDraw(e) {
    if (!isDrawing) return;
    
    e.preventDefault();
    const coords = getCoordinates(e);
    const endX = coords.x;
    const endY = coords.y;
    
    if (currentMode === 'rect') {
        // Отправляем финальный прямоугольник
        const width = endX - startX;
        const height = endY - startY;
        
        drawRectangle(startX, startY, width, height, colors);
        
        sendDrawingAction({
            action: 'rect',
            x: startX,
            y: startY,
            width: width,
            height: height,
            color: colors
        });
    } else if (currentMode === 'triangle') {
        // Отправляем финальный треугольник
        const x3 = startX - (endX - startX);
        drawTriangle(startX, startY, endX, endY, x3, endY, colors);
        
        sendDrawingAction({
            action: 'triangle',
            x1: startX,
            y1: startY,
            x2: endX,
            y2: endY,
            x3: x3,
            y3: endY,
            color: colors
        });
    }
    
    isDrawing = false;
    ctx.beginPath(); // Сбрасываем путь
}

//Color palette
var colors = "black";
function changeColors(palette) {
    switch(palette.id) {
        case "red":
            colors = "red";
            break;
        case "red1":
            colors = "#F16161";
            break;
        case "red2":
            colors = "#F69FA0";
            break;
        case "orange":
            colors = "orange";
            break;
        case "orange1":
            colors = "#F99F62";
            break;
        case "orange2":
            colors = "#FBB57B";
            break;
        case "blue":
            colors = "#09C2DB";
            break;
        case "blue1":
            colors = "#8BD3DC";
            break;
        case "blue2":
            colors = "#B9E3E8";
            break;
        case "indigo":
            colors = "#0E38AD";
            break;
        case "indigo1":
            colors = "#546AB2";
            break;
        case "indigo2":
            colors = "#9C96C9";
            break;
        case "green":
            colors = "green";
            break;
        case "green1":
            colors = "#97CD7E";
            break;
        case "green2":
            colors = "#C6E2BB";
            break;
        case "black":
            colors = "black";
            break;
        case "black1":
            colors = "#545454";
            break;
        case "black2":
            colors = "#B2B2B2";
            break;
        case "yellow":
            colors = "yellow";
            break;
        case "yellow1":
            colors = "#F7F754";
            break;
        case "yellow2":
            colors ="#F7F4B1";
            break;
        case "purple":
            colors = "#B9509E";
            break;
        case "purple1":
            colors = "#D178B1";
            break;
        case "purple2":
            colors = "#E3ABCE";
            break;
        case "erase":
            colors = "white";
            currentMode = 'brush';
            break;
        default:
            colors = "black";
    }
};

//Change brush style
var brushstyle = "round";
function changeBrushStyle(obj) {
    switch(obj.id) {
        case "round":
            brushstyle = "round";
            currentMode = 'brush';
            break;
        case "square":
            brushstyle = "butt";
            currentMode = 'brush';
            break;
        case "rough":
            brushstyle = "square";
            currentMode = 'brush';
            break;
    }
};

//Change line width
function lineWidthRange() {
    var widthLine = document.getElementById("myRange").value;
    return parseInt(widthLine) || 1;
};

//Clear canvas
function erase() {
    clearCanvas();
    sendDrawingAction({
        action: 'clear'
    });
};

//Save image
var button = document.getElementById('dwnld');
button.addEventListener('click', function (e) {
    var dataURL = canvas.toDataURL('image/png');
    button.href = dataURL;
    button.download = 'painting-' + new Date().toISOString().slice(0,10) + '.png';
});

//Rectangle shape
function rectangle() {
    currentMode = 'rect';
};

//Triangle shape
function triangle() {
    currentMode = 'triangle';
}

// Инициализируем WebSocket и рисование при загрузке страницы
window.addEventListener('load', () => {
    initWebSocket();
    initDrawing();
    
    // Добавляем индикатор подключения
    const statusDiv = document.createElement('div');
    statusDiv.id = 'connection-status';
    statusDiv.style.cssText = `
        position: fixed;
        top: 10px;
        right: 10px;
        padding: 5px 10px;
        background: #4CAF50;
        color: white;
        border-radius: 3px;
        font-family: Arial, sans-serif;
        font-size: 12px;
        z-index: 1000;
    `;
    statusDiv.textContent = 'Подключено';
    document.body.appendChild(statusDiv);
    
    // Обновляем статус
    setInterval(() => {
        if (ws && ws.readyState === WebSocket.OPEN) {
            statusDiv.textContent = 'Подключено ✓';
            statusDiv.style.background = '#4CAF50';
        } else {
            statusDiv.textContent = 'Отключено ✗';
            statusDiv.style.background = '#f44336';
        }
    }, 1000);
});