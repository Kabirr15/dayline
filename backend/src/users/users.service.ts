import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { User } from './user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async create(email: string, passwordHash: string) {
    try {
      return await this.users.save(this.users.create({ email, passwordHash }));
    } catch (error) {
      const driver =
        error instanceof QueryFailedError
          ? (error.driverError as { code?: string })
          : undefined;
      if (driver?.code === '23505') {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }
  }

  findById(id: number) {
    return this.users.findOneBy({ id });
  }

  async updateNickname(id: number, nickname: string | null) {
    await this.users.update(id, { nickname });
    return this.findById(id);
  }

  findForLogin(email: string) {
    return this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();
  }
}
