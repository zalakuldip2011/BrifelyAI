# BrieflyAI Frontend

## Tech Stack

- **Next.js 14** (App Router)
- **TypeScript**
- **TailwindCSS** (Styling)
- **Shadcn UI** (Components)
- **Framer Motion** (Animations)
- **Zustand** (State Management)
- **Lucide React** (Icons)

## Installation

1. **Navigate to frontend directory:**
   ```bash
   cd frontend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Setup environment:**
   ```bash
   cp .env.example .env
   ```

4. **Run development server:**
   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000)

## Features Implemented

✅ **Landing Page** with animated hero, problem/solution sections, and CTA  
✅ **Glassmorphism Sidebar** with animated navigation  
✅ **Dark/Light Theme System** with smooth transitions  
✅ **Dashboard Layout** with navbar and sidebar  
✅ **All Dashboard Pages** (Dashboard, Projects, Meetings, Actions, Decisions, Analytics, Settings)  
✅ **Framer Motion Animations** throughout  
✅ **API Client Layer** for backend communication  
✅ **Shadcn UI Components** (Button, Input, Card, Switch)  
✅ **State Management** with Zustand  
✅ **Responsive Design**  

## Project Structure

```
frontend/
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx (Landing)
│   │   ├── globals.css
│   │   ├── dashboard/
│   │   ├── projects/
│   │   ├── meetings/
│   │   ├── actions/
│   │   ├── decisions/
│   │   ├── analytics/
│   │   └── settings/
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Sidebar.tsx
│   │   │   ├── Navbar.tsx
│   │   │   ├── DashboardLayout.tsx
│   │   │   └── ThemeToggle.tsx
│   │   ├── providers/
│   │   │   └── ThemeProvider.tsx
│   │   └── ui/
│   │       ├── button.tsx
│   │       ├── input.tsx
│   │       ├── card.tsx
│   │       └── switch.tsx
│   ├── hooks/
│   │   ├── useTheme.ts
│   │   └── useAuth.ts
│   └── lib/
│       ├── api.ts
│       └── utils.ts
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── next.config.js
```

## Design System

### Colors

**Light Theme:**
- Background: `#F8FAFC`
- Cards: White
- Primary: Electric Blue
- Accent: Soft Violet

**Dark Theme:**
- Background: `#0B1120`
- Cards: `#111827`
- Primary: Electric Blue with glow
- Accent: Purple with glow

### Key Design Elements

- **Glassmorphism**: Sidebar and cards with backdrop blur
- **Animated Gradients**: Buttons and hero text
- **Smooth Transitions**: Theme toggle, page transitions
- **Glow Effects**: Hover states on cards
- **AI Waveform**: Animated visualization on landing page

## Available Scripts

```bash
npm run dev      # Development server
npm run build    # Production build
npm run start    # Start production server
npm run lint     # Run ESLint
```

## API Integration

API client configured in `src/lib/api.ts`:

- Authentication endpoints
- Projects CRUD (ready for Phase 3)
- Meetings endpoints (ready for Phase 4)
- Automatic token handling
- Error handling

## Next Phase

Phase 2 Frontend Foundation is **COMPLETE**.

Ready for:
- Phase 3: Project Management System
- Authentication UI (Register/Login)
- Project CRUD implementation
