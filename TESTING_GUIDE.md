# BrieflyAI - End-to-End Testing Guide

## Pre-requisites
- PostgreSQL running
- Backend server running on http://localhost:5000
- Frontend running on http://localhost:3000 or 3001
- Valid OpenAI API key configured
- Valid Recall.ai API key configured

## Test Flow

### 1. Authentication Flow
- Navigate to /auth/register
- Create test account: test@example.com / password123
- Should redirect to dashboard after success
- Logout and login again - session should persist

### 2. Project Management
- Click "Projects" in sidebar
- Create new project: "Test Project Q1 2026"
- Should appear in project list
- Click on project to view details
- Edit project name and description
- Verify changes are saved

### 3. Meeting Recording
- Open project detail page
- Click "Add Meeting" button
- Paste a valid Zoom/Google Meet/Teams URL
- Click "Start Recording"
- Bot should join the meeting
- Status should change to "RECORDING"
- After meeting ends, status should update to "TRANSCRIBED" then "PROCESSING"
- Finally status should be "PROCESSED"

### 4. AI Processing Pipeline
When meeting is PROCESSED, verify:
- Summary is generated and displayed
- Key points are extracted
- Action items are created with appropriate confidence
- Decisions are detected
- Speaker analytics are calculated
- Embeddings are generated for RAG

### 5. Actions Page
- Navigate to /actions
- Should show all action items from meetings
- Filter by status: Pending/Completed
- Search for specific actions
- Mark an action as complete - status should update
- Filter should work correctly

### 6. Decisions Page
- Navigate to /decisions
- Should show all decisions from meetings
- Group by project
- Export decisions as JSON
- Search functionality should work

### 7. Analytics Dashboard
- Navigate to /analytics
- Action completion chart should render
- Meeting trends over time should display
- Speaker analytics should show (if available)
- All charts should be interactive

### 8. Knowledge Search (RAG)
- Go to any project page
- Use search/query feature
- Should return relevant meetings, actions, decisions
- Results ranked by similarity/relevance
- Context should be highlighted

### 9. Performance Tests
- Dashboard should load in < 2 seconds
- Animations should be smooth (60fps)
- No stuttering when navigating
- Sidebar collapse should be instant
- Hover effects should respond immediately
- API calls should be cached appropriately

### 10. Error Handling
- Try accessing invalid meeting ID - should show 404
- Try accessing another user's project - should show 403
- Submit invalid form data - should show validation errors
- Disconnect network - should show retry/error message
- CORS should work correctly for both ports 3000 and 3001

## Expected Performance Metrics

### Frontend
- Time to Interactive: < 3s
- First Contentful Paint: < 1s
- Animation frame rate: 60fps
- Bundle size: < 500KB (gzipped)

### Backend
- Auth endpoint: < 100ms
- Dashboard stats: < 200ms (with cache)
- Meeting list: < 150ms
- AI processing: 30-60s per meeting
- Embedding search: < 300ms

### Database
- Query response time: < 50ms
- Connection pool: healthy
- No N+1 queries
- Proper indexes on frequently queried fields

## Common Issues

### Meeting not processing
- Check Recall.ai bot status
- Verify OpenAI API key is valid
- Check backend logs for errors
- Ensure transcript is available

### CORS errors
- Backend should allow both 3000 and 3001
- Check Access-Control-Allow-Origin header
- Restart backend if config changed

### Slow performance
- Check if caching is working
- Verify database indexes
- Check for unnecessary re-renders
- Profile with React DevTools

### Authentication issues
- Clear localStorage
- Check JWT token expiry
- Verify JWT_SECRET is set
- Check password hashing

## Success Criteria
✅ All pages load without errors
✅ Authentication flow works end-to-end
✅ Meetings can be recorded and processed
✅ AI features extract meaningful data
✅ Actions and decisions are tracked
✅ Analytics display correctly
✅ Search/RAG returns relevant results
✅ UI is smooth and responsive
✅ No console errors or warnings
✅ Error handling is graceful
