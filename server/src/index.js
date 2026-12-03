import app from './app.js';
import { PORT } from './config.js';
import { connectDb } from './db.js';

try {
  await connectDb();
  app.listen(PORT, () => console.log(`Bookly API listening on http://localhost:${PORT}`));
} catch (err) {
  console.error('Could not start server (is MongoDB running? check MONGODB_URI):', err.message);
  process.exit(1);
}
