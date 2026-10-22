import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

export class ProcessVoiceCommandDto {
  @IsString()
  @IsNotEmpty({ message: 'Voice command or transcript cannot be empty' })
  command: string;

  @IsOptional()
  @IsBoolean()
  confirmed?: boolean;

  @IsOptional()
  @IsString()
  confirmationToken?: string;

  @IsOptional()
  actionPayload?: any;

  @IsOptional()
  @IsString()
  timezone?: string;

  @IsOptional()
  @IsString()
  currentTime?: string;

  @IsOptional()
  @IsString()
  audioBase64?: string;
}

export class ConfirmVoiceActionDto {
  @IsOptional()
  actionPayload?: any;

  @IsOptional()
  @IsString()
  intent?: string;

  @IsBoolean()
  confirmed: boolean;

  @IsOptional()
  @IsString()
  timezone?: string;
}
