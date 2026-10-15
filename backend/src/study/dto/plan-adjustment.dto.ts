import { IsString, IsNotEmpty, IsOptional, IsBoolean } from 'class-validator';
import { Transform } from 'class-transformer';

export class CheckPlanAdjustmentDto {
  @IsOptional()
  @IsString()
  planId?: string;

  @IsOptional()
  @IsString()
  examId?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true || value === 1 || value === '1')
  @IsBoolean()
  simulateLag?: boolean;
}

export class ApplyPlanAdjustmentDto {
  @IsOptional()
  @IsString()
  planId?: string;

  @IsOptional()
  @IsString()
  examId?: string;

  @IsString()
  @IsNotEmpty({ message: 'adjustmentOptionId is required' })
  adjustmentOptionId: string;

  @IsBoolean({ message: 'confirmedByUser must be a boolean' })
  confirmedByUser: boolean;
}
