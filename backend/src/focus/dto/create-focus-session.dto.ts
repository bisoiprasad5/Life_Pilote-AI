import {
  IsNumber,
  IsOptional,
  IsString,
  IsBoolean,
  Min,
  Max,
  IsIn,
} from 'class-validator';

export class CreateFocusSessionDto {
  @IsOptional()
  @IsString()
  taskId?: string;

  @IsOptional()
  @IsString()
  @IsIn(['POMODORO', 'SHORT_BREAK', 'LONG_BREAK', 'CUSTOM', 'DEEP_WORK'])
  focusType?: 'POMODORO' | 'SHORT_BREAK' | 'LONG_BREAK' | 'CUSTOM' | 'DEEP_WORK';

  @IsNumber()
  @Min(1)
  @Max(720)
  durationMinutes: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  distractions?: number;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  startedAt?: string;

  @IsOptional()
  @IsString()
  completedAt?: string;

  @IsOptional()
  @IsBoolean()
  markTaskCompleted?: boolean;
}
