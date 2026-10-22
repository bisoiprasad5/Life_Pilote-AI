import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { NotesService } from './notes.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateNoteDto } from './dto/create-note.dto';
import { UpdateNoteDto } from './dto/update-note.dto';
import { QueryNotesDto } from './dto/query-notes.dto';

@Controller('notes')
@UseGuards(JwtAuthGuard)
export class NotesController {
  constructor(private readonly notesService: NotesService) {}

  // 1. POST /api/v1/notes - Create a new note
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateNoteDto,
  ) {
    const note = await this.notesService.create(userId, dto);
    return {
      success: true,
      message: 'Note created successfully',
      data: note,
    };
  }

  // 2. GET /api/v1/notes - List notes (with search, tags, pin, and pagination)
  @Get()
  @HttpCode(HttpStatus.OK)
  async findAll(
    @CurrentUser('id') userId: string,
    @Query() query: QueryNotesDto,
  ) {
    const result = await this.notesService.findAll(userId, query);
    return {
      success: true,
      data: result.data,
      meta: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
      },
    };
  }

  // 3. GET /api/v1/notes/tags - Get all unique tags for the current user
  @Get('tags')
  @HttpCode(HttpStatus.OK)
  async getTags(@CurrentUser('id') userId: string) {
    const tags = await this.notesService.getTags(userId);
    return {
      success: true,
      data: tags,
    };
  }

  // 4. GET /api/v1/notes/:id - Get single note (enforces user authorization)
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  async findOne(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    const note = await this.notesService.findOne(userId, id);
    return {
      success: true,
      data: note,
    };
  }

  // 5. PATCH /api/v1/notes/:id - Update note (enforces user authorization)
  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  async update(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateNoteDto,
  ) {
    const updated = await this.notesService.update(userId, id, dto);
    return {
      success: true,
      message: 'Note updated successfully',
      data: updated,
    };
  }

  // PUT alias
  @Put(':id')
  @HttpCode(HttpStatus.OK)
  async updatePut(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateNoteDto,
  ) {
    return this.update(userId, id, dto);
  }

  // 6. DELETE /api/v1/notes/:id - Delete note (enforces user authorization)
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async delete(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    const result = await this.notesService.delete(userId, id);
    return {
      success: true,
      message: result.message,
    };
  }

  // 7. PATCH /api/v1/notes/:id/pin - Toggle or set pin status
  @Patch(':id/pin')
  @HttpCode(HttpStatus.OK)
  async togglePin(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body('isPinned') isPinned?: boolean,
  ) {
    const note = await this.notesService.togglePin(userId, id, isPinned);
    return {
      success: true,
      message: note.isPinned ? 'Note pinned' : 'Note unpinned',
      data: note,
    };
  }

  // 8. POST /api/v1/notes/:id/summarize - AI summarize single note
  @Post(':id/summarize')
  @HttpCode(HttpStatus.OK)
  async summarize(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    const summary = await this.notesService.summarize(userId, { noteId: id });
    return {
      success: true,
      data: summary,
    };
  }
}
