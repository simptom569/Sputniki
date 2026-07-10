# Backend — Satellite Monitoring API

FastAPI-бэкенд для веб-платформы мониторинга пролётов спутников.

---

## Запуск

```bash
# Через Docker (рекомендуется)
docker compose up --build

# Локально
pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --reload
```

API: `http://localhost:8000`
Swagger UI: `http://localhost:8000/docs`

---

## Переменные окружения (.env)

| Переменная | По умолчанию | Описание |
|---|---|---|
| `CELESTRAK_GROUP` | `active` | Группа спутников с Celestrak |
| `TLE_UPDATE_INTERVAL_HOURS` | `6` | Интервал обновления TLE (часы) |
| `REDIS_URL` | `redis://redis:6379` | Подключение к Redis |
| `SESSION_TTL_SECONDS` | `432000` | Время жизни пользовательской сессии (5 дней) |
| `TELEGRAM_BOT_TOKEN` | — | Токен бота для уведомлений о 500-х ошибках |
| `TELEGRAM_ERROR_CHAT_IDS` | — | JSON-массив chat_id, например `[123456789]` |

---

## API

### Два источника данных о спутниках

| Роут | Данные | Когда использовать |
|---|---|---|
| `GET /satellites` | NORAD ID, название, TLE строки | Карта, расчёты через satellite.js |
| `GET /catalog` | Страна, тип орбиты, высота, статус, дата запуска | Карточка спутника, таблицы, фильтрация |

> `/satellites` — только активные ~14 000 спутников с TLE.
> `/catalog` — полная история с 1957 года (~68 000 объектов), включая мусор, разгонные блоки и неактивные.

---

### GET /satellites
TLE-данные активных спутников — минимум полей для карты.

**Поля ответа:** `NORAD_CAT_ID`, `OBJECT_NAME`, `EPOCH`, `TLE_LINE1`, `TLE_LINE2`

**Query параметры:**
| Параметр | Описание |
|---|---|
| `search` | Поиск по названию (без учёта регистра) |
| `limit` | Кол-во записей (1–20000, по умолчанию 100) |
| `offset` | Смещение для пагинации (по умолчанию 0) |

```
GET /satellites
GET /satellites?search=starlink&limit=50&offset=0
```

**Ответ:**
```json
{
  "total": 14000,
  "limit": 100,
  "offset": 0,
  "items": [
    {
      "NORAD_CAT_ID": 25544,
      "OBJECT_NAME": "ISS (ZARYA)",
      "EPOCH": "2026-03-21T03:07:41.680128",
      "TLE_LINE1": "1 25544U 98067A ...",
      "TLE_LINE2": "2 25544  51.6347 ..."
    }
  ]
}
```

---

### GET /satellites/session
TLE-данные спутников загруженных пользователем через файл или текстовое поле.

> Возвращает `[]` если сессии нет или она истекла.

---

### GET /satellites/{norad_id}
TLE конкретного спутника.

**Query параметры:**
- `session=true` — искать в загруженных пользователем TLE, а не в Celestrak

```
GET /satellites/25544
GET /satellites/25544?session=true
```

---

### GET /catalog
Полный каталог из `satcat.csv` с фильтрацией — для карточек и таблиц.

**Query параметры:**
| Параметр | Описание |
|---|---|
| `search` | Поиск по названию |
| `owner` | Исключить страны/операторов через запятую (US, CIS, PRC...) |
| `orbit_type` | Исключить типы орбит через запятую (IMP, ORB...) |
| `object_type` | Исключить типы объектов через запятую (PAY, R/B, DEB) |
| `min_apogee` | Минимальная высота апогея (км) |
| `max_apogee` | Максимальная высота апогея (км) |
| `active_only` | `true` — только активные спутники |
| `tle_only` | `true` — только спутники с активными TLE (~14000, из Celestrak) |
| `session` | `true` — только спутники из сессии пользователя |
| `limit` | Кол-во записей (1–90000, по умолчанию 100) |
| `offset` | Смещение для пагинации |

```
GET /catalog
GET /catalog?tle_only=true
GET /catalog?tle_only=true&active_only=true
GET /catalog?session=true
GET /catalog?owner=US,CIS
GET /catalog?object_type=DEB,R/B
GET /catalog?orbit_type=ORB,DOC&min_apogee=35000
GET /catalog?search=cosmos&limit=50&offset=0
```

**Ответ:**
```json
{
  "total": 68000,
  "limit": 100,
  "offset": 0,
  "items": [
    {
      "NORAD_CAT_ID": 25544,
      "OBJECT_NAME": "ISS (ZARYA)",
      "OBJECT_ID": "1998-067A",
      "OWNER": "ISS",
      "OBJECT_TYPE": "PAY",
      "OPS_STATUS_CODE": "+",
      "LAUNCH_DATE": "1998-11-20",
      "LAUNCH_SITE": "TYMSC",
      "DECAY_DATE": null,
      "PERIOD": 92.9,
      "INCLINATION": 51.63,
      "APOGEE": 421,
      "PERIGEE": 418,
      "ORBIT_TYPE": "IMP"
    }
  ]
}
```

**Значения `OPS_STATUS_CODE`:**
| Код | Описание |
|---|---|
| `+` | Активный |
| `-` | Неактивный |
| `P` | Частично активный |
| `B` | Резервный |
| `D` | Прекратил существование |

**Значения `OBJECT_TYPE`:**
| Код | Описание |
|---|---|
| `PAY` | Полезная нагрузка (спутник) |
| `R/B` | Разгонный блок |
| `DEB` | Космический мусор |

---

### GET /catalog/{norad_id}
Метаданные конкретного объекта из satcat по NORAD ID. Использовать при открытии карточки.

**Query параметры:**
- `session=true` — дополнительно проверяет наличие спутника в сессии пользователя, возвращает 404 если его там нет

```
GET /catalog/25544
GET /catalog/25544?session=true
```

---

### GET /passes
Пролёты спутников над заданной точкой.

**Query параметры:**
| Параметр | Обязательный | Описание |
|---|---|---|
| `lat` | да | Широта (-90 до 90) |
| `lon` | да | Долгота (-180 до 180) |
| `norad_id` | нет | NORAD ID конкретного спутника |
| `from_dt` | нет | Начало периода (ISO 8601 UTC), по умолчанию — сейчас |
| `to_dt` | нет | Конец периода (ISO 8601 UTC), по умолчанию — +24 часа, максимум — +5 дней |
| `session` | нет | `true` — использовать TLE из сессии пользователя, `false` — глобальные из Celestrak |

**Источник спутников:**
- `session=true` → TLE загруженные пользователем, `norad_id` необязателен
- `session=false` (по умолчанию) → глобальные TLE из Celestrak, `norad_id` необязателен — без него расчёт выполняется по всем спутникам, предварительно отфильтрованным по наклонению орбиты

**Шаг расчёта:**
- `norad_id` указан → 15 секунд (высокая точность)
- `norad_id` не указан → 120 секунд (быстрый перебор всех спутников)

> Даты `from_dt` / `to_dt` без timezone трактуются как UTC.

```
GET /passes?lat=55.75&lon=37.62&norad_id=25544
GET /passes?lat=55.75&lon=37.62&norad_id=25544&from_dt=2026-03-21T00:00:00Z&to_dt=2026-03-22T00:00:00Z
GET /passes?lat=55.75&lon=37.62&session=true
GET /passes?lat=55.75&lon=37.62&session=true&norad_id=25544
```

**Ответ:**
```json
[
  {
    "norad_id": 25544,
    "name": "ISS (ZARYA)",
    "passes": [
      {
        "aos": "2026-03-21T10:15:00+00:00",
        "los": "2026-03-21T10:21:00+00:00",
        "max_elevation": 42.3
      }
    ]
  }
]
```

- `aos` — время появления над горизонтом (Acquisition of Signal)
- `los` — время ухода за горизонт (Loss of Signal)
- `max_elevation` — угол возвышения в градусах (чем выше — тем лучше связь)

---

### POST /satellites/upload
Загрузка пользовательского TLE-файла.

**Ограничения:**
- Максимальный размер файла: **10 МБ**
- Кодировка: **UTF-8**

**Формат файла** — стандартный 3-строчный TLE:
```
ISS (ZARYA)
1 25544U 98067A   26080.13034352  .00010852  00000+0  20900-3 0  9996
2 25544  51.6347  15.8024 0006360 214.2471 145.8108 15.48410073558103
```

- Если cookie `session_id` нет — создаётся новый и устанавливается в cookie
- Спутники сохраняются в Redis на `SESSION_TTL_SECONDS` секунд
- Каждый запрос `/passes` или `/satellites/session` продлевает TTL
- Файл на сервере **не сохраняется**

**Ответ:**
```json
{
  "session_id": "uuid4",
  "count": 3,
  "satellites": [...]
}
```

---

### POST /satellites/upload/text
Загрузка TLE из текстового поля (JSON body).

**Body:**
```json
{
  "tle_text": "ISS (ZARYA)\n1 25544U 98067A ...\n2 25544 ..."
}
```

Поведение идентично `/upload` — создаёт сессию если её нет, сохраняет спутники в Redis.

**Ответ:**
```json
{
  "session_id": "uuid4",
  "count": 1,
  "satellites": [...]
}
```

---

### DELETE /satellites/session
Удаляет все загруженные пользователем спутники и сбрасывает сессию.

- Удаляет данные из Redis
- Очищает cookie `session_id`
- Если сессии не было — возвращает `ok: true` без ошибки

**Ответ:**
```json
{ "ok": true }
```

---

### GET /status
Статус сервиса и доступность Redis.

```json
{
  "redis": "ok",
  "satellites_count": 14000,
  "last_updated": "2026-03-21T10:00:00+00:00"
}
```

Возвращает `503` если Redis недоступен.

---

## Сессии пользователя

1. Пользователь загружает TLE через файл (`POST /satellites/upload`) или текст (`POST /satellites/upload/text`)
2. Бэк создаёт `session_id` (uuid4), записывает в cookie (`httponly`, `samesite=lax`)
3. Спутники сохраняются в Redis: `session:{uuid}:satellites` с TTL 5 дней
4. Каждый запрос `/passes` или `/satellites/session` сбрасывает TTL
5. После 5 дней без активности — сессия удаляется автоматически
6. После перезагрузки страницы cookie сохраняется → сессия продолжается

---

## Архитектура

```
main.py                  # FastAPI, middleware, роутеры, lifespan (Redis + Executor)
config.py                # настройки через pydantic-settings + .env
scheduler.py             # APScheduler — обновление TLE раз в N часов
exceptions.py            # AppError (базовый), TLEParseError, CelestrakUnavailable, SatelliteNotFound

api/
  satellites.py          # GET /satellites, /satellites/session, /satellites/{id}
  catalog.py             # GET /catalog, /catalog/{id}
  passes.py              # GET /passes
  upload.py              # POST /satellites/upload, POST /satellites/upload/text, DELETE /satellites/session
  status.py              # GET /status

services/
  satellites.py          # бизнес-логика получения спутников и сессий
  catalog.py             # бизнес-логика фильтрации каталога
  passes.py              # бизнес-логика расчёта пролётов (ProcessPoolExecutor)
  celestrak.py           # загрузка TLE (JSON + TLE текст) с Celestrak
  satcat.py              # загрузка satcat.csv (страна, тип орбиты, высота и др.)
  tle_parser.py          # парсинг и валидация TLE-файла (контрольные суммы)
  passes_calculator.py   # математика расчёта пролётов через sgp4
  telegram_notifier.py   # отправка ошибок и WARNING-логов в Telegram

cache/
  tle_cache.py           # Redis hash: лёгкий TLE кеш (~14000 активных спутников)
  satcat_cache.py        # Redis hash: полный каталог satcat (~68000 объектов)
  session_cache.py       # Redis string: пользовательские TLE по session_id с TTL

middleware/
  error_handler.py       # HTTP middleware: AppError → HTTP-код, Exception → 500 + Telegram
```

**Два независимых кеша в Redis:**
- `satellites` — только активные спутники с TLE строками (~14 000 объектов)
- `satcat` — полная история с 1957 года (~68 000 объектов, включая мусор и отработавшие)

**Жизненный цикл приложения (lifespan):**
1. Инициализация Redis (`init_redis`)
2. Инициализация ProcessPoolExecutor для расчёта пролётов (`init_executor`)
3. Первичная загрузка TLE с Celestrak (некритично — сервер стартует даже при недоступности)
4. Запуск планировщика обновления TLE
5. При остановке — корректное закрытие планировщика, executor'а и Redis
