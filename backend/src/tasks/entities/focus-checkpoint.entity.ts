import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('focus_checkpoints')
export class FocusCheckpoint {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  taskId!: number;

  @Column('uuid')
  attemptId!: string;

  @Column({ type: 'varchar', length: 240, nullable: true })
  note!: string | null;

  @Column()
  remainingMs!: number;

  @Column()
  completed!: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
