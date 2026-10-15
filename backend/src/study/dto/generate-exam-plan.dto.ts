import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsArray,
  IsNumber,
  Min,
  Max,
  IsDateString,
  IsEnum,
  IsBoolean,
} from 'class-validator';

export enum ExamDifficultyDto {
  EASY = 'EASY',
  MEDIUM = 'MEDIUM',
  HARD = 'HARD',
  CRITICAL = 'CRITICAL',
}

export class ExamTopicInputDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  subject?: string;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsEnum(ExamDifficultyDto)
  difficulty?: ExamDifficultyDto = ExamDifficultyDto.MEDIUM;
}

export class GenerateExamPlanDto {
  @IsString()
  @IsNotEmpty({ message: 'Exam name is required (e.g. Data Structures & Algorithms Midterm)' })
  examName: string;

  @IsDateString({}, { message: 'examDate must be a valid ISO date string' })
  @IsNotEmpty({ message: 'examDate is required' })
  examDate: string;

  @IsArray({ message: 'Subjects must be an array of subject names' })
  @IsNotEmpty({ message: 'At least one subject is required' })
  subjects: string[];

  @IsOptional()
  @IsArray()
  topics?: Array<string | ExamTopicInputDto>;

  @IsOptional()
  @IsEnum(ExamDifficultyDto)
  difficulty?: ExamDifficultyDto = ExamDifficultyDto.MEDIUM;

  @IsOptional()
  @IsNumber()
  @Min(0.5)
  @Max(16)
  availableHoursPerDay?: number = 2.5;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsBoolean()
  autoSave?: boolean = true;
}
