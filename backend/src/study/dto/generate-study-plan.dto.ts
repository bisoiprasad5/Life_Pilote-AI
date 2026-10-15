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

export enum KnowledgeLevelDto {
  BEGINNER = 'BEGINNER',
  INTERMEDIATE = 'INTERMEDIATE',
  ADVANCED = 'ADVANCED',
}

export class ChapterInputDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  subject?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  difficulty?: number = 3;

  @IsOptional()
  @IsEnum(KnowledgeLevelDto)
  currentKnowledgeLevel?: KnowledgeLevelDto = KnowledgeLevelDto.INTERMEDIATE;
}

export class SubjectInputDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsArray()
  chapters?: Array<string | ChapterInputDto>;
}

export class GenerateStudyPlanDto {
  @IsString()
  @IsNotEmpty({ message: 'Course name is required (e.g., Computer Science, Pre-Med, CFA)' })
  course: string;

  @IsArray({ message: 'Subjects must be a list of subjects' })
  @IsNotEmpty({ message: 'At least one subject is required' })
  subjects: Array<string | SubjectInputDto>;

  @IsOptional()
  @IsArray()
  chapters?: Array<string | ChapterInputDto>;

  @IsDateString({}, { message: 'examDate must be a valid ISO date string' })
  @IsNotEmpty({ message: 'examDate is required' })
  examDate: string;

  @IsOptional()
  @IsNumber()
  @Min(0.5)
  @Max(16)
  availableStudyHours: number = 3; // Daily available hours

  @IsOptional()
  @IsEnum(KnowledgeLevelDto)
  currentKnowledgeLevel?: KnowledgeLevelDto = KnowledgeLevelDto.INTERMEDIATE;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsArray()
  preferredStudySlots?: string[]; // e.g. ["09:00", "19:00"]

  @IsOptional()
  @IsBoolean()
  autoSave?: boolean = true;
}
