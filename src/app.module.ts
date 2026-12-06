import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { BcryptModule } from './bcrypt/bcrypt.module.js';

@Module({
  imports: [AuthModule, PrismaModule, BcryptModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
