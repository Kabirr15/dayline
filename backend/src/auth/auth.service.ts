import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import type { User } from '../users/user.entity';
import { CredentialsDto } from './dto/credentials.dto';
import { hashPassword, verifyPassword } from './password';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  async register({ email, password }: CredentialsDto) {
    return this.profile(
      await this.users.create(email, await hashPassword(password)),
    );
  }

  async authenticate({ email, password }: CredentialsDto) {
    const user = await this.users.findForLogin(email);
    const valid = await verifyPassword(password, user?.passwordHash);
    if (!valid || !user) throw new UnauthorizedException('Invalid credentials');
    return user;
  }

  async login(credentials: CredentialsDto) {
    const user = await this.authenticate(credentials);
    return { accessToken: await this.jwt.signAsync({ sub: user.id }) };
  }

  async updateProfile(id: number, nickname: string | null) {
    const user = await this.users.updateNickname(id, nickname);
    if (!user) throw new UnauthorizedException();
    return this.profile(user);
  }

  profile({ id, email, nickname, createdAt, updatedAt }: User) {
    return { id, email, nickname: nickname ?? null, createdAt, updatedAt };
  }
}
