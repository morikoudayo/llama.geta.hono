import type { ChatMessage } from '../types.js';
import { config } from '../config.js';

/**
 * ツール呼び出し制限に達したかチェック
 * 直近N個の非assistantメッセージがすべてtoolメッセージの場合、制限に達したと判定
 */
export function hasReachedToolLimit(messages: ChatMessage[]): boolean {
  const nonAssistant = messages
    .filter(m => m.role !== 'assistant')
    .slice(-config.maxToolCalls);

  return nonAssistant.length >= config.maxToolCalls &&
    nonAssistant.every(m => m.role === 'tool');
}
