import { IsOptional, IsBoolean, IsString, IsDateString } from 'class-validator';

export class ToggleSessionDto {
  @IsOptional()
  @IsBoolean()
  isCompleted?: boolean;

  @IsOptional()
  @IsDateString()
  date?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateExamDto {
  @IsString()
  title: string;

  @IsString()
  subjectIdOrName: string;

  @IsDateString()
  examDate: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  targetGrade?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
