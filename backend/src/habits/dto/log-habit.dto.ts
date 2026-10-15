import { IsOptional, IsString, IsInt, Min, IsDateString } from 'class-validator';

export class LogHabitDto {
  @IsOptional()
  @IsDateString({}, { message: 'date must be a valid ISO date string' })
  date?: string; // Defaults to today (midnight UTC)

  @IsOptional()
  @IsInt()
  @Min(0)
  completedCount?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}
