import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { Workspace } from './workspace.entity';
import { Task } from '../tasks/entities/task.entity';

@Injectable()
export class WorkspacesService {
  constructor(
    @InjectRepository(Workspace)
    private readonly workspaces: Repository<Workspace>,
  ) {}

  async list(ownerId: number) {
    return this.workspaces.find({
      where: { ownerId },
      select: { id: true, name: true, isDefault: true },
      order: { isDefault: 'DESC', id: 'ASC' },
    });
  }

  async create(ownerId: number, name: string) {
    try {
      const workspace = await this.workspaces.save(
        this.workspaces.create({ ownerId, name, isDefault: false }),
      );
      return {
        id: workspace.id,
        name: workspace.name,
        isDefault: workspace.isDefault,
      };
    } catch (error) {
      const constraint =
        error instanceof QueryFailedError
          ? (error.driverError as { constraint?: string }).constraint
          : undefined;
      if (constraint === 'UQ_workspaces_owner_name')
        throw new ConflictException(
          'A workspace with this name already exists',
        );
      throw error;
    }
  }

  async requireId(ownerId: number, id?: number) {
    if (id !== undefined && (id < 1 || id > 2147483647))
      throw new BadRequestException('Invalid workspace ID');
    const workspace = await this.workspaces.findOneBy(
      id === undefined ? { ownerId, isDefault: true } : { id, ownerId },
    );
    if (!workspace) throw new NotFoundException('Workspace not found');
    return workspace.id;
  }

  async remove(ownerId: number, id: number) {
    if (!Number.isInteger(id) || id < 1 || id > 2147483647)
      throw new BadRequestException('Invalid workspace ID');
    return this.workspaces.manager.transaction(async (manager) => {
      // Lock the workspace before moving tasks so a concurrent insert cannot slip in before deletion.
      const target = await manager.findOne(Workspace, {
        where: { id, ownerId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!target) throw new NotFoundException('Workspace not found');
      if (target.isDefault)
        throw new ConflictException('The Personal workspace cannot be deleted');
      const personal = await manager.findOneByOrFail(Workspace, {
        ownerId,
        isDefault: true,
      });
      const moved = await manager.update(
        Task,
        { workspaceId: id, ownerId },
        { workspaceId: personal.id },
      );
      await manager.delete(Workspace, { id, ownerId });
      return { id, personalId: personal.id, movedTasks: moved.affected ?? 0 };
    });
  }
}
