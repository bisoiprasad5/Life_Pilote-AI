import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';

export class NightReviewQueryDto {
  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @IsString()
  timezone?: string;
}

export class RescheduleNightTasksDto {
  @IsArray()
  @IsString({ each: true })
  taskIds: string[];

  @IsOptional()
  @IsBoolean()
  confirmed?: boolean;

  @IsOptional()
  @IsString()
  targetDate?: string;
}

export class SaveNightReviewDto {
  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @IsNumber()
  completedTasksCount?: number;

  @IsOptional()
  @IsNumber()
  missedTasksCount?: number;

  @IsOptional()
  @IsNumber()
  rescheduledTasksCount?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  rescheduledTaskIds?: string[];

  @IsOptional()
  @IsNumber()
  studyMinutes?: number;

  @IsOptional()
  @IsNumber()
  focusMinutes?: number;

  @IsOptional()
  @IsNumber()
  habitCompletedCount?: number;

  @IsOptional()
  @IsNumber()
  habitTotalCount?: number;

  @IsOptional()
  @IsNumber()
  habitCompletionRate?: number;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  reflection?: string;

  @IsOptional()
  @IsString()
  mood?: string;

  @IsOptional()
  data?: any;
}
