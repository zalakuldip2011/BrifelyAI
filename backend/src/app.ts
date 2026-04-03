import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import config from './config';
import logger from './config/logger';
import routes from './routes';
import { errorHandler } from './middleware/error';
import { apiLimiter } from './middleware/rateLimiter';
import { securityHeaders, requestSizeLimit } from './middleware/security';

const app: Application = express();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: config.nodeEnv === 'development' ? false : undefined,
}));

// Additional security headers
app.use(securityHeaders);

// Request size limit
app.use(requestSizeLimit(10 * 1024 * 1024)); // 10MB max

// CORS configuration - allow multiple origins in development
const allowedOrigins = config.nodeEnv === 'development' 
  ? ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:3100'] 
  : [config.cors.origin];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
}));

// Compress API responses to improve payload transfer time.
// Webhook responses are tiny and latency-sensitive, so skip compression there.
app.use(compression({
  threshold: 1024,
  filter: (req, res) => {
    if (req.path.startsWith('/api/webhooks')) {
      return false;
    }
    return compression.filter(req, res);
  },
}));

// Body parsing middleware
// For webhook routes: preserve raw body for signature verification (Svix signs the raw bytes)
app.use(express.json({ 
  limit: '10mb',
  verify: (req: express.Request, _res, buf) => {
    // Store raw body buffer on request for webhook signature verification
    if (req.url?.includes('/webhooks/')) {
      (req as any).rawBody = buf.toString('utf8');
    }
  }
}));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logging middleware
if (config.nodeEnv === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined', {
    stream: { write: (message: string) => logger.info(message.trim()) }
  }));
}

// Rate limiting
app.use('/api/', apiLimiter);

// Root route
app.get('/', (_req, res) => {
  res.json({ message: 'BrieflyAI API - Use /api for endpoints' });
});

// API routes
app.use('/api', routes);

// Error handling middleware (must be last)
app.use(errorHandler);

export default app;
