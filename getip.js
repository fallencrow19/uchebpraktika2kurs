// Этот скрипт поможет найти IP адрес
const os = require('os');

function getLocalIP() {
    const interfaces = os.networkInterfaces();
    let ipAddress = '';
    
    for (const interfaceName in interfaces) {
        for (const iface of interfaces[interfaceName]) {
            // Пропускаем внутренние и не IPv4 адреса
            if (iface.internal || iface.family !== 'IPv4') continue;
            
            // Ищем адрес в локальной сети (обычно начинается с 192.168. или 10.)
            if (iface.address.startsWith('192.168.') || 
                iface.address.startsWith('10.')) {
                return iface.address;
            }
            
            ipAddress = iface.address;
        }
    }
    
    return ipAddress || 'localhost';
}

// Модифицируем server.js, чтобы он показывал IP адрес
console.log('══════════════════════════════════════════════════════');
console.log('🌐 СЕРВЕР ЗАПУЩЕН ДЛЯ СОВМЕСТНОГО РИСОВАНИЯ');
console.log('══════════════════════════════════════════════════════');
console.log('');
console.log('📱 ДЛЯ ПОДКЛЮЧЕНИЯ С ТЕЛЕФОНА:');
console.log('');
console.log(`1. Убедитесь, что телефон в той же WiFi сети`);
console.log(`2. Откройте на телефоне браузер`);
console.log(`3. Введите адрес: http://${getLocalIP()}:${PORT}`);
console.log('');
console.log('💻 ДЛЯ ПОДКЛЮЧЕНИЯ С КОМПЬЮТЕРА:');
console.log(`   http://localhost:${PORT}`);
console.log('');
console.log('⚠️  Если не работает, проверьте:');
console.log('   • Брандмауэр (разрешите порт ${PORT})');
console.log('   • Что оба устройства в одной сети');
console.log('══════════════════════════════════════════════════════');