import {
  IsOptional,
  IsString,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsIn,
} from 'class-validator';

export class AvailableSlotDto {
  @IsString()
  startTime: string;

  @IsString()
  endTime: string;

  @IsString()
  formattedSlot: string;

  durationMinutes: number;
  isRecommended?: boolean;
  reason?: string;
}

export class SmartRescheduleProposalDto {
  taskId: string;
  taskTitle: string;
  originalTimeFormatted: string;
  missedMessage: string;
  recommendedSlot: AvailableSlotDto;
  alternativeSlots: AvailableSlotDto[];
  proposalPrompt: string;
  deadline?: string | null;
  deadlinePreserved: boolean;
  isMajorChange: boolean;
  requiresConfirmation: boolean;
  priority: string;
  taskDurationMinutes: number;
  reason: string;
}

export class SmartRescheduleDetectDto {
  @IsOptional()
  @IsString()
  currentTime?: string;

  @IsOptional()
  @IsString()
  timezone?: string;

  @IsOptional()
  @IsArray()
  tasks?: any[];

  @IsOptional()
  @IsArray()
  calendarEvents?: any[];

  @IsOptional()
  @IsString()
  specificTaskId?: string;
}

export class SmartRescheduleDetectResponseDto {
  success: boolean;
  missedTasksCount: number;
  proposals: SmartRescheduleProposalDto[];
  providerUsed: string;
}

export class SmartRescheduleActionDto {
  @IsString()
  @IsNotEmpty()
  taskId: string;

  @IsString()
  @IsIn(['RESCHEDULE', 'SKIP_TODAY', 'KEEP_ORIGINAL', 'ASK_AI'])
  action: 'RESCHEDULE' | 'SKIP_TODAY' | 'KEEP_ORIGINAL' | 'ASK_AI';

  @IsOptional()
  @IsString()
  newStartTime?: string;

  @IsOptional()
  @IsString()
  newEndTime?: string;

  @IsOptional()
  @IsString()
  newDate?: string;

  @IsOptional()
  @IsBoolean()
  confirmed?: boolean;

  @IsOptional()
  @IsString()
  userQuestion?: string;
}

export class SmartRescheduleActionResultDto {
  success: boolean;
  action: string;
  taskId: string;
  message: string;
  deadlinePreserved: boolean;
  task?: any;
  aiResponse?: any;
}

export class AskAiRescheduleDto {
  @IsString()
  @IsNotEmpty()
  taskId: string;

  @IsOptional()
  @IsString()
  question?: string;

  @IsOptional()
  @IsString()
  currentTime?: string;

  @IsOptional()
  @IsString()
  timezone?: string;

  @IsOptional()
  proposal?: any;
}
