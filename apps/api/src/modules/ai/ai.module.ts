import { Module } from '@nestjs/common';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { OpenAiService } from './openai.service';
import { AiCreditsService } from './ai-credits.service';

@Module({
  controllers: [AiController],
  providers: [AiService, OpenAiService, AiCreditsService],
  exports: [AiService],
})
export class AiModule {}
