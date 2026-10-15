import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsInt,
  Min,
} from 'class-validator';

export enum HabitFrequencyDto {
  DAILY = 'DAILY',
  WEEKLY = 'WEEKLY',
  MONTHLY = 'MONTHLY',
}

export class CreateHabitDto {
  @IsString()
  @IsNotEmpty({ message: 'Habit title is required' })
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(HabitFrequencyDto, {
    message: 'Frequency must be DAILY, WEEKLY, or MONTHLY',
  })
  frequency?: HabitFrequencyDto = HabitFrequencyDto.DAILY;

  @IsOptional()
  @IsInt()
  @Min(1)
  targetCount?: number = 1;

  @IsOptional()
  @IsString()
  unit?: string = 'times';

  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @IsString()
  reminderTime?: string;
}
