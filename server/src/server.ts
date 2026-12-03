import mongoose from 'mongoose';
import { app } from './app';
import { config } from './config';

mongoose.connect(config.mongo).then(() => {
  app.listen(config.port, () => console.log(`ResearchGPT API on :${config.port} (vector search: ${config.vectorSearch})`));
}).catch((e) => { console.error('MongoDB connection failed', e.message); process.exit(1); });
