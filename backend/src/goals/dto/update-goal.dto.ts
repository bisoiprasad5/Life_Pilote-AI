import { IsString, IsOptional, IsEnum, IsNumber, Min, Max, IsDateString } from 'class-validator';
import { GoalCategoryDto, GoalPriorityDto, GoalTimeframeDto } from './create-goal.dto';

export enum GoalStatusDto {
  NOT_STARTED = 'NOT_STARTED',
  IN_PROGRESS = 'IN_PROGRESS',
  ON_HOLD = 'ON_HOLD',
  COMPLETED = 'COMPLETED',
  ABANDONED = 'ABANDONED',
}

export class UpdateGoalDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(GoalCategoryDto)
  category?: GoalCategoryDto;

  @IsOptional()
  @IsEnum(GoalPriorityDto)
  priority?: GoalPriorityDto;

  @IsOptional()
  @IsEnum(GoalTimeframeDto)
  timeframe?: GoalTimeframeDto;

  @IsOptional()
  @IsDateString({}, { message: 'targetDate must be a valid ISO date string' })
  targetDate?: string;

  @IsOptional()
  @IsEnum(GoalStatusDto)
  status?: GoalStatusDto;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  progress?: number;

  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @IsString()
  icon?: string;
}

