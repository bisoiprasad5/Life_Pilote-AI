import { IsOptional, IsString, IsBoolean } from 'class-validator';
import { Transform } from 'class-transformer';

export class QueryHabitsDto {
  @IsOptional()
  @IsString()
  frequency?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  includeArchived?: boolean = false;

  @IsOptional()
  @IsString()
  search?: string;
}
