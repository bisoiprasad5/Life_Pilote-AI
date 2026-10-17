import { IsString, IsOptional, IsBoolean } from 'class-validator';

export class GenerateGroceryDto {
  @IsOptional()
  @IsString()
  mealPlanId?: string;

  @IsOptional()
  @IsBoolean()
  clearExisting?: boolean = false;
}
