import {
  Controller,
  Get,
  Put,
  Patch,
  Post,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { PersonalizationService } from './personalization.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  UpdatePersonalizationDto,
  TogglePersonalizationDto,
} from './dto/personalization.dto';

@Controller('personalization')
@UseGuards(JwtAuthGuard)
export class PersonalizationController {
  constructor(private readonly personalizationService: PersonalizationService) {}

  /**
   * 1. GET /api/v1/personalization
   * Retrieve the user's AI personalization preferences across all 8 planning areas.
   */
  @Get()
  @HttpCode(HttpStatus.OK)
  async getProfile(@CurrentUser('id') userId: string) {
    const data = await this.personalizationService.getProfile(userId);
    return {
      success: true,
      data,
    };
  }

  /**
   * 2. PUT /api/v1/personalization
   * Edit/update personalization preferences.
   */
  @Put()
  @HttpCode(HttpStatus.OK)
  async updateProfile(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdatePersonalizationDto,
  ) {
    const data = await this.personalizationService.updateProfile(userId, dto);
    return {
      success: true,
      message: 'Personalization preferences updated successfully.',
      data,
    };
  }

  /**
   * 3. PATCH /api/v1/personalization/toggle
   * Enable or disable personalization.
   */
  @Patch('toggle')
  @HttpCode(HttpStatus.OK)
  async togglePersonalization(
    @CurrentUser('id') userId: string,
    @Body() dto: TogglePersonalizationDto,
  ) {
    return this.personalizationService.toggle(userId, dto);
  }

  /**
   * 4. POST /api/v1/personalization/reset
   * Reset personalization preferences back to default template.
   */
  @Post('reset')
  @HttpCode(HttpStatus.OK)
  async resetProfile(@CurrentUser('id') userId: string) {
    return this.personalizationService.reset(userId);
  }

  /**
   * 5. POST /api/v1/personalization/learn
   * Analyze recent user tasks and activity to calibrate preference values.
   */
  @Post('learn')
  @HttpCode(HttpStatus.OK)
  async learnFromActivity(@CurrentUser('id') userId: string) {
    return this.personalizationService.learnFromUserActivity(userId);
  }
}
