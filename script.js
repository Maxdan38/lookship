// Telegram Web App интеграция
let tg = null;
if (typeof Telegram !== 'undefined') {
    tg = window.Telegram.WebApp;
    if (tg) {
        tg.expand();
        tg.enableClosingConfirmation();
    }
}

// DOM элементы
const shipNumberInput = document.getElementById('shipNumber');
const searchBtn = document.getElementById('searchBtn');
const loadingDiv = document.getElementById('loading');
const errorDiv = document.getElementById('error');
const resultDiv = document.getElementById('result');
const recentShipsDiv = document.getElementById('recentShips');
const shipsListDiv = document.getElementById('shipsList');

// Кэш данных
let shipsCache = null;

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    shipNumberInput.focus();
    loadRecentShips();
    
    // Вибрация при клике (если поддерживается)
    searchBtn.addEventListener('click', function() {
        vibrate(50);
    });
});

// Поиск по нажатию Enter
shipNumberInput.addEventListener('keypress', function(event) {
    if (event.key === 'Enter') {
        searchShip();
    }
});

// Загрузка данных кораблей из JSON
async function loadShipsData() {
    // Если данные уже в кэше, возвращаем их
    if (shipsCache) {
        return shipsCache;
    }
    
    try {
        const response = await fetch('ships.json');
        if (!response.ok) {
            throw new Error('Ошибка загрузки данных');
        }
        const data = await response.json();
        shipsCache = data.ships;
        return shipsCache;
    } catch (error) {
        console.error('Ошибка загрузки ships.json:', error);
        // Возвращаем тестовые данные в случае ошибки
        return getFallbackShips();
    }
}

// Тестовые данные (на случай если ships.json не загрузится)
function getFallbackShips() {
    return [
        {
            "id": 1,
            "ship_number": "MS-001",
            "ship_name": "Александр Пушкин",
            "ship_type": "Круизный лайнер",
            "departure_port": "Санкт-Петербург",
            "arrival_port": "Хельсинки",
            "departure_date": "2024-03-15 10:00:00",
            "arrival_date": "2024-03-15 18:00:00",
            "status": "active",
            "route_description": "Санкт-Петербург → Хельсинки → Стокгольм → Таллин",
            "current_location": "59.9343° N, 30.3061° E",
            "captain": "Иванов Петр Сергеевич",
            "passenger_capacity": 1500,
            "cargo_capacity": 5000
        },
        {
            "id": 2,
            "ship_number": "MS-002",
            "ship_name": "Иван Кулибин",
            "ship_type": "Круизный лайнер",
            "departure_port": "Сочи",
            "arrival_port": "Трабзон",
            "departure_date": "2024-03-16 09:00:00",
            "arrival_date": "2024-03-16 16:00:00",
            "status": "active",
            "route_description": "Сочи → Трабзон → Батуми → Новороссийск",
            "current_location": "43.5855° N, 39.7231° E",
            "captain": "Сидоров Алексей Владимирович",
            "passenger_capacity": 1200,
            "cargo_capacity": 4500
        }
    ];
}

// Основная функция поиска
async function searchShip() {
    const shipNumber = shipNumberInput.value.trim();
    
    if (!shipNumber) {
        showError('Введите номер корабля');
        shipNumberInput.focus();
        return;
    }
    
    // Показываем загрузку
    errorDiv.style.display = 'none';
    resultDiv.style.display = 'none';
    loadingDiv.style.display = 'block';
    
    try {
        const ships = await loadShipsData();
        
        // Ищем корабль по номеру или части названия
        const foundShip = ships.find(ship => 
            ship.ship_number.toLowerCase() === shipNumber.toLowerCase() ||
            ship.ship_name.toLowerCase().includes(shipNumber.toLowerCase())
        );
        
        loadingDiv.style.display = 'none';
        
        if (foundShip) {
            displayShipInfo(foundShip);
            saveToHistory(foundShip.ship_number);
        } else {
            showError(`Корабль "${shipNumber}" не найден. Попробуйте: MS-001, GV-001, PR-001`);
        }
    } catch (error) {
        loadingDiv.style.display = 'none';
        showError('Ошибка при поиске. Проверьте подключение к интернету.');
        console.error('Search error:', error);
    }
}

// Отображение информации о корабле
function displayShipInfo(ship) {
    // Форматируем даты
    const departureDate = formatDate(ship.departure_date);
    const arrivalDate = formatDate(ship.arrival_date);
    
    // Переводим статус
    const statusText = getStatusText(ship.status);
    
    // Создаем HTML
    const html = `
        <div class="ship-header">
            <div class="ship-title">
                <h2>${escapeHtml(ship.ship_name)}</h2>
                <div class="ship-meta">
                    <span class="ship-number">${escapeHtml(ship.ship_number)}</span>
                    <span class="ship-type">${escapeHtml(ship.ship_type)}</span>
                </div>
            </div>
            <div class="ship-status ${getStatusClass(ship.status)}">
                ${statusText}
            </div>
        </div>
        
        <div class="info-grid">
            <div class="info-card">
                <h3><i class="fas fa-anchor"></i> Отправление</h3>
                <p class="info-value">${escapeHtml(ship.departure_port)}</p>
                <p class="info-subvalue">${departureDate}</p>
            </div>
            <div class="info-card">
                <h3><i class="fas fa-map-marker-alt"></i> Прибытие</h3>
                <p class="info-value">${escapeHtml(ship.arrival_port)}</p>
                <p class="info-subvalue">${arrivalDate}</p>
            </div>
            <div class="info-card">
                <h3><i class="fas fa-user-tie"></i> Капитан</h3>
                <p class="info-value">${escapeHtml(ship.captain)}</p>
            </div>
            <div class="info-card">
                <h3><i class="fas fa-users"></i> Вместимость</h3>
                <p class="info-value">${ship.passenger_capacity} пасс.</p>
                <p class="info-subvalue">${ship.cargo_capacity} тонн груза</p>
            </div>
        </div>
        
        <div class="route-card">
            <h3><i class="fas fa-route"></i> Маршрут</h3>
            <p class="route-description">${escapeHtml(ship.route_description)}</p>
            <div class="current-location">
                <i class="fas fa-location-dot"></i> Текущее положение: ${escapeHtml(ship.current_location)}
            </div>
        </div>
        
        <div class="action-buttons">
            <button class="action-btn" onclick="shareShip('${escapeHtml(ship.ship_number)}')">
                <i class="fas fa-share"></i> Поделиться
            </button>
            <button class="action-btn secondary" onclick="addToFavorites('${escapeHtml(ship.ship_number)}')">
                <i class="fas fa-star"></i> В избранное
            </button>
        </div>
    `;
    
    resultDiv.innerHTML = html;
    resultDiv.style.display = 'block';
    
    // Прокручиваем к результатам
    resultDiv.scrollIntoView({ behavior: 'smooth' });
}

// Загрузка списка кораблей для раздела "Ближайшие рейсы"
async function loadRecentShips() {
    try {
        const ships = await loadShipsData();
        
        if (ships.length > 0) {
            // Сортируем по дате отправления
            const sortedShips = [...ships].sort((a, b) => 
                new Date(a.departure_date) - new Date(b.departure_date)
            ).slice(0, 5); // Берем 5 ближайших
            
            shipsListDiv.innerHTML = sortedShips.map(ship => `
                <div class="ship-item" onclick="fillSearch('${escapeHtml(ship.ship_number)}')">
                    <div class="ship-item-header">
                        <span class="ship-item-number">${escapeHtml(ship.ship_number)}</span>
                        <span class="ship-item-status ${getStatusClass(ship.status)}">
                            ${getStatusIcon(ship.status)}
                        </span>
                    </div>
                    <div class="ship-item-name">${escapeHtml(ship.ship_name)}</div>
                    <div class="ship-item-route">
                        <span>${escapeHtml(ship.departure_port)} → ${escapeHtml(ship.arrival_port)}</span>
                        <span class="ship-item-date">${formatDateShort(ship.departure_date)}</span>
                    </div>
                </div>
            `).join('');
        } else {
            recentShipsDiv.style.display = 'none';
        }
    } catch (error) {
        console.error('Error loading recent ships:', error);
        recentShipsDiv.style.display = 'none';
    }
}

// Вспомогательные функции

// Форматирование даты
function formatDate(dateString) {
    if (!dateString) return 'Не указано';
    
    try {
        const date = new Date(dateString);
        return date.toLocaleString('ru-RU', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch (e) {
        return dateString;
    }
}

// Краткий формат даты
function formatDateShort(dateString) {
    if (!dateString) return '';
    
    try {
        const date = new Date(dateString);
        return date.toLocaleString('ru-RU', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch (e) {
        return dateString;
    }
}

// Получение текста статуса
function getStatusText(status) {
    const statusMap = {
        'active': 'В пути 🚢',
        'scheduled': 'По расписанию 📅',
        'delayed': 'Задержан ⏱️',
        'cancelled': 'Отменен ❌',
        'arrived': 'Прибыл ✅'
    };
    return statusMap[status] || status;
}

// Получение класса для статуса
function getStatusClass(status) {
    const classMap = {
        'active': 'status-active',
        'scheduled': 'status-scheduled',
        'delayed': 'status-delayed',
        'cancelled': 'status-cancelled',
        'arrived': 'status-arrived'
    };
    return classMap[status] || '';
}

// Получение иконки статуса
function getStatusIcon(status) {
    const iconMap = {
        'active': '🚢',
        'scheduled': '📅',
        'delayed': '⏱️',
        'cancelled': '❌',
        'arrived': '✅'
    };
    return iconMap[status] || '❓';
}

// Заполнение поля поиска
function fillSearch(shipNumber) {
    shipNumberInput.value = shipNumber;
    shipNumberInput.focus();
    vibrate(50);
    searchShip();
}

// Показать ошибку
function showError(message) {
    errorDiv.textContent = message;
    errorDiv.style.display = 'block';
    vibrate(200);
    
    // Автоматическое скрытие через 5 секунд
    setTimeout(() => {
        errorDiv.style.display = 'none';
    }, 5000);
}

// Виброотклик (если поддерживается)
function vibrate(duration) {
    if (navigator.vibrate) {
        navigator.vibrate(duration);
    }
}

// Сохранение в историю поиска (localStorage)
function saveToHistory(shipNumber) {
    try {
        let history = JSON.parse(localStorage.getItem('shipSearchHistory')) || [];
        history = history.filter(item => item !== shipNumber);
        history.unshift(shipNumber);
        history = history.slice(0, 10); // Храним только 10 последних
        localStorage.setItem('shipSearchHistory', JSON.stringify(history));
    } catch (e) {
        // Игнорируем ошибки localStorage
    }
}

// Экранирование HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Поделиться кораблем
function shareShip(shipNumber) {
    const text = `Информация о корабле ${shipNumber} - посмотри на Морском Трекере!`;
    const url = window.location.href;
    
    if (navigator.share) {
        navigator.share({
            title: 'Морской Трекер',
            text: text,
            url: url
        });
    } else if (tg && tg.share) {
        tg.share(text);
    } else {
        // Копирование в буфер обмена
        navigator.clipboard.writeText(`${text} ${url}`)
            .then(() => alert('Ссылка скопирована в буфер обмена!'))
            .catch(() => prompt('Скопируйте ссылку:', url));
    }
}

// Добавить в избранное
function addToFavorites(shipNumber) {
    try {
        let favorites = JSON.parse(localStorage.getItem('shipFavorites')) || [];
        if (!favorites.includes(shipNumber)) {
            favorites.push(shipNumber);
            localStorage.setItem('shipFavorites', JSON.stringify(favorites));
            alert('Корабль добавлен в избранное!');
        } else {
            alert('Корабль уже в избранном!');
        }
    } catch (e) {
        alert('Не удалось добавить в избранное');
    }
}

// Экспортируем функции в глобальную область видимости
window.searchShip = searchShip;
window.fillSearch = fillSearch;
window.shareShip = shareShip;
window.addToFavorites = addToFavorites;