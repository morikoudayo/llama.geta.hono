/**
 * SSEストリーミングの共通ユーティリティ
 */

/**
 * SSEラインパーサー
 * バッファリングされたストリームからSSEラインを抽出
 */
export class SseLineParser {
  private buffer = '';

  /**
   * チャンクを追加してSSEラインを抽出
   */
  parseLinesFromChunk(chunk: string): string[] {
    this.buffer += chunk;
    const lines = this.buffer.split('\n');
    this.buffer = lines.pop() || '';
    return lines;
  }

  /**
   * 残っているバッファを取得
   */
  getRemainingBuffer(): string {
    return this.buffer;
  }
}

/**
 * SSEデータラインからJSONをパース
 */
export function parseSseDataLine(line: string): any | null {
  if (!line.startsWith('data: ')) return null;
  const jsonStr = line.slice(6);
  if (jsonStr === '[DONE]') return null;

  try {
    return JSON.parse(jsonStr);
  } catch (e) {
    console.error('Failed to parse SSE:', e);
    return null;
  }
}

/**
 * ReadableStreamからSSEデータを読み取り、コールバックで処理
 */
export async function processStreamWithSse(
  stream: ReadableStream,
  onData: (data: any) => Promise<void> | void
): Promise<void> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  const parser = new SseLineParser();

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const lines = parser.parseLinesFromChunk(chunk);

      for (const line of lines) {
        const data = parseSseDataLine(line);
        if (data) {
          await onData(data);
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}
