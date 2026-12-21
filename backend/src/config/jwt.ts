import { randomBytes } from 'node:crypto';

// Для ручного запуска без .env ключ действует до перезапуска процесса.
// Лаунчер передаёт постоянный ключ, созданный только на этом компьютере.
const sessionSecret = randomBytes(32).toString('hex');
export const jwtSecret = () => process.env.JWT_SECRET || sessionSecret;
