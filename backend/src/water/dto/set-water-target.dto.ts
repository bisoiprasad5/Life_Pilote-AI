import { IsNumber, Min, Max } from 'class-validator';

export class SetWaterTargetDto {
  @IsNumber()
  @Min(500)
  @Max(10000)
  dailyTargetMl: number;
}
