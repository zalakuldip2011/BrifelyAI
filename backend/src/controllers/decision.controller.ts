import { Response } from 'express';
import prisma from '../config/database';
import { successResponse, errorResponse } from '../utils/response';
import { AuthRequest } from '../middleware/auth';

export const getDecisions = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { projectId, search } = req.query;
    const userEmail = req.user!.email.toLowerCase();

    const filters: any[] = [
      {
        OR: [
          { meeting: { userId: req.user!.id } },
          { meeting: { project: { members: { some: { email: userEmail } } } } },
        ],
      },
    ];

    if (projectId) filters.push({ projectId });
    if (search) {
      filters.push({
        OR: [
          { title: { contains: search as string, mode: 'insensitive' } },
          { description: { contains: search as string, mode: 'insensitive' } },
        ],
      });
    }

    const decisions = await prisma.decision.findMany({
      where: { AND: filters },
      orderBy: { createdAt: 'desc' },
      include: {
        meeting: { select: { id: true, title: true } },
        project: { select: { id: true, name: true } },
      },
    });

    successResponse(res, decisions);
  } catch (error) {
    errorResponse(res, 'Failed to fetch decisions', 500);
  }
};

export const getDecision = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userEmail = req.user!.email.toLowerCase();

    const decision = await prisma.decision.findFirst({
      where: { 
        id: req.params.id,
        AND: [
          {
            OR: [
              { meeting: { userId: req.user!.id } },
              { meeting: { project: { members: { some: { email: userEmail } } } } },
            ],
          },
        ],
      },
      include: {
        meeting: { select: { id: true, title: true } },
        project: { select: { id: true, name: true } },
      },
    });

    if (!decision) {
      errorResponse(res, 'Decision not found', 404);
      return;
    }

    successResponse(res, decision);
  } catch (error) {
    errorResponse(res, 'Failed to fetch decision', 500);
  }
};

export const updateDecision = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { title, description } = req.body;

    const decision = await prisma.decision.findFirst({
      where: { 
        id: req.params.id,
        meeting: { userId: req.user!.id },
      },
    });

    if (!decision) {
      errorResponse(res, 'Decision not found', 404);
      return;
    }

    const updated = await prisma.decision.update({
      where: { id: req.params.id },
      data: {
        ...(title && { title }),
        ...(description !== undefined && { description }),
      },
      include: {
        meeting: { select: { id: true, title: true } },
        project: { select: { id: true, name: true } },
      },
    });

    successResponse(res, updated);
  } catch (error) {
    errorResponse(res, 'Failed to update decision', 500);
  }
};

export const deleteDecision = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const decision = await prisma.decision.findFirst({
      where: { 
        id: req.params.id,
        meeting: { userId: req.user!.id },
      },
    });

    if (!decision) {
      errorResponse(res, 'Decision not found', 404);
      return;
    }

    await prisma.decision.delete({ where: { id: req.params.id } });
    successResponse(res, { message: 'Decision deleted' });
  } catch (error) {
    errorResponse(res, 'Failed to delete decision', 500);
  }
};

export const exportDecisions = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { projectId } = req.query;
    const userEmail = req.user!.email.toLowerCase();

    const filters: any[] = [
      {
        OR: [
          { meeting: { userId: req.user!.id } },
          { meeting: { project: { members: { some: { email: userEmail } } } } },
        ],
      },
    ];
    if (projectId) filters.push({ projectId });

    const decisions = await prisma.decision.findMany({
      where: { AND: filters },
      orderBy: { createdAt: 'desc' },
      include: {
        meeting: { select: { title: true, createdAt: true } },
        project: { select: { name: true } },
      },
    });

    // Format for export
    const exportData = decisions.map((d) => ({
      title: d.title,
      description: d.description,
      meeting: d.meeting?.title,
      project: d.project?.name,
      date: d.createdAt.toISOString(),
      participants: d.participants,
    }));

    successResponse(res, exportData);
  } catch (error) {
    errorResponse(res, 'Failed to export decisions', 500);
  }
};
