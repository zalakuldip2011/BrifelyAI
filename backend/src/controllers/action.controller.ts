import { Response } from 'express';
import prisma from '../config/database';
import { successResponse, errorResponse } from '../utils/response';
import { AuthRequest } from '../middleware/auth';

export const getActions = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { projectId, status, assignedTo } = req.query;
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
    if (status) filters.push({ status });
    if (assignedTo) filters.push({ assignedTo: { contains: assignedTo as string, mode: 'insensitive' } });

    const actions = await prisma.action.findMany({
      where: { AND: filters },
      orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
      include: {
        meeting: { select: { id: true, title: true } },
        project: { select: { id: true, name: true } },
      },
    });

    successResponse(res, actions);
  } catch (error) {
    errorResponse(res, 'Failed to fetch actions', 500);
  }
};

export const getAction = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userEmail = req.user!.email.toLowerCase();

    const action = await prisma.action.findFirst({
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

    if (!action) {
      errorResponse(res, 'Action not found', 404);
      return;
    }

    successResponse(res, action);
  } catch (error) {
    errorResponse(res, 'Failed to fetch action', 500);
  }
};

export const updateAction = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, assignedTo, dueDate, title, description } = req.body;

    const action = await prisma.action.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
    });

    if (!action) {
      errorResponse(res, 'Action not found', 404);
      return;
    }

    const updated = await prisma.action.update({
      where: { id: req.params.id },
      data: {
        ...(status && { status }),
        ...(assignedTo !== undefined && { assignedTo }),
        ...(dueDate !== undefined && { dueDate: dueDate ? new Date(dueDate) : null }),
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
    errorResponse(res, 'Failed to update action', 500);
  }
};

export const deleteAction = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const action = await prisma.action.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
    });

    if (!action) {
      errorResponse(res, 'Action not found', 404);
      return;
    }

    await prisma.action.delete({ where: { id: req.params.id } });
    successResponse(res, { message: 'Action deleted' });
  } catch (error) {
    errorResponse(res, 'Failed to delete action', 500);
  }
};

export const markComplete = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const action = await prisma.action.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
    });

    if (!action) {
      errorResponse(res, 'Action not found', 404);
      return;
    }

    const updated = await prisma.action.update({
      where: { id: req.params.id },
      data: { status: 'COMPLETED' },
    });

    successResponse(res, updated);
  } catch (error) {
    errorResponse(res, 'Failed to complete action', 500);
  }
};
