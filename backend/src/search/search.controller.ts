import {
  Controller,
  Get,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { SearchService } from './search.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SearchQueryDto } from './dto/search-query.dto';

@Controller('search')
@UseGuards(JwtAuthGuard)
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  /**
   * GET /api/v1/search?q=query&category=all&limit=10
   * Global search across tasks, notes, goals, habits, study plans, meals, and calendar.
   * Strictly authorized and isolated to the authenticated user.
   */
  @Get()
  @HttpCode(HttpStatus.OK)
  async globalSearch(
    @CurrentUser('id') userId: string,
    @Query() query: SearchQueryDto,
  ) {
    const result = await this.searchService.search(userId, query);
    return {
      success: true,
      data: result,
    };
  }
}
