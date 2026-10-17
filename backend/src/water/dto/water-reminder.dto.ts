import { IsBoolean, IsOptional, IsNumber, IsString, Min, Max } from 'class-validator';

export class WaterReminderDto {
  @IsBoolean()
  enabled: boolean;

  @IsOptional()
  @IsNumber()
  @Min(15)
  @Max(720)
  intervalMinutes?: number = 120; // Default: every 2 hours

  @IsOptional()
  @IsString()
  channel?: string = 'IN_APP'; // IN_APP, PUSH, EMAIL
}
