/**
 * OpenAI互換のストリーミングチャンクを構築
 */

/**
 * ツールコールIDを生成
 */
export function generateToolCallId(): string {
  return 'call_' + Date.now() + '_' + Math.random().toString(36).slice(2, 11);
}

/**
 * 基本的なコンテンツチャンクを生成
 */
export function createChunk(content: string, finishReason: string | null = null): string {
  return `data: ${JSON.stringify({
    id: 'chatcmpl-' + Date.now(),
    object: 'chat.completion.chunk',
    created: Math.floor(Date.now() / 1000),
    model: 'local-model',
    choices: [{
      index: 0,
      delta: finishReason ? {} : { content },
      finish_reason: finishReason,
    }],
  })}\n\n`;
}

/**
 * ツール名のチャンクを生成
 */
export function createToolNameChunk(toolCallId: string, toolName: string): string {
  return `data: ${JSON.stringify({
    id: 'chatcmpl-' + Date.now(),
    object: 'chat.completion.chunk',
    created: Math.floor(Date.now() / 1000),
    model: 'local-model',
    choices: [{
      index: 0,
      delta: {
        tool_calls: [{
          index: 0,
          id: toolCallId,
          type: 'function',
          function: {
            name: toolName,
          },
        }],
      },
      finish_reason: null,
    }],
  })}\n\n`;
}

/**
 * ツール引数のチャンクを生成
 */
export function createToolArgumentsChunk(toolCallId: string, args: string): string {
  return `data: ${JSON.stringify({
    id: 'chatcmpl-' + Date.now(),
    object: 'chat.completion.chunk',
    created: Math.floor(Date.now() / 1000),
    model: 'local-model',
    choices: [{
      index: 0,
      delta: {
        tool_calls: [{
          index: 0,
          id: toolCallId,
          function: {
            arguments: args,
          },
        }],
      },
      finish_reason: null,
    }],
  })}\n\n`;
}
