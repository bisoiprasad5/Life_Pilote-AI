import { IsOptional, IsBoolean, IsString } from 'class-validator';

export class ToggleMealDto {
  @IsOptional()
  @IsBoolean()
  isCompleted?: boolean;

  @IsOptional()
  @IsString()
  notes?: string;
}
