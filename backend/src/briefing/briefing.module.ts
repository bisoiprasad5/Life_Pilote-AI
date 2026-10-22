import { Module, forwardRef } from '@nestjs/common';
import { BriefingController } from './briefing.controller';
import { BriefingService } from './briefing.service';
import { PrismaModule } from '../prisma/prisma.module';
import { TasksModule } from '../tasks/tasks.module';
import { CalendarModule } from '../calendar/calendar.module';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { AiModule } from '../ai/ai.module';

import { HabitsModule } from '../habits/habits.module';
import { FocusModule } from '../focus/focus.module';
import { StudyModule } from '../study/study.module';

@Module({
  imports: [
    PrismaModule,
    TasksModule,
    CalendarModule,
    AuthModule,
    UsersModule,
    HabitsModule,
    FocusModule,
    StudyModule,
    forwardRef(() => AiModule),
  ],
  controllers: [BriefingController],
  providers: [BriefingService],
  exports: [BriefingService],
})
export class BriefingModule {}
