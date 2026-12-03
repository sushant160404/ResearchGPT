import 'dotenv/config';
const e = process.env;
export const config = {
  port: Number(e.PORT || 5000),
  prod: e.NODE_ENV === 'production',
  mongo: e.MONGODB_URI || 'mongodb://127.0.0.1:27017/researchgpt',
  jwtSecret: e.JWT_SECRET || 'dev-secret-change-me',
  clientOrigin: e.CLIENT_ORIGIN || 'http://localhost:3000',
  llm: {
    baseUrl: (e.LLM_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/$/, ''),
    apiKey: e.LLM_API_KEY || e.GROQ_API_KEY || '',
    model: e.LLM_MODEL || 'llama-3.3-70b-versatile',
  },
  emb: {
    provider: e.EMBEDDING_PROVIDER || 'gemini',
    apiKey: e.EMBEDDING_API_KEY || '',
    model: e.EMBEDDING_MODEL || 'gemini-embedding-001',
    dim: Number(e.EMBEDDING_DIM || 768),
  },
  vectorSearch: e.VECTOR_SEARCH || 'local',
  vectorIndex: e.VECTOR_INDEX_NAME || 'paper_chunks_vector',
  uploadDir: e.UPLOAD_DIR || 'uploads',
  maxUploadMb: Number(e.MAX_UPLOAD_MB || 25),
};
if (config.prod && config.jwtSecret === 'dev-secret-change-me') throw new Error('Set JWT_SECRET in production');
