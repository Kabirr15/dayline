import { ApiOkResponse } from '@nestjs/swagger';
import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOkResponse({ schema: { type: 'string' } })
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('about')
  @ApiOkResponse({ schema: { type: 'string' } })
  getAbout(): string {
    return 'This is my Task Manager API';
  }
}
