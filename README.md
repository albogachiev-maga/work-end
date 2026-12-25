# Mini Blog API

Учебная практика «Backend на NestJS», **вариант 2 — Мини-блог с комментариями и обложками**.

Система публикации статей: регистрация и JWT-авторизация, статьи с обложками, комментарии, роли `USER` / `ADMIN`.

**Стек:** NestJS 11, TypeScript, Prisma 6, PostgreSQL, Passport + JWT, Multer, class-validator / class-transformer, Swagger.

## Быстрый старт

```bash
# 1. Зависимости
npm install

# 2. Переменные окружения
cp .env.example .env          # при необходимости поправьте DATABASE_URL и JWT_SECRET

# 3. PostgreSQL (можно использовать свой, либо docker)
docker compose up -d

# 4. Prisma Client + миграции
npx prisma generate
npx prisma migrate deploy     # применить готовые миграции (для разработки: npm run migrate:dev)

# 5. Администратор по умолчанию (ADMIN_EMAIL / ADMIN_PASSWORD из .env)
npm run seed

# 6. Запуск
npm run start:dev
```

- API: http://localhost:3000
- **Swagger UI: http://localhost:3000/api/docs** (кнопка *Authorize* → вставить JWT без префикса `Bearer`)
- Обложки отдаются статикой: `GET /uploads/covers/<файл>` (поле `coverUrl` в ответе статьи)

## Переменные окружения

| Переменная | Описание | По умолчанию |
|---|---|---|
| `PORT` | порт приложения | `3000` |
| `DATABASE_URL` | строка подключения PostgreSQL | — |
| `JWT_SECRET` | секрет подписи JWT | — (обязателен) |
| `JWT_EXPIRES_IN` | срок жизни токена | `1d` |
| `UPLOAD_DIR` | папка для загрузок | `uploads` |
| `MAX_COVER_SIZE_MB` | максимальный размер обложки | `5` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | данные админа для `npm run seed` | см. `.env.example` |

## Модель данных

```
User 1 ──< Post 1 ──< Comment >── 1 User
```

- **User**: `id, email (unique), name, password (bcrypt), role (USER|ADMIN)`
- **Post**: `id, title, content, coverPath, authorId → User`
- **Comment**: `id, text, postId → Post, authorId → User`

Удаление пользователя или статьи каскадно удаляет связанные записи. Миграция: `prisma/migrations/20261219000000_init`.

## Эндпоинты

| Метод | URL | Описание | Доступ |
|---|---|---|---|
| POST | `/auth/register` | Регистрация, возвращает JWT | — |
| POST | `/auth/login` | Вход, возвращает JWT | — |
| GET | `/users/me` | Профиль текущего пользователя | JWT |
| GET | `/users` | Список пользователей (пагинация) | ADMIN |
| POST | `/posts` | Создать статью, `multipart/form-data`: `title`, `content`, `cover?` | JWT |
| GET | `/posts` | Список статей: `page`, `limit`, `search` | публично |
| GET | `/posts/:id` | Статья | публично |
| PATCH | `/posts/:id` | Обновить статью | автор / ADMIN |
| PATCH | `/posts/:id/cover` | Заменить обложку (`multipart`, поле `cover`) | автор / ADMIN |
| DELETE | `/posts/:id` | Удалить статью (и файл обложки) | автор / ADMIN |
| POST | `/posts/:id/comments` | Добавить комментарий | JWT |
| GET | `/posts/:id/comments` | Комментарии статьи (пагинация) | публично |
| PATCH | `/comments/:id` | Редактировать комментарий | автор / ADMIN |
| DELETE | `/comments/:id` | Удалить комментарий | автор / ADMIN |

Администратор может изменять и удалять любые статьи и комментарии (требование «Admin управляет любыми статьями и комментариями»).

### Формат пагинации

`?page=1&limit=10` (`limit` ≤ 100):

```json
{ "data": [ ... ], "meta": { "total": 42, "page": 1, "limit": 10, "totalPages": 5 } }
```

### Формат ошибок

```json
{ "statusCode": 404, "error": "Not Found", "message": "Статья не найдена", "path": "/posts/99", "timestamp": "..." }
```

Коды: `400` валидация / плохой файл, `401` нет или неверный JWT, `403` нет прав, `404` не найдено, `409` email занят.

## Пример работы (curl)

```bash
curl -X POST localhost:3000/auth/register -H 'Content-Type: application/json' \
  -d '{"email":"ivan@example.com","name":"Иван","password":"secret123"}'
# → { "accessToken": "...", "user": {...} }

curl -X POST localhost:3000/posts -H "Authorization: Bearer $TOKEN" \
  -F title='Первый пост' -F content='Привет, блог!' -F cover=@./cover.png

curl 'localhost:3000/posts?page=1&limit=5'
curl -X POST localhost:3000/posts/1/comments -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"text":"Здорово!"}'
```

## Структура проекта

```
prisma/            schema.prisma, migrations/, seed.ts
src/
  auth/            регистрация, логин, JwtStrategy
  users/           /users, /users/me
  posts/           CRUD статей + обложки
  comments/        комментарии
  common/          guards (JWT, Roles), декораторы, фильтр ошибок, пагинация, настройки Multer
  prisma/          PrismaService (глобальный модуль)
```

## Реализованные требования

- Регистрация + JWT (Passport), пароли хешируются bcrypt
- CRUD статей и комментариев
- Защищённые маршруты: `JwtAuthGuard`, `RolesGuard` + `@Roles()`
- Связи User → Post → Comment (Prisma relations, каскадное удаление)
- Загрузка файлов: Multer, только изображения (jpeg/png/webp/gif), лимит размера, уникальные имена, удаление старого файла при замене/удалении статьи
- Валидация DTO: `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`)
- Swagger: `/api/docs`
- Единый обработчик ошибок (HTTP-исключения, Prisma P2002/P2025/P2003, Multer)
- Пагинация на всех списках
# work-end
