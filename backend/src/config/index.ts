import dotenv from 'dotenv';

dotenv.config();

interface Config {
  nodeEnv: string;
  port: number;
  databaseUrl: string;
  jwt: {
    secret: string;
    expiresIn: string;
  };
  openai: {
    apiKey: string;
  };
  groq: {
    apiKey: string;
  };
  recall: {
    apiKey: string;
    webhookSecret: string;
    region: string;
  };
  google: {
    clientId: string;
  };
  cors: {
    origin: string;
  };
}

// ── Startup validation ─────────────────────────────────────────────────────
// Fail-fast: if critical Recall config is missing the server must not start.
if (!process.env.RECALL_REGION) {
  console.error('[FATAL] RECALL_REGION env var is not set. Server cannot start without an explicit region. Exiting.');
  process.exit(1);
}

if (!process.env.RECALL_API_KEY) {
  console.error('[FATAL] RECALL_API_KEY env var is not set. Server cannot start. Exiting.');
  process.exit(1);
}

if (!process.env.RECALL_WEBHOOK_SECRET) {
  console.warn('[WARN] RECALL_WEBHOOK_SECRET is not set – webhook signature verification will be skipped. This is insecure in production.');
}

const config: Config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  databaseUrl: process.env.DATABASE_URL || '',
  jwt: {
    secret: process.env.JWT_SECRET || 'default-secret-change-this',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
  },
  groq: {
    apiKey: process.env.GROQ_API_KEY || '',
  },
  recall: {
    apiKey: process.env.RECALL_API_KEY,          // guaranteed non-empty above
    webhookSecret: process.env.RECALL_WEBHOOK_SECRET || '',
    region: process.env.RECALL_REGION,            // guaranteed non-empty above
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
  },
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  },
};

export default config;
