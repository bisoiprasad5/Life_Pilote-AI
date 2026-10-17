import { IsNumber, IsOptional, IsString, Min, Max } from 'class-validator';

export class LogWaterDto {
  @IsNumber()
  @Min(1)
  @Max(5000)
  amountMl: number;

  @IsOptional()
  @IsString()
  loggedAt?: string;
}
