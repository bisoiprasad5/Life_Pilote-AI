import { IsOptional, IsString } from 'class-validator';

export class QueryGoalsDto {
  @IsOptional()
  @IsString()
  timeframe?: string; // 'SHORT_TERM' | 'LONG_TERM' | 'ALL'

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  search?: string;
}
