import { IsOptional, IsString } from 'class-validator';

export class SummarizeNoteDto {
  @IsOptional()
  @IsString()
  noteId?: string;

  @IsOptional()
  @IsString()
  content?: string;

  @IsOptional()
  @IsString()
  title?: string;
}
