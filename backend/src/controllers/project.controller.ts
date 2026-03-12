import { Response, NextFunction } from 'express';
import { ProjectService } from '../services/project.service';
import { ApiResponse } from '../utils/response';
import { AuthRequest } from '../middleware/auth';

export class ProjectController {
  static async create(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const project = await ProjectService.create(req.userId, req.body);

      res.status(201).json(
        ApiResponse.success(project, 'Project created successfully', 201)
      );
    } catch (error) {
      if (error instanceof Error) {
        res.status(400).json(ApiResponse.error(error.message, 400));
      } else {
        next(error);
      }
    }
  }

  static async getAll(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const projects = await ProjectService.getAll(req.userId);

      res.status(200).json(
        ApiResponse.success(projects, 'Projects fetched successfully', 200)
      );
    } catch (error) {
      next(error);
    }
  }

  static async getById(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const project = await ProjectService.getById(req.userId, req.params.id);

      res.status(200).json(
        ApiResponse.success(project, 'Project fetched successfully', 200)
      );
    } catch (error) {
      if (error instanceof Error) {
        res.status(404).json(ApiResponse.error(error.message, 404));
      } else {
        next(error);
      }
    }
  }

  static async update(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const project = await ProjectService.update(
        req.userId,
        req.params.id,
        req.body
      );

      res.status(200).json(
        ApiResponse.success(project, 'Project updated successfully', 200)
      );
    } catch (error) {
      if (error instanceof Error) {
        res.status(404).json(ApiResponse.error(error.message, 404));
      } else {
        next(error);
      }
    }
  }

  static async delete(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const result = await ProjectService.delete(req.userId, req.params.id);

      res.status(200).json(
        ApiResponse.success(result, 'Project deleted successfully', 200)
      );
    } catch (error) {
      if (error instanceof Error) {
        res.status(404).json(ApiResponse.error(error.message, 404));
      } else {
        next(error);
      }
    }
  }

  static async getStats(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const stats = await ProjectService.getStats(req.userId, req.params.id);

      res.status(200).json(
        ApiResponse.success(stats, 'Project stats fetched successfully', 200)
      );
    } catch (error) {
      if (error instanceof Error) {
        res.status(404).json(ApiResponse.error(error.message, 404));
      } else {
        next(error);
      }
    }
  }
}
