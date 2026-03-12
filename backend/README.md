# BrieflyAI Backend - Setup Instructions

## Prerequisites

- Node.js (v18 or higher)
- PostgreSQL (v14 or higher)
- npm or yarn

## Installation

1. **Navigate to backend directory:**
   ```bash
   cd backend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Setup environment variables:**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` and configure:
   - Database URL
   - JWT Secret
   - OpenAI API Key (for future AI features)
   - Recall API credentials (for future integration)

4. **Generate Prisma Client:**
   ```bash
   npm run prisma:generate
   ```

5. **Run database migrations:**
   ```bash
   npm run prisma:migrate
   ```

## Running the Application

**Development mode:**
```bash
npm run dev
```

**Production build:**
```bash
npm run build
npm start
```

## API Endpoints

### Health Check
```
GET /api/health
```

### Authentication

**Register:**
```bash
POST /api/auth/register
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123"
}
```

**Login:**
```bash
POST /api/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "password123"
}
```

**Get Profile (Protected):**
```bash
GET /api/auth/profile
Authorization: Bearer <your-jwt-token>
```

## Testing with cURL

**Register a user:**
```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Test User\",\"email\":\"test@example.com\",\"password\":\"test1234\"}"
```

**Login:**
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"test@example.com\",\"password\":\"test1234\"}"
```

**Get Profile:**
```bash
curl -X GET http://localhost:5000/api/auth/profile \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

## Project Structure

```
backend/
├── src/
│   ├── config/           # Configuration files
│   │   ├── index.ts
│   │   ├── database.ts
│   │   └── logger.ts
│   ├── controllers/      # Request handlers
│   │   └── auth.controller.ts
│   ├── services/         # Business logic
│   │   └── auth.service.ts
│   ├── routes/           # API routes
│   │   ├── index.ts
│   │   └── auth.routes.ts
│   ├── middleware/       # Express middleware
│   │   ├── auth.ts
│   │   ├── error.ts
│   │   ├── rateLimiter.ts
│   │   └── validate.ts
│   ├── validators/       # Zod validation schemas
│   │   └── auth.validator.ts
│   ├── utils/            # Utility functions
│   │   ├── response.ts
│   │   └── jwt.ts
│   ├── app.ts           # Express app setup
│   └── server.ts        # Server entry point
├── prisma/
│   └── schema.prisma    # Database schema
├── package.json
├── tsconfig.json
└── .env.example
```

## Database Schema

- **Users**: User accounts with authentication
- **Projects**: User-created projects
- **Meetings**: Meeting records with transcripts
- **Actions**: Extracted action items from meetings
- **Decisions**: Detected decisions from meetings
- **Embeddings**: Vector embeddings for RAG system

## Next Steps

Phase 1 Backend Foundation is complete. Ready for:
- Frontend setup
- Project CRUD APIs
- Recall AI integration
- AI processing pipeline
