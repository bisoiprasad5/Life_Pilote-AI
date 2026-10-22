import { IsOptional, IsString } from 'class-validator';

export class MorningBriefingQueryDto {
  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @IsString()
  timezone?: string;
}

export class DismissBriefingDto {
  @IsOptional()
  @IsString()
  date?: string;
}
