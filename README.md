# FinanceApp

Учебное приложение для учёта личных финансов. На компьютере работают Node.js, MongoDB, Expo и, по желанию, распознавание чеков. Телефон подключается через Expo Go по сети Tailscale, в том числе через мобильный интернет.

**Инструкции в PDF** · [Компьютер с Windows](output/pdf/FinanceApp-Computer.pdf) · [Телефон с Expo Go](output/pdf/FinanceApp-Phone.pdf)

## Первый запуск

1. Установите [Git](https://git-scm.com/download/win), [Node.js 22.20](https://nodejs.org/en/download/archive/v22.20.0) и [MongoDB Community 8.0](https://www.mongodb.com/try/download/community) как службу Windows.
2. Установите [Tailscale](https://tailscale.com/download) на компьютер и телефон. Войдите в одну личную сеть на обоих устройствах. Установите [Expo Go для SDK 58](https://expo.dev/go?device=true&platform=android&sdkVersion=58).
3. В новом окне PowerShell выполните команды по очереди.

```powershell
cd $HOME
git clone https://github.com/nikita1128343/FinanceApp.git
cd FinanceApp
node finance.mjs setup
node finance.mjs
```

Дождитесь сообщения «FinanceApp готов». Отсканируйте QR-код в Expo Go или откройте его копию `.local/phone.svg` на компьютере. Для проверки выключите Wi-Fi на телефоне. В браузере телефона откройте URL из строки «Проверка API». В приложении зарегистрируйтесь и создайте первый счёт.

## Повторный запуск

```powershell
cd "$HOME\FinanceApp"
node finance.mjs
```

Оставьте компьютер включённым и подключённым к интернету. Для завершения нажмите Ctrl+C. После обновления репозитория повторите `node finance.mjs setup`. Эта команда переустанавливает npm-зависимости и собирает API. Старый скрипт `start-demo.ps1` предназначен для локальной сети. Для Tailscale он не требуется.

## Дополнительные режимы

- **Чеки.** Нужны Python 3.12 и NVIDIA с поддержкой CUDA. Выполните `node finance.mjs setup --ocr` один раз, затем запускайте `node finance.mjs --ocr`. При первом старте EasyOCR загрузит модели. Подробности в [описании OCR](receipt-service/README.md).
- **Проверка на ПК.** Запустите `node finance.mjs --local` и откройте http://127.0.0.1:8082. Этот режим не использует Tailscale и не подключает телефон. Перед сменой режима остановите процесс.
- **Тесты запуска.** Выполните `node --test scripts/tailscale.test.mjs`.

## Доступ и данные

Лаунчер определяет адрес из `tailscale status --json`. Если Tailscale не подключён, запуск для телефона завершится с подсказкой. Для доверенных устройств в вашей сети Tailscale нужны TCP-порты 5001 (API) и 8082 (Expo Go). Не публикуйте порты на роутере. Metro работает на 127.0.0.1:18082, сканер чеков на 127.0.0.1:8765, MongoDB на 127.0.0.1:27017. Скрипт не меняет настройки брандмауэра или MongoDB.

По умолчанию используется локальная база `finance_receipt_demo`, общая с демозапуском на этом ПК. На другом компьютере база будет пустой. Личный ключ входа создаётся при первом запуске в `.local/remote.key`. Не передавайте этот файл и содержимое `.local` другим людям. После смены ключа потребуется войти заново. Для работы используйте собственную закрытую сеть Tailscale с доверенными устройствами и учебные данные. Expo Go запускает сервер разработки.
