starting..-- Optimize database with proper indexes for better performance

-- Indexes for users table (already has unique email)
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at DESC);

-- Indexes for projects table
CREATE INDEX IF NOT EXISTS idx_projects_user_id_created_at ON projects(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_projects_updated_at ON projects(updated_at DESC);

-- Indexes for meetings table
CREATE INDEX IF NOT EXISTS idx_meetings_user_id_status ON meetings(user_id, status);
CREATE INDEX IF NOT EXISTS idx_meetings_project_id_created_at ON meetings(project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_meetings_status_processed_at ON meetings(status, processed_at DESC);
CREATE INDEX IF NOT EXISTS idx_meetings_recall_bot_id ON meetings(recall_bot_id) WHERE recall_bot_id IS NOT NULL;

-- Indexes for actions table
CREATE INDEX IF NOT EXISTS idx_actions_user_id_status ON actions(user_id, status);
CREATE INDEX IF NOT EXISTS idx_actions_project_id_status ON actions(project_id, status);
CREATE INDEX IF NOT EXISTS idx_actions_due_date_status ON actions(due_date ASC, status) WHERE due_date IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_actions_assigned_to ON actions(assigned_to) WHERE assigned_to IS NOT NULL;

-- Indexes for decisions table
CREATE INDEX IF NOT EXISTS idx_decisions_meeting_id ON decisions(meeting_id);
CREATE INDEX IF NOT EXISTS idx_decisions_project_id_created_at ON decisions(project_id, created_at DESC);

-- Indexes for embeddings table
CREATE INDEX IF NOT EXISTS idx_embeddings_project_id_reference ON embeddings(project_id, reference_type, reference_id);
CREATE INDEX IF NOT EXISTS idx_embeddings_reference_lookup ON embeddings(reference_type, reference_id);

-- Analyze tables for query planner
ANALYZE users;
ANALYZE projects;
ANALYZE meetings;
ANALYZE actions;
ANALYZE decisions;
ANALYZE embeddings;

-- Check index usage
-- Run this periodically to identify unused indexes:
-- SELECT schemaname, tablename, indexname, idx_scan 
-- FROM pg_stat_user_indexes 
-- ORDER BY idx_scan ASC;
