import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('workspaces')
export class Workspace {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ length: 48 })
  name!: string;

  @Column()
  ownerId!: number;

  @Column({ default: false })
  isDefault!: boolean;
}
