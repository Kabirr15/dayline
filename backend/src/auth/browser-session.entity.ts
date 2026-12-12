import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('browser_sessions')
export class BrowserSession {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  tokenHash!: string;

  @Column()
  userId!: number;

  @Column({ type: 'timestamptz' })
  expiresAt!: Date;
}
