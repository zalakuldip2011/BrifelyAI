import { Response } from 'express';
import dashboardService from '../services/dashboard.service';
import { successResponse, errorResponse } from '../utils/response';
import { AuthRequest } from '../middleware/auth';

export const getStats = async (req: AuthRequest, res: Response) => {
  try {
    const stats = await dashboardService.getStats(req.user!.id);
    successResponse(res, stats);
  } catch (error) {
    errorResponse(res, 'Failed to fetch dashboard stats', 500);
  }
};

export const getActionStats = async (req: AuthRequest, res: Response) => {
  try {
    const stats = await dashboardService.getActionStats(req.user!.id);
    successResponse(res, stats);
  } catch (error) {
    errorResponse(res, 'Failed to fetch action stats', 500);
  }
};

export const getMeetingTrends = async (req: AuthRequest, res: Response) => {
  try {
    const days = parseInt(req.query.days as string) || 30;
    const trends = await dashboardService.getMeetingTrends(req.user!.id, days);
    successResponse(res, trends);
  } catch (error) {
    errorResponse(res, 'Failed to fetch meeting trends', 500);
  }
};

export const getSpeakerAnalytics = async (req: AuthRequest, res: Response) => {
  try {
    const analytics = await dashboardService.getSpeakerAnalytics(req.user!.id);
    successResponse(res, analytics);
  } catch (error) {
    errorResponse(res, 'Failed to fetch speaker analytics', 500);
  }
};

export const getAdvancedSpeakerAnalytics = async (req: AuthRequest, res: Response) => {
  try {
    const analytics = await dashboardService.getSpeakerAnalyticsAdvanced(req.user!.id);
    successResponse(res, analytics);
  } catch (error) {
    errorResponse(res, 'Failed to fetch advanced speaker analytics', 500);
  }
};

export const getProjectStats = async (req: AuthRequest, res: Response) => {
  try {
    const { projectId } = req.params;
    const stats = await dashboardService.getProjectStats(req.user!.id, projectId);
    successResponse(res, stats);
  } catch (error) {
    errorResponse(res, 'Failed to fetch project stats', 500);
  }
};
