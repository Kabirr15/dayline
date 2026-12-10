import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { User } from '../users/user.entity';
import { AuthService } from './auth.service';
import { CredentialsDto } from './dto/credentials.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { TokenResponse, UserResponse } from './dto/auth-response.dto';
import { CurrentUser, JwtAuthGuard } from './guards/jwt-auth.guard';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @ApiCreatedResponse({ type: UserResponse })
  @ApiBadRequestResponse()
  @ApiConflictResponse()
  register(@Body() credentials: CredentialsDto) {
    return this.auth.register(credentials);
  }

  @Post('login')
  @HttpCode(200)
  @ApiOkResponse({ type: TokenResponse })
  @ApiBadRequestResponse()
  @ApiUnauthorizedResponse()
  login(@Body() credentials: CredentialsDto) {
    return this.auth.login(credentials);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOkResponse({ type: UserResponse })
  @ApiUnauthorizedResponse()
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: User) {
    return this.auth.profile(user);
  }

  @Patch('me')
  @ApiBearerAuth()
  @ApiOkResponse({ type: UserResponse })
  @ApiBadRequestResponse()
  @ApiUnauthorizedResponse()
  @UseGuards(JwtAuthGuard)
  updateMe(@CurrentUser() user: User, @Body() body: UpdateProfileDto) {
    return this.auth.updateProfile(user.id, body.nickname);
  }
}
