import { PrismaClient } from '@prisma/client';
import { aiService } from './ai.service';
import type { MeetingContext } from './ai.service';
import { meetingService } from './meeting.service';
import { embeddingService } from './embedding.service';
import { emailService } from './email.service';
import logger from '../config/logger';

const prisma = new PrismaClient();

interface ProcessingResult {
  success: boolean;
  meetingId: string;
  summary?: string;
  actionsCount?: number;
  decisionsCount?: number;
  sentiment?: string;
  error?: string;
}

class ProcessingService {
  /**
   * Process a meeting transcript - main AI pipeline.
   * Always reads the already-stored transcript from DB.
   * (Legacy Recall API fetch has been removed.)
   */
  async processMeeting(meetingId: string): Promise<ProcessingResult> {
    // Delegate to processMeetingFromTranscript which reads from DB
    return this.processMeetingFromTranscript(meetingId);
  }

  /**
   * Store action items in database
   */
  private async storeActionItems(
    meetingId: string,
    projectId: string | null,
    userId: string,
    actionItems: any[]
  ): Promise<number> {
    let count = 0;

    for (const item of actionItems) {
      // Only store high-confidence action items
      if (item.confidence !== undefined && item.confidence < 0.6) continue;

      try {
        const action = await prisma.action.create({
          data: {
            meetingId,
            projectId: projectId || null,
            userId,
            title: item.task,
            assignedTo: item.owner,
            dueDate: item.deadline ? this.parseDeadline(item.deadline) : null,
            status: 'PENDING',
            context: item.context || null,
          },
        });

        // Generate embedding only for project meetings (embeddings are project-scoped)
        if (projectId) {
          await embeddingService.embedAction(
            action.id,
            projectId,
            item.task,
            item.context
          );
        }

        count++;
      } catch (error) {
        logger.warn('Failed to store action item:', error);
      }
    }

    return count;
  }

  /**
   * Store decisions in database
   */
  private async storeDecisions(
    meetingId: string,
    projectId: string | null,
    decisions: any[]
  ): Promise<number> {
    let count = 0;

    for (const decision of decisions) {
      // Only store high-confidence decisions
      if (decision.confidence !== undefined && decision.confidence < 0.6) continue;

      try {
        const decisionRecord = await prisma.decision.create({
          data: {
            meetingId,
            projectId: projectId || null,
            title: typeof decision === 'string' ? decision : decision.decision,
            description: typeof decision === 'string' ? null : decision.context,
            participants: typeof decision === 'string' ? null : (decision.participants?.join(', ') || null),
          },
        });

        // Generate embedding only for project meetings
        if (projectId) {
          await embeddingService.embedDecision(
            decisionRecord.id,
            projectId,
            typeof decision === 'string' ? decision : decision.decision,
            typeof decision === 'string' ? '' : decision.context
          );
        }

        count++;
      } catch (error) {
        logger.warn('Failed to store decision:', error);
      }
    }

    return count;
  }

  /**
   * Parse deadline string to Date
   */
  private parseDeadline(deadline: string): Date | null {
    try {
      // Try parsing ISO date
      if (/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
        return new Date(deadline);
      }

      // Handle relative dates
      const now = new Date();
      const lowerDeadline = deadline.toLowerCase();

      if (lowerDeadline.includes('tomorrow')) {
        now.setDate(now.getDate() + 1);
        return now;
      }

      if (lowerDeadline.includes('next week')) {
        now.setDate(now.getDate() + 7);
        return now;
      }

      if (lowerDeadline.includes('end of week')) {
        const day = now.getDay();
        const daysToFriday = day <= 5 ? 5 - day : 7 - day + 5;
        now.setDate(now.getDate() + daysToFriday);
        return now;
      }

      if (lowerDeadline.includes('next month')) {
        now.setMonth(now.getMonth() + 1);
        return now;
      }

      // Try parsing as-is
      const parsed = new Date(deadline);
      return isNaN(parsed.getTime()) ? null : parsed;
    } catch {
      return null;
    }
  }

  /**
   * Get project context using RAG embeddings
   */
  private async getProjectContextRAG(
    projectId: string,
    meetingContext: string
  ): Promise<string | undefined> {
    try {
      const context = await embeddingService.getRelevantContext(
        projectId,
        meetingContext,
        5
      );

      return context || undefined;
    } catch (error) {
      logger.warn('Failed to get RAG context:', error);
      return undefined;
    }
  }

  /**
   * Generate embeddings for meeting content
   */
  private async generateEmbeddings(
    meetingId: string,
    projectId: string,
    summary: string,
    transcript: string
  ): Promise<void> {
    try {
      await embeddingService.embedMeeting(
        meetingId,
        projectId,
        summary,
        transcript
      );
    } catch (error) {
      logger.warn('Failed to generate embeddings:', error);
      // Don't fail the whole process if embeddings fail
    }
  }

  /**
   * Persist enrichment fields that may not be present in stale Prisma editor types yet.
   */
  private async storeMeetingEnrichment(
    meetingId: string,
    detectedMeetingType: string,
    openQuestions: string[]
  ): Promise<void> {
    try {
      await prisma.$executeRawUnsafe(
        'UPDATE "meetings" SET "detectedMeetingType" = $1, "openQuestions" = $2 WHERE "id" = $3',
        detectedMeetingType,
        openQuestions,
        meetingId,
      );
    } catch (error) {
      logger.warn('Failed to persist meeting enrichment fields:', error);
    }
  }

  /**
   * Process a meeting using the ALREADY-STORED transcript from the database
   * 
   * This is the preferred method when called from webhooks because:
   * - The transcript is already stored in DB by handleTranscriptDone/handleTranscriptReady
   * - The Recall bot session may have expired by the time AI processing runs
   * - Avoids an unnecessary API call to Recall
   * 
   * Falls back to processMeeting() (which re-fetches from Recall) if no DB transcript found
   */
  async processMeetingFromTranscript(meetingId: string): Promise<ProcessingResult> {
    try {
      logger.info(`[AI-FROM-DB] Starting AI processing from stored transcript for meeting ${meetingId}`);

      // Get meeting with stored transcript
      const meeting = await prisma.meeting.findUnique({
        where: { id: meetingId },
        include: {
          project: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      if (!meeting) {
        throw new Error('Meeting not found');
      }

      // Check if transcript is already stored in DB
      const transcriptJson = meeting.transcriptJson as any;
      if (!transcriptJson || !transcriptJson.fullText || transcriptJson.fullText.length === 0) {
        logger.error(`[AI-FROM-DB] No stored transcript found — cannot process`, { meetingId });
        return {
          success: false,
          meetingId,
          error: 'No transcript stored in database',
        };
      }

      // Reconstruct ProcessedTranscript from stored JSON
      const processedTranscript = {
        fullText: transcriptJson.fullText || '',
        segments: transcriptJson.segments || [],
        speakers: transcriptJson.speakers || [],
      };

      const isIndividual = meeting.meetingType === 'INDIVIDUAL';

      logger.info(`[AI-FROM-DB] Using stored transcript`, {
        meetingId,
        meetingType: meeting.meetingType,
        fullTextLength: processedTranscript.fullText.length,
        segmentCount: processedTranscript.segments.length,
        speakerCount: processedTranscript.speakers.length,
      });
      

      // Update status to PROCESSING
      await meetingService.update(meetingId, { status: 'PROCESSING' });

      // Step 1: Preprocess transcript
      logger.info('[AI-FROM-DB] Preprocessing transcript');
      const cleanedTranscript = aiService.preprocessTranscript(processedTranscript);

      // For individual meetings, use comprehensive single-pass analysis
      if (isIndividual) {
        return this.processIndividualMeeting(meetingId, meeting, cleanedTranscript, processedTranscript);
      }

      // For project meetings, use the multi-step pipeline with RAG
      return this.processProjectMeeting(meetingId, meeting, cleanedTranscript, processedTranscript);

    } catch (error) {
      logger.error(`[AI-FROM-DB] Failed to process meeting ${meetingId}:`, error);

      // Update status to FAILED using state-machine-aware method
      await meetingService.updateStatus(meetingId, 'FAILED').catch(() => {});

      return {
        success: false,
        meetingId,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Process an individual meeting using enhanced context-aware AI analysis
   */
  private async processIndividualMeeting(
    meetingId: string,
    meeting: any,
    cleanedTranscript: any,
    _rawTranscript: any,
  ): Promise<ProcessingResult> {
    try {
      logger.info('[AI-INDIVIDUAL] Processing individual meeting with enhanced analysis', { meetingId });

      // Read meeting context from DB (may have been set at creation time)
      const meetingContext = (meeting.meetingContext as MeetingContext) || undefined;

      // Step A: Detect meeting type
      logger.info('[AI-INDIVIDUAL] Step A: Detecting meeting type');
      const typeDetection = await aiService.detectMeetingType(cleanedTranscript);
      const detectedType = typeDetection.confidence >= 0.5 ? typeDetection.meetingType : undefined;
      logger.info('[AI-INDIVIDUAL] Detected meeting type', {
        meetingId,
        detectedType: typeDetection.meetingType,
        confidence: typeDetection.confidence,
      });

      // Single comprehensive AI call (keeping existing pattern for individual)
      const analysis = await aiService.comprehensiveAnalysis(cleanedTranscript);

      // Step B: Detect risks and open questions (enhanced, separate pass)
      logger.info('[AI-INDIVIDUAL] Step B: Detecting risks and open questions');
      const { risks: detailedRisks, openQuestions } = await aiService.detectRisksAndBlockers(
        cleanedTranscript,
        meetingContext,
        detectedType,
      );

    // Store action items
    const actionItemsForStorage = analysis.action_items.map(item => ({
      task: item.task,
      owner: item.owner,
      deadline: (item as any).deadline ?? null,
      priority: item.priority,
      context: '',
    }));
    const actionsCreated = await this.storeActionItems(
      meetingId,
      null, // no projectId for individual meetings
      meeting.userId,
      actionItemsForStorage
    );

    // Store decisions
    const decisionsCreated = await this.storeDecisions(
      meetingId,
      null,
      analysis.decisions
    );

    // Calculate speaker analytics
    const speakerAnalytics = aiService.calculateSpeakerAnalytics(
      cleanedTranscript,
      meeting.duration || 0
    );

    // Build summary text
    const summaryText = `${analysis.summary}\n\nKey Points:\n${analysis.key_points.map((p: string) => `- ${p}`).join('\n')}`;

    // Update meeting with all results (including new fields)
    await meetingService.update(meetingId, {
      summary: summaryText,
      status: 'PROCESSED',
      speakersData: {
        analytics: speakerAnalytics,
        summary: {
          executiveSummary: analysis.summary,
          keyPoints: analysis.key_points,
          risks: analysis.risks,
          opportunities: [],
        },
      } as any,
    });

    // Store sentiment, risks, detected type, and open questions
    await prisma.meeting.update({
      where: { id: meetingId },
      data: {
        sentiment: analysis.sentiment,
        risks: detailedRisks.length > 0
          ? detailedRisks.map(r => `[${r.severity.toUpperCase()}] ${r.risk}`)
          : analysis.risks,
        keyPoints: analysis.key_points,
        processedAt: new Date(),
      },
    });

    await this.storeMeetingEnrichment(
      meetingId,
      typeDetection.meetingType,
      openQuestions.map(q => q.question),
    );

    logger.info(`[AI-INDIVIDUAL] ✅ Successfully processed individual meeting ${meetingId}`, {
      actionsCount: actionsCreated,
      decisionsCount: decisionsCreated,
      sentiment: analysis.sentiment,
      speakersCount: speakerAnalytics.length,
      detectedType: typeDetection.meetingType,
      risksCount: detailedRisks.length,
      openQuestionsCount: openQuestions.length,
    });

    // Step C: Send summary email to the owner for individual meetings (non-blocking)
    logger.info('[AI-INDIVIDUAL] Step C: Sending meeting summary email notification');
    void emailService.sendMeetingSummaryEmail({
      meetingType: 'INDIVIDUAL',
      userId: meeting.userId,
      recipientName: (meeting.user as any)?.name,
      data: {
        meetingId,
        meetingTitle: meeting.title,
        meetingDateTime: (meeting.scheduledAt || meeting.createdAt)?.toISOString?.(),
        participants: cleanedTranscript.speakers || [],
        executiveSummary: analysis.summary,
        keyPoints: analysis.key_points || [],
        actionItems: actionItemsForStorage.map((a: any) => ({
          task: a.task,
          owner: a.owner ?? null,
          deadline: a.deadline ?? null,
          priority: a.priority,
        })),
        decisions: (analysis.decisions || []).map((d: any) => ({
          decision: typeof d === 'string' ? d : d.decision,
          context: typeof d === 'string' ? undefined : (d.context ?? undefined),
          participants: typeof d === 'string' ? undefined : (d.participants ?? undefined),
        })),
      },
    });

    return {
      success: true,
      meetingId,
      summary: summaryText,
      actionsCount: actionsCreated,
      decisionsCount: decisionsCreated,
      sentiment: analysis.sentiment,
    };
    } catch (error) {
      logger.error(`[AI-INDIVIDUAL] Failed to process meeting ${meetingId}:`, error);
      await meetingService.updateStatus(meetingId, 'FAILED').catch(() => {});
      return {
        success: false,
        meetingId,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Process a project-linked meeting using the multi-step RAG-enhanced pipeline
   * with meeting type detection, context injection, and risk analysis.
   */
  private async processProjectMeeting(
    meetingId: string,
    meeting: any,
    cleanedTranscript: any,
    rawTranscript: any,
  ): Promise<ProcessingResult> {
    try {
      // Read meeting context from DB (may have been set at creation time)
      const meetingContext = (meeting.meetingContext as MeetingContext) || undefined;

      // Step 1: Detect meeting type
      logger.info('[AI-PROJECT] Step 1: Detecting meeting type');
      const typeDetection = await aiService.detectMeetingType(cleanedTranscript);
      const detectedType = typeDetection.confidence >= 0.5 ? typeDetection.meetingType : undefined;
      logger.info('[AI-PROJECT] Detected meeting type', {
        meetingId,
        detectedType: typeDetection.meetingType,
        confidence: typeDetection.confidence,
        characteristics: typeDetection.characteristics,
      });

      // Step 2: Get project context using RAG embeddings
      logger.info('[AI-PROJECT] Step 2: Retrieving relevant project context via RAG');
      const projectContext = meeting.projectId
        ? await this.getProjectContextRAG(
            meeting.projectId,
            cleanedTranscript.fullText.substring(0, 1000)
          )
        : undefined;

      // Step 3: Generate context-aware summary (uses type + agenda + RAG)
      logger.info('[AI-PROJECT] Step 3: Generating context-aware summary');
      const summary = await aiService.generateContextAwareSummary(
        cleanedTranscript,
        meetingContext,
        detectedType,
        projectContext,
      );

      const summaryText = `${summary.executiveSummary}\n\nKey Points:\n${summary.keyPoints.map((p: string) => `- ${p}`).join('\n')}`;

      // Step 4: Extract context-aware action items (uses type + participant roles)
      logger.info('[AI-PROJECT] Step 4: Extracting context-aware action items');
      const actionItems = await aiService.extractContextAwareActionItems(
        rawTranscript,
        meetingContext,
        detectedType,
      );

      // Store actions in database
      const actionsCreated = await this.storeActionItems(
        meetingId,
        meeting.projectId,
        meeting.userId,
        actionItems
      );

      // Step 5: Detect context-aware decisions
      logger.info('[AI-PROJECT] Step 5: Detecting context-aware decisions');
      const decisions = await aiService.detectContextAwareDecisions(
        cleanedTranscript,
        meetingContext,
        detectedType,
      );

      // Store decisions in database
      const decisionsCreated = await this.storeDecisions(
        meetingId,
        meeting.projectId,
        decisions
      );

      // Step 6: Detect risks, blockers, and open questions
      logger.info('[AI-PROJECT] Step 6: Detecting risks and open questions');
      const { risks: detailedRisks, openQuestions } = await aiService.detectRisksAndBlockers(
        cleanedTranscript,
        meetingContext,
        detectedType,
      );

      // Step 7: Calculate speaker analytics
      logger.info('[AI-PROJECT] Step 7: Calculating speaker analytics');
      const speakerAnalytics = aiService.calculateSpeakerAnalytics(
        cleanedTranscript,
        meeting.duration || 0
      );

      // Step 8: Update meeting with all results
      await meetingService.update(meetingId, {
        summary: summaryText,
        status: 'PROCESSED',
        speakersData: {
          analytics: speakerAnalytics,
          summary: {
            ...summary,
            risks: summary.risks,
            opportunities: summary.opportunities,
          },
        } as any,
      });

      // Store enriched metadata
      await prisma.meeting.update({
        where: { id: meetingId },
        data: {
          risks: detailedRisks.length > 0
            ? detailedRisks.map(r => `[${r.severity.toUpperCase()}] ${r.risk}`)
            : (summary.risks || []),
          keyPoints: summary.keyPoints || [],
          opportunities: summary.opportunities || [],
          processedAt: new Date(),
        },
      });

      await this.storeMeetingEnrichment(
        meetingId,
        typeDetection.meetingType,
        openQuestions.map(q => q.question),
      );

      // Step 9: Generate and store embeddings for future RAG
      if (meeting.projectId) {
        logger.info('[AI-PROJECT] Step 9: Generating embeddings for RAG');
        await this.generateEmbeddings(
          meetingId,
          meeting.projectId,
          summaryText,
          cleanedTranscript.fullText
        );

        // Step 10: Chunk transcript & store pgvector embeddings for granular RAG
        logger.info('[AI-PROJECT] Step 10: Embedding transcript chunks for RAG');
        const chunksStored = await embeddingService.embedTranscriptChunks(
          meetingId,
          meeting.projectId,
          cleanedTranscript.fullText
        );
        logger.info(`[AI-PROJECT] Stored ${chunksStored} transcript chunks`);
      }

      logger.info(`[AI-PROJECT] ✅ Successfully processed meeting ${meetingId}`, {
        actionsCount: actionsCreated,
        decisionsCount: decisionsCreated,
        speakersCount: speakerAnalytics.length,
        detectedType: typeDetection.meetingType,
        risksCount: detailedRisks.length,
        openQuestionsCount: openQuestions.length,
        hasAgenda: !!meetingContext?.agenda?.length,
      });

      // Step 11: Notify project team members via email (non-blocking)
      if (meeting.projectId) {
        logger.info('[AI-PROJECT] Step 11: Sending meeting summary email notification');
        // emailService.sendMeetingSummaryEmail never throws – errors are logged internally
        void emailService.sendMeetingSummaryEmail({
          meetingType: 'PROJECT',
          projectId: meeting.projectId,
          data: {
            meetingId,
            meetingTitle: meeting.title,
            projectName: (meeting.project as any)?.name ?? 'Your Project',
            meetingDateTime: (meeting.scheduledAt || meeting.createdAt)?.toISOString?.(),
            participants: cleanedTranscript.speakers || [],
            executiveSummary: summary.executiveSummary,
            keyPoints: summary.keyPoints || [],
            actionItems: actionItems.map((a: any) => ({
              task: a.task,
              owner: a.owner ?? null,
              deadline: a.deadline ?? null,
              priority: a.priority,
            })),
            decisions: decisions.map((d: any) => ({
              decision: typeof d === 'string' ? d : d.decision,
              context: typeof d === 'string' ? undefined : (d.context ?? undefined),
              participants: typeof d === 'string' ? undefined : (d.participants ?? undefined),
            })),
          },
        });
      }

      return {
        success: true,
        meetingId,
        summary: summaryText,
        actionsCount: actionsCreated,
        decisionsCount: decisionsCreated,
      };
    } catch (error) {
      logger.error(`[AI-PROJECT] Failed to process meeting ${meetingId}:`, error);
      await meetingService.updateStatus(meetingId, 'FAILED').catch(() => {});
      return {
        success: false,
        meetingId,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Reprocess a meeting (manual trigger)
   */
  async reprocessMeeting(meetingId: string, userId: string): Promise<ProcessingResult> {
    // Verify ownership
    const meeting = await prisma.meeting.findFirst({
      where: {
        id: meetingId,
        userId,
      },
    });

    if (!meeting) {
      throw new Error('Meeting not found or access denied');
    }

    // Prefer using stored transcript over re-fetching from Recall
    return this.processMeetingFromTranscript(meetingId);
  }
}

export const processingService = new ProcessingService();
export default ProcessingService;
