import { Hono } from 'hono';
import { config } from '../config.js';

export const debug = new Hono();

/**
 * デバッグ用エンドポイント: Continue IDEからのリクエストをログ出力
 * 環境変数LOG_MAX_LENGTHで文字数制限を設定可能（デフォルト1000文字）
 */
debug.post('/test/v1/chat/completions', async (c) => {
  try {
    const body = await c.req.json();

    console.log('=== Continue IDE Debug Request ===');
    console.log('Body:', truncate(JSON.stringify(body, null, 2)));
    console.log('=== End of Request ===\n');

    return c.json({
      id: 'chatcmpl-test-' + Date.now(),
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model: body.model || 'local-model',
      choices: [{
        index: 0,
        message: {
          role: 'assistant',
          content: `Debug endpoint. Request logged to console (max ${config.logMaxLength} chars per field).`,
        },
        finish_reason: 'stop',
      }],
      usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
    });
  } catch (error) {
    console.error('Debug endpoint error:', error);
    return c.json({
      error: {
        message: error instanceof Error ? error.message : String(error),
        type: 'internal_error',
        code: 'internal_error',
      },
    }, 500);
  }
});

function truncate(str: string): string {
  return str.length > config.logMaxLength
    ? str.slice(0, config.logMaxLength) + `... (truncated, total ${str.length} chars)`
    : str;
}
