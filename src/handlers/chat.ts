import type { ChatMessage } from '../types.js';
import { config } from '../config.js';
import { buildPrompt, updateToolInstructionsInMessages, appendPromptContext } from '../lib/prompt.js';
import { completionStream } from '../lib/llama-client.js';
import { streamResponse, streamToolDecisionAndResponse } from '../lib/streaming.js';
import { hasReachedToolLimit } from '../lib/tool-use-decision.js';

/**
 * メインのチャット補完ハンドラー
 */
export async function handleChatCompletion(c: any) {
  const { messages, temperature, max_tokens } = c.req.valid('json');

  console.info(`[ChatHandler] Received ${messages.length} messages`);

  const systemMsg = messages.find((m: ChatMessage) => m.role === 'system')?.content;

  // systemメッセージがない場合は直接応答
  if (!systemMsg) {
    console.info('[ChatHandler] No system message, direct response');
    const prompt = buildPrompt(messages);
    const stream = await completionStream(prompt, temperature, max_tokens);
    return streamResponse(c, stream);
  }

  // ツール呼び出し制限チェック
  if (hasReachedToolLimit(messages)) {
    console.warn('[ChatHandler] Tool call limit reached, responding without tools');
    const modifiedMessages = updateToolInstructionsInMessages(messages);
    const prompt = buildPrompt(modifiedMessages);
    const context = `You have reached the maximum number of consecutive tool calls (${config.maxToolCalls}). You must now provide a direct answer without using any more tools.`;
    const finalPrompt = appendPromptContext(prompt, context);
    const stream = await completionStream(finalPrompt, temperature, max_tokens);
    return streamResponse(c, stream);
  }

  // ツール呼び出し判定フェーズ（ストリーミング）
  const modifiedMessages = updateToolInstructionsInMessages(messages);
  const prompt = buildPrompt(modifiedMessages);

  console.info('[ChatHandler] Streaming tool decision with real-time tool_reasoning');
  return streamToolDecisionAndResponse(c, prompt, modifiedMessages, temperature, max_tokens);
}
