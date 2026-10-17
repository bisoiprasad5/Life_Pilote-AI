import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { TasksModule } from './tasks/tasks.module';
import { CalendarModule } from './calendar/calendar.module';
import { AiModule } from './ai/ai.module';
import { NotificationsModule } from './notifications/notifications.module';
import { HabitsModule } from './habits/habits.module';
import { GoalsModule } from './goals/goals.module';
import { StudyModule } from './study/study.module';
import { DietModule } from './diet/diet.module';
import { GroceryModule } from './grocery/grocery.module';
import { WaterModule } from './water/water.module';
import { FocusModule } from './focus/focus.module';
import { AnalyticsModule } from './analytics/analytics.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    UsersModule,
    AuthModule,
    TasksModule,
    CalendarModule,
    AiModule,
    NotificationsModule,
    HabitsModule,
    GoalsModule,
    StudyModule,
    DietModule,
    GroceryModule,
    WaterModule,
    FocusModule,
    AnalyticsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
