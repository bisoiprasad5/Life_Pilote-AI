import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsDateString,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CreateMilestoneDto } from './milestone.dto';

export enum GoalCategoryDto {
  CAREER = 'CAREER',
  FITNESS = 'FITNESS',
  FINANCE = 'FINANCE',
  LEARNING = 'LEARNING',
  PERSONAL = 'PERSONAL',
  RELATIONSHIPS = 'RELATIONSHIPS',
  HEALTH = 'HEALTH',
  OTHER = 'OTHER',
}

export enum GoalPriorityDto {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
  CRITICAL = 'CRITICAL',
}

export enum GoalTimeframeDto {
  SHORT_TERM = 'SHORT_TERM',
  LONG_TERM = 'LONG_TERM',
}

export class CreateGoalDto {
  @IsString()
  @IsNotEmpty({ message: 'Goal title is required' })
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(GoalCategoryDto)
  category?: GoalCategoryDto = GoalCategoryDto.PERSONAL;

  @IsOptional()
  @IsEnum(GoalPriorityDto)
  priority?: GoalPriorityDto = GoalPriorityDto.MEDIUM;

  @IsOptional()
  @IsEnum(GoalTimeframeDto)
  timeframe?: GoalTimeframeDto = GoalTimeframeDto.SHORT_TERM;

  @IsOptional()
  @IsDateString({}, { message: 'targetDate must be a valid ISO date string' })
  targetDate?: string;

  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @IsArray()
  milestones?: Array<string | CreateMilestoneDto>;

  @IsOptional()
  @IsArray()
  initialMilestones?: Array<string | CreateMilestoneDto>;
}

