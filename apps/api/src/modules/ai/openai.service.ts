import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import OpenAI from 'openai';
import type { ChatCompletion } from 'openai/resources/chat/completions';
import { AppConfig } from '../../config/configuration';

export interface JsonSchemaSpec {
  name: string;
  schema: Record<string, unknown>;
}

export interface StructuredCallArgs {
  system: string;
  user: string;
  schema: JsonSchemaSpec;
  temperature?: number;
  model?: string;
}

export interface StructuredCallResult<T> {
  data: T;
  tokensIn: number;
  tokensOut: number;
  model: string;
  latencyMs: number;
  rawCompletionId: string | null;
}

/**
 * Thin wrapper over the OpenAI SDK. Two responsibilities:
 *   1. Force structured JSON output via the response_format json_schema mode.
 *   2. Capture timing + token usage so callers can persist AiUsage rows.
 *
 * All callers should pass a Zod schema → JSON Schema converter result.
 */
@Injectable()
export class OpenAiService {
  private readonly logger = new Logger(OpenAiService.name);
  private client: OpenAI | null = null;

  constructor(private readonly config: AppConfig) {}

  private getClient(): OpenAI {
    if (!this.client) {
      const key = this.config.openai.apiKey;
      if (!key) throw new InternalServerErrorException('OPENAI_NOT_CONFIGURED');
      this.client = new OpenAI({ apiKey: key });
    }
    return this.client;
  }

  async structured<T>(args: StructuredCallArgs): Promise<StructuredCallResult<T>> {
    const model = args.model ?? this.config.openai.model;
    const start = Date.now();

    let completion: ChatCompletion;
    try {
      completion = await this.getClient().chat.completions.create({
        model,
        temperature: args.temperature ?? 0.2,
        messages: [
          { role: 'system', content: args.system },
          { role: 'user', content: args.user },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: args.schema.name,
            strict: true,
            schema: args.schema.schema as never,
          },
        },
      });
    } catch (e) {
      this.logger.error(`openai call failed: ${(e as Error).message}`);
      throw new InternalServerErrorException('AI_CALL_FAILED');
    }

    const latencyMs = Date.now() - start;
    const text = completion.choices[0]?.message?.content;
    if (!text) throw new InternalServerErrorException('AI_EMPTY_RESPONSE');

    let parsed: T;
    try {
      parsed = JSON.parse(text) as T;
    } catch {
      throw new InternalServerErrorException('AI_INVALID_JSON');
    }

    return {
      data: parsed,
      tokensIn: completion.usage?.prompt_tokens ?? 0,
      tokensOut: completion.usage?.completion_tokens ?? 0,
      model,
      latencyMs,
      rawCompletionId: completion.id ?? null,
    };
  }

  /**
   * Rough cost estimate in cents — used only for budgeting/analytics, not billing.
   * Adjust the table as model prices evolve.
   */
  estimateCostCents(args: { model: string; tokensIn: number; tokensOut: number }): number {
    const table: Record<string, { in: number; out: number }> = {
      'gpt-4o-mini':  { in: 0.000015, out: 0.00006 }, // $/token
      'gpt-4o':       { in: 0.0025 / 1000, out: 0.01 / 1000 },
      'gpt-4-turbo':  { in: 0.01 / 1000, out: 0.03 / 1000 },
    };
    const row = table[args.model] ?? table['gpt-4o-mini']!;
    const usd = args.tokensIn * row.in + args.tokensOut * row.out;
    return Math.ceil(usd * 100);
  }
}
