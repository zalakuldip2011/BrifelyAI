# BrieflyAI Deployment Guide

## Production Deployment Configuration

### Backend Deployment (Railway/Render)

#### Environment Variables Required

```bash
# App Configuration
NODE_ENV=production
PORT=5000
APP_NAME=BrieflyAI

# Database
DATABASE_URL=postgresql://user:password@host:5432/brieflyai

# JWT & Security
JWT_SECRET=your-super-secret-jwt-key-min-32-chars
JWT_EXPIRES_IN=7d

# OpenAI
OPENAI_API_KEY=sk-your-openai-api-key

# Recall.AI
RECALL_API_KEY=your-recall-ai-api-key
RECALL_WEBHOOK_SECRET=your-webhook-secret

# CORS
CORS_ORIGIN=https://your-frontend-domain.com

# Optional: Redis for production caching
REDIS_URL=redis://redis-host:6379
```

#### Deployment Steps (Railway)

1. **Install Railway CLI**
   ```bash
   npm install -g @railway/cli
   railway login
   ```

2. **Initialize Project**
   ```bash
   cd backend
   railway init
   ```

3. **Add Database**
   ```bash
   railway add postgresql
   ```

4. **Set Environment Variables**
   ```bash
   railway variables set NODE_ENV=production
   railway variables set JWT_SECRET=your-secret-here
   # ... set all other variables
   ```

5. **Deploy**
   ```bash
   railway up
   ```

6. **Run Migrations**
   ```bash
   railway run npx prisma migrate deploy
   ```

#### Deployment Steps (Render)

1. Create new Web Service
2. Connect GitHub repository
3. Build Command: `npm install && npx prisma generate && npm run build`
4. Start Command: `npm start`
5. Add Environment Variables in Render dashboard
6. Add PostgreSQL database
7. Deploy

### Frontend Deployment (Vercel)

#### Environment Variables Required

```bash
# API Configuration
NEXT_PUBLIC_API_URL=https://your-backend-domain.com/api
```

#### Deployment Steps

1. **Install Vercel CLI**
   ```bash
   npm install -g vercel
   ```

2. **Deploy from Frontend Directory**
   ```bash
   cd frontend
   vercel
   ```

3. **Set Environment Variables**
   ```bash
   vercel env add NEXT_PUBLIC_API_URL production
   ```

4. **Production Deployment**
   ```bash
   vercel --prod
   ```

Or connect GitHub repository to Vercel:
1. Go to vercel.com
2. Import your Git repository
3. Select `frontend` as root directory
4. Add environment variables
5. Deploy

### Database Setup (Neon/Supabase)

#### Neon PostgreSQL

1. Sign up at neon.tech
2. Create new project
3. Copy connection string
4. Add to `DATABASE_URL` in backend environment
5. Run migrations:
   ```bash
   npx prisma migrate deploy
   ```

#### Supabase

1. Sign up at supabase.com
2. Create new project
3. Get connection string from Settings > Database
4. Enable pgvector extension for embeddings:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
5. Update `DATABASE_URL`
6. Run migrations

### Vector Database (Optional - For RAG)

#### Pinecone

1. Sign up at pinecone.io
2. Create index with dimension 1536 (OpenAI embeddings)
3. Add to environment:
   ```bash
   PINECONE_API_KEY=your-key
   PINECONE_ENVIRONMENT=your-env
   PINECONE_INDEX=brieflyai
   ```

#### Supabase pgvector

Already included if using Supabase - no additional setup needed!

### CI/CD Setup (GitHub Actions)

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  deploy-backend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - name: Deploy to Railway
        run: |
          npm install -g @railway/cli
          cd backend
          railway up
        env:
          RAILWAY_TOKEN: ${{ secrets.RAILWAY_TOKEN }}

  deploy-frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - name: Deploy to Vercel
        run: |
          npm install -g vercel
          cd frontend
          vercel --token=${{ secrets.VERCEL_TOKEN }} --prod
        env:
          VERCEL_TOKEN: ${{ secrets.VERCEL_TOKEN }}
```

### Performance Optimization

#### Backend

1. **Enable Compression**
   ```typescript
   import compression from 'compression';
   app.use(compression());
   ```

2. **Database Connection Pooling**
   Already configured in Prisma - ensure pool size matches your plan:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
     // ?connection_limit=10&pool_timeout=20
   }
   ```

3. **Redis Caching** (Optional but recommended)
   ```typescript
   import Redis from 'ioredis';
   const redis = new Redis(process.env.REDIS_URL);
   ```

#### Frontend

1. **Image Optimization** - Already handled by Next.js
2. **Lazy Loading** - Implemented with React.lazy where needed
3. **Code Splitting** - Automatic in Next.js
4. **CDN** - Vercel provides global CDN automatically

### Monitoring & Logging

#### Recommended Services

1. **Sentry** - Error tracking
   ```bash
   npm install @sentry/node @sentry/react
   ```

2. **LogRocket** - Session replay
3. **New Relic** - Performance monitoring
4. **Datadog** - Infrastructure monitoring

#### Environment-based Logging

Already configured in `backend/src/config/logger.ts`:
- Development: Console with colors
- Production: File-based with rotation

### Security Checklist

- [x] Environment variables secured
- [x] CORS configured correctly
- [x] Rate limiting enabled
- [x] Helmet.js security headers
- [x] Input validation on all endpoints
- [x] JWT authentication
- [x] SQL injection protection (Prisma)
- [x] XSS protection
- [ ] SSL/TLS certificates (automatic on Vercel/Railway)
- [ ] Regular dependency updates
- [ ] API authentication for Recall webhooks

### Post-Deployment

1. **Test All Endpoints**
   - Authentication
   - Project CRUD
   - Meeting creation
   - Recall integration
   - AI processing

2. **Monitor Logs**
   ```bash
   railway logs --tail
   vercel logs
   ```

3. **Set Up Alerts**
   - Error rate threshold
   - Response time alerts
   - Database connection issues

4. **Backup Database**
   - Neon: Automatic backups included
   - Supabase: Enable point-in-time recovery

### Scaling Considerations

#### When to Scale

- API response time > 1 second
- Database connections maxed out
- High CPU/memory usage
- Increased user base

#### Scaling Options

1. **Vertical Scaling** - Upgrade plan on Railway/Render
2. **Horizontal Scaling** - Add more instances (load balancer needed)
3. **Database Scaling** - Read replicas, connection pooling
4. **Caching** - Implement Redis for frequently accessed data
5. **Queue System** - Bull/BullMQ for background jobs

### Cost Estimation

#### Free Tier (Testing)

- Railway: $5 credit
- Vercel: Free for personal projects
- Neon: Free tier (3GB storage)
- Supabase: Free tier (500MB database)

#### Production ($20-$50/month)

- Railway/Render: $7-$20/month
- PostgreSQL: $7-$15/month
- Vercel: Free (unless Pro needed)
- OpenAI API: Pay per use (~$10-$30/month)
- Recall.AI: Check pricing based on usage

### Support & Maintenance

1. **Regular Updates**
   ```bash
   npm update
   npm audit fix
   ```

2. **Database Maintenance**
   ```bash
   npx prisma migrate deploy
   npx prisma db push
   ```

3. **Monitor Performance**
   - Check response times weekly
   - Review error logs daily
   - Database query optimization

4. **Backup Strategy**
   - Daily automated database backups
   - Weekly code repository backups
   - Environment variables documented securely

---

## Quick Deploy Commands

### Backend (Railway)
```bash
cd backend
railway login
railway up
```

### Frontend (Vercel)
```bash
cd frontend
vercel --prod
```

### Database Migration
```bash
npx prisma migrate deploy
```

---

## Troubleshooting

### Common Issues

1. **CORS Errors**
   - Check `CORS_ORIGIN` matches frontend domain exactly
   - Ensure both http/https protocols match

2. **Database Connection**
   - Verify `DATABASE_URL` format
   - Check IP whitelist in database settings
   - Ensure connection pooling limits

3. **OpenAI API Errors**
   - Verify API key is valid
   - Check account has credits
   - Monitor rate limits

4. **Recall Webhook Not Working**
   - Verify webhook URL is publicly accessible
   - Check webhook secret matches
   - Review webhook signature validation

---

## Production-Ready Checklist

- [ ] All environment variables set
- [ ] Database migrations run
- [ ] CORS configured correctly
- [ ] SSL certificates active
- [ ] Rate limiting enabled
- [ ] Error monitoring setup
- [ ] Backup strategy in place
- [ ] Documentation updated
- [ ] Load testing completed
- [ ] Security audit passed
- [ ] Monitoring dashboards configured
- [ ] Team access configured
- [ ] Customer support plan ready

---

**Deployment Complete! 🚀**

Monitor your application and ensure everything is running smoothly.
