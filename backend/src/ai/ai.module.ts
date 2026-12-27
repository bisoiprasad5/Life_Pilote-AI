import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { AiSanitizerService } from './ai-sanitizer.service';
import { AiPlannerService } from './ai-planner.service';
import { OllamaService } from './ollama.service';
import { AiChatService } from './ai-chat.service';
import { TasksModule } from '../tasks/tasks.module';
import { UsersModule } from '../users/users.module';
import { CalendarModule } from '../calendar/calendar.module';
import { PrismaModule } from '../prisma/prisma.module';
import { NotesModule } from '../notes/notes.module';
import { BriefingModule } from '../briefing/briefing.module';
import { VoiceModule } from '../voice/voice.module';
import { forwardRef } from '@nestjs/common';
import { resolveJwtSecret } from '../auth/jwt-secret.util';

@Module({
  imports: [
    ConfigModule,
    TasksModule,
    UsersModule,
    CalendarModule,
    PrismaModule,
    forwardRef(() => NotesModule),
    forwardRef(() => BriefingModule),
    forwardRef(() => VoiceModule),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: resolveJwtSecret(configService),
        signOptions: { expiresIn: '7d' },
      }),
    }),
  ],
  controllers: [AiController],
  providers: [AiService, AiSanitizerService, AiPlannerService, OllamaService, AiChatService],
  exports: [AiService, AiSanitizerService, AiPlannerService, OllamaService, AiChatService],
})
export class AiModule {}
