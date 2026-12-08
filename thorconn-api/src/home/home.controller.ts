import {
  Controller,
  DefaultValuePipe,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';

import { HomeService } from './home.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { PositiveIntPipe } from '../course/positive-int.pipe';

@Controller('home')
@UseGuards(JwtAuthGuard)
export class HomeController {
  constructor(
    private readonly homeService: HomeService,
  ) {}

  @Get()
  async getHome(
    @CurrentUser() userId: number,
    @Query('langId', new DefaultValuePipe(1), PositiveIntPipe) langId: number,
  ) {
    return this.homeService.getHome(userId, langId);
  }
}
