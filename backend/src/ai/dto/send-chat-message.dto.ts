import { IsString, IsOptional, IsBoolean, MinLength } from 'class-validator';

export class SendChatMessageDto {
  @IsOptional()
  @IsString()
  conversationId?: string;

  @IsString()
  @MinLength(1)
  message: string;

  @IsOptional()
  @IsString()
  model?: string;

  @IsOptional()
  @IsBoolean()
  includeContext?: boolean = true;
}

export class CreateConversationDto {
  @IsOptional()
  @IsString()
  title?: string;
}
