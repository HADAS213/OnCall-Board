import { app } from './app';
import { config } from './config';
import { initDb } from './db/init';

async function main() {
  await initDb();
  app.listen(config.port, () => {
    console.log(`Server running on http://localhost:${config.port}`);
  });
}

main().catch((err) => {
  console.error('Failed to start server', err);
  process.exit(1);
});