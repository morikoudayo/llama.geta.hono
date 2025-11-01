import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { config } from '../config.js';
import { handleChatCompletion } from '../handlers/chat.js';

const chatCompletionSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(['system', 'user', 'assistant', 'tool']),
    content: z.string().nullable().optional(),
    tool_calls: z.array(z.any()).optional(),
    tool_call_id: z.string().optional(),
    name: z.string().optional(),
  })),
  model: z.string(),
  max_tokens: z.number().optional().default(config.defaultMaxTokens),
  temperature: z.number().optional().default(config.defaultTemperature),
  stream: z.boolean().optional(),
  stream_options: z.object({ include_usage: z.boolean().optional() }).optional(),
});

type ChatCompletionRequest = z.infer<typeof chatCompletionSchema>;

export const chat = new Hono<{ Variables: { validated: ChatCompletionRequest } }>();

chat.post(
  '/v1/chat/completions',
  zValidator('json', chatCompletionSchema, (result, c) => {
    if (!result.success) {
      return c.json({
        error: {
          message: 'Invalid request',
          type: 'invalid_request_error',
          code: 'invalid_request',
        },
      }, 400);
    }
  }),
  handleChatCompletion
);
