# Finance App — приложение управления личными финансами

Учебный проект по лабораторным работам №1–№4: мобильное приложение (React Native / Expo)
с собственным backend (Node.js / Express / TypeScript / MongoDB) по техническому заданию.

## Стек
- **Backend:** Node.js, Express, TypeScript, MongoDB (Mongoose), JWT, bcrypt
- **Mobile:** React Native (Expo), TypeScript, React Navigation, AsyncStorage
- **Инструменты:** VS Code, MongoDB Compass / Atlas, GitHub

## Структура
backend/src/
  config/       подключение к БД
  controllers/  обработчики запросов
  middleware/   JWT-защита (protect)
  models/       схемы Mongoose: User, Account, Category, Transaction, Budget
  routes/       маршруты REST API
  server.ts     точка входа
mobile/src/
  api/          REST-клиент
  context/      AuthContext (сессия), ThemeContext (темы)
  navigation/   нижние вкладки
  screens/      экраны приложения
  theme/        палитры светлой и тёмной тем (ТЗ п. 3)

## Запуск
### Backend
cd backend
npm install
Copy-Item .env.example .env
npm run dev

### Mobile
cd mobile
npm install
npm start
(открыть Expo Go на телефоне и отсканировать QR;
если телефон не видит сервер — проверить IPv4 ПК командой ipconfig
и обновить API_URL в mobile/src/api/client.ts)

## REST API (ТЗ п. 4.5)
| Method | URL                    | Назначение                  | Защита |
|--------|------------------------|-----------------------------|--------|
| POST   | /register              | регистрация                 | —      |
| POST   | /login                 | вход, выдача JWT            | —      |
| POST   | /user/pin              | установить/изменить PIN     | JWT    |
| POST   | /user/verify-pin       | проверка PIN                | JWT    |
| GET    | /accounts              | список счетов               | JWT    |
| POST   | /accounts              | создать счёт                | JWT    |
| DELETE | /accounts/:id          | удалить счёт                | JWT    |
| POST   | /accounts/transfer     | перевод между счетами       | JWT    |
| GET    | /categories            | список категорий            | JWT    |
| POST   | /categories            | создать категорию           | JWT    |
| DELETE | /categories/:id        | удалить категорию           | JWT    |
| PUT    | /categories/:id/budget | задать бюджет на месяц      | JWT    |
| GET    | /categories/:id/budget | получить бюджет             | JWT    |
| GET    | /transactions          | история операций            | JWT    |
| POST   | /transactions          | создать операцию            | JWT    |
| PUT    | /transactions/:id      | редактировать операцию      | JWT    |
| DELETE | /transactions/:id      | удалить операцию            | JWT    |

## Реализовано по ТЗ
- ФТ.01: регистрация, вход по паролю, PIN-код, профиль
- ФТ.02: счета (создание, список, удаление, переводы)
- ФТ.03: транзакции (создание, редактирование, удаление, автопересчёт балансов)
- ФТ.04: категории и бюджеты (лимиты на месяц, прогресс-бары, контроль превышения)
- ВИ №1–№4, №7–№9: основные сценарии, включая альтернативные (занятый email,
  неверный пароль, недостаточно средств, превышение лимита)
- Безопасность: bcrypt-хеши пароля и PIN, JWT 7 дней, middleware protect,
  валидация всех входных данных (ТЗ п. 6.3, 8)
- Интерфейс: светлая и тёмная темы по палитре ТЗ п. 3, экраны по п. 4.3