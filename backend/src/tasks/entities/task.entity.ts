import { ApiProperty } from '@nestjs/swagger';
import { Index, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import { User } from '../../users/user.entity';
import { TASK_PRIORITIES, type TaskPriority } from '../task-priority';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('tasks')
export class Task {
  @ApiProperty()
  @PrimaryGeneratedColumn()
  id!: number;

  @ApiProperty()
  @Column({ type: 'varchar', length: 120 })
  title!: string;

  @ApiProperty({ enum: TASK_PRIORITIES, default: 'medium' })
  @Column({ type: 'varchar', length: 6, default: 'medium' })
  priority!: TaskPriority;

  @ApiProperty({ type: String, nullable: true, maxLength: 240 })
  @Column({ type: 'varchar', length: 240, nullable: true })
  nextStep!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  @Column({ type: 'integer', nullable: true })
  focusRemainingMs!: number | null;

  @ApiProperty()
  @Column({ default: false })
  completed!: boolean;

  @ApiProperty()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @ApiProperty()
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
  @ApiProperty()
  @Index('IDX_tasks_ownerId')
  @Column()
  ownerId!: number;

  @ApiProperty()
  @Column()
  workspaceId!: number;

  @ManyToOne(() => User, (user) => user.tasks, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'ownerId', foreignKeyConstraintName: 'FK_tasks_owner' })
  owner!: Relation<User>;
}
