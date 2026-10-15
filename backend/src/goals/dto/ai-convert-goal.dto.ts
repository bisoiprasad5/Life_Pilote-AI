import { IsOptional, IsBoolean, IsInt, Min, Max, IsDateString, IsArray, IsString } from 'class-validator';

export class AiConvertGoalDto {
  @IsOptional()
  @IsBoolean()
  autoSave?: boolean = true;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  tasksPerMilestone?: number = 2;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsString()
  preferredTime?: string;

  @IsOptional()
  @IsInt()
  daysPerMilestone?: number;

  @IsOptional()
  @IsBoolean()
  autoSchedule?: boolean;

  @IsOptional()
  @IsArray()
  milestoneIds?: string[];
}

export class GeneratedTaskPreview {
  title: string;
  description: string;
  category: string;
  priority: string;
  estimatedMinutes: number;
  milestoneTitle: string;
  milestoneId: string;
  date?: string;
  subtasks?: string[];
}

export class AiConvertGoalResultDto {
  success: boolean;
  goalTitle: string;
  milestonesCount: number;
  generatedTasksCount: number;
  savedTasksCount: number;
  tasks: GeneratedTaskPreview[];
  savedTasks?: any[];
  message: string;
}
