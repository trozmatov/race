import { createApp } from './app.js';

const port = Number(process.env.PORT) || 3000;
const { http, io } = createApp();

http.listen(port, '0.0.0.0', () => console.log(`Juftlik poygasi: http://localhost:${port}`));

// Railway yangi versiyani qo'yganda jarayonni toza yopish.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    io.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  });
}
