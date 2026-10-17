import { IsOptional, IsString, IsIn } from 'class-validator';
import { AnalyticsTimeRange } from '../entities/progress-analytics.entity';

export class AnalyticsQueryDto {
  @IsOptional()
  @IsString()
  @IsIn(['today', 'week', 'month', 'custom'])
  timeRange?: AnalyticsTimeRange = 'week';

  @IsOptional()
  @IsString()
  startDate?: string;

  @IsOptional()
  @IsString()
  endDate?: string;
}
