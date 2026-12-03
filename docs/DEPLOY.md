# Развёртывание на VDS

Инструкция для Ubuntu 22.04/24.04. Приложение собирается в три контейнера: PostgreSQL, Express API и Nginx со статикой React. Наружу смотрит только системный Nginx с TLS.

```
Интернет → Nginx (443, TLS) → 127.0.0.1:8080 (web) → server:3000 → db:5432
```

## 1. Подготовка сервера

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl ufw nginx certbot python3-certbot-nginx
```

Установка Docker Engine и Compose:

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
newgrp docker
docker --version
docker compose version
```

## 2. Код и настройки

```bash
sudo mkdir -p /opt/river-cruises
sudo chown $USER:$USER /opt/river-cruises
git clone <URL-репозитория> /opt/river-cruises
cd /opt/river-cruises
cp .env.example .env
```

Отредактируйте `.env`:

```env
DB_NAME=river_cruises
DB_USER=river_user
DB_PASSWORD=<длинный случайный пароль>
JWT_SECRET=<минимум 32 случайных символа>
CLIENT_URL=https://cruises.example.ru
PUBLIC_URL=https://cruises.example.ru
SEED_DEMO=true
```

Сгенерировать секреты:

```bash
openssl rand -base64 48
```

`CLIENT_URL` и `PUBLIC_URL` должны совпадать с публичным HTTPS-адресом: от них зависят CORS и ссылки в письмах.

## 3. Запуск

```bash
docker compose up --build -d
docker compose ps
curl http://127.0.0.1:8080/api/health
```

При первом запуске сервер применит миграции и, если `SEED_DEMO=true`, демо-данные. Контейнер `web` слушает только localhost — это защищает приложение от прямого доступа в обход TLS.

Полезные команды:

```bash
docker compose logs -f server
docker compose logs -f web
docker compose restart server
docker compose down
```

## 4. Nginx и HTTPS

Создайте `/etc/nginx/sites-available/river-cruises`:

```nginx
server {
    listen 80;
    server_name cruises.example.ru;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
        client_max_body_size 3m;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/river-cruises /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d cruises.example.ru
```

Certbot добавит TLS и перенаправление с HTTP на HTTPS. Проверьте автопродление:

```bash
sudo systemctl status certbot.timer
sudo certbot renew --dry-run
```

## 5. Firewall

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status
```

Порты 3000, 5432 и 8080 наружу не открываются.

## 6. Обновление приложения

```bash
cd /opt/river-cruises
git pull
docker compose up --build -d
docker compose ps
```

Миграции применяются автоматически при старте контейнера `server` и идемпотентны: уже применённые файлы пропускаются.

## 7. Резервное копирование

Ежедневный дамп БД:

```bash
mkdir -p /opt/backups
docker compose exec -T db pg_dump -U river_user -d river_cruises \
  | gzip > /opt/backups/river-$(date +%F).sql.gz
```

Каталог загруженных изображений:

```bash
docker run --rm -v river-cruises_uploads:/data -v /opt/backups:/backup alpine \
  tar czf /backup/uploads-$(date +%F).tar.gz -C /data .
```

Восстановление:

```bash
gunzip -c /opt/backups/river-2026-06-01.sql.gz \
  | docker compose exec -T db psql -U river_user -d river_cruises
```

Добавьте команды в cron и периодически проверяйте восстановление на тестовой базе.

## 8. Production-настройки

| Параметр | Значение |
| --- | --- |
| `SEED_DEMO` | `false` для чистой установки; `true` только для демонстрации |
| `JWT_SECRET` | случайные 32+ символа, хранится только в `.env` |
| `DB_PASSWORD` | случайный пароль, не совпадает с примером |
| `CLIENT_URL`, `PUBLIC_URL` | `https://<домен>` |
| TLS | обязателен, HSTS добавляет Nginx после проверки |
| Демо-пользователи | удалить или сменить пароли после проверки |

Если демо-данные не нужны:

```bash
# На пустой базе
SEED_DEMO=false docker compose up --build -d
```

Уже созданных демо-пользователей можно удалить через SQL:

```sql
DELETE FROM users WHERE email IN (
  'operator@river.ru', 'passenger@example.com', 'demo@example.com'
);
```

## 9. Диагностика

| Симптом | Причина и решение |
| --- | --- |
| `web` не стартует | `docker compose logs web`; проверить, что `server` healthy |
| 502 от Nginx | контейнер `web` не слушает 8080 или упал |
| 500 при входе | неверный `JWT_SECRET`, нет связи с БД, не применены миграции |
| Cookie не сохраняется | неверный `CLIENT_URL`, отсутствует HTTPS, `Secure`-cookie |
| Карта не грузится | закрыт доступ к `tile.openstreetmap.org`, проверьте CSP |
| Письма не приходят | это мок: смотрите `server/var/mail/` внутри контейнера |

Проверка состояния:

```bash
docker compose ps
docker compose exec server wget -qO- http://127.0.0.1:3000/api/health
docker compose exec db pg_isready -U river_user -d river_cruises
```
