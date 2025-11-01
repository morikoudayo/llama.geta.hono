import type { ToolDefinition } from '../types.js';
import { createChunk, createToolNameChunk } from './chunk-builders.js';

/**
 * ストリーミングXMLパーサー
 * XMLタグをリアルタイムで解析し、tool_reasoningを即座に送信
 */
export class StreamingXmlParser {
  private buffer = '';
  private inToolCalls = false;
  private isNoToolNeeded = false;
  private currentToolName = '';
  private inToolReasoning = false;
  private toolCallId = '';
  private toolReasoningBuffer = '';

  constructor(private tools: ToolDefinition[]) {}

  /**
   * チャンクを処理してストリーミング出力を生成
   * @returns 送信すべきチャンク配列
   */
  async processChunk(chunk: string): Promise<string[]> {
    this.buffer += chunk;
    const output: string[] = [];

    // tool_reasoning中は、タグ検出前のテキストを即座にストリーミング
    if (this.inToolReasoning) {
      const closingTag = '</tool_reasoning>';
      const closingTagIndex = this.buffer.indexOf(closingTag);
      if (closingTagIndex !== -1) {
        // 終了タグが見つかった - タグ前のコンテンツを送信
        const content = this.buffer.slice(0, closingTagIndex);
        if (content) {
          this.toolReasoningBuffer += content;
          output.push(createChunk(content));
        }
        console.info(`[XMLParser] Streamed tool_reasoning (${this.toolReasoningBuffer.length} chars)`);
        output.push(createChunk('\n\n'));

        this.inToolReasoning = false;
        this.buffer = this.buffer.slice(closingTagIndex + closingTag.length);
      } else {
        // 終了タグがまだない - バッファの内容を全てストリーミング（最後の数文字は次回のために残す）
        const safeLength = Math.max(0, this.buffer.length - closingTag.length);
        if (safeLength > 0) {
          const contentToStream = this.buffer.slice(0, safeLength);
          this.toolReasoningBuffer += contentToStream;
          output.push(createChunk(contentToStream));
          this.buffer = this.buffer.slice(safeLength);
        }
        return output;
      }
    }

    // 複数のタグを処理できるようにループ
    while (true) {
      const tagMatch = this.buffer.match(/<\/?([a-z_]+)>/);
      if (!tagMatch) break;

      const fullTag = tagMatch[0];
      const tagName = tagMatch[1];
      const isClosing = fullTag.startsWith('</');

      if (!isClosing) {
        // 開始タグ
        if (tagName === 'response') {
          console.info('[XMLParser] Detected <response>');
          this.buffer = this.buffer.slice(this.buffer.indexOf(fullTag) + fullTag.length);
        } else if (tagName === 'no_tool_needed') {
          console.info('[XMLParser] Detected <no_tool_needed>');
          this.isNoToolNeeded = true;
          this.buffer = this.buffer.slice(this.buffer.indexOf(fullTag) + fullTag.length);
        } else if (tagName === 'tool_calls') {
          console.info('[XMLParser] Detected <tool_calls>');
          this.inToolCalls = true;
          this.buffer = this.buffer.slice(this.buffer.indexOf(fullTag) + fullTag.length);
        } else if (this.inToolCalls && this.isToolName(tagName)) {
          console.info(`[XMLParser] Detected tool: ${tagName}`);
          this.currentToolName = tagName;
          this.toolCallId = 'call_' + Date.now() + '_' + Math.random().toString(36).slice(2, 11);
          this.buffer = this.buffer.slice(this.buffer.indexOf(fullTag) + fullTag.length);

          // ツールタグを検出した時点でツール名を送信
          output.push(createToolNameChunk(this.toolCallId, this.currentToolName));
        } else if (tagName === 'tool_reasoning' && this.currentToolName) {
          console.info('[XMLParser] Streaming tool_reasoning...');
          this.inToolReasoning = true;
          this.toolReasoningBuffer = '';
          this.buffer = this.buffer.slice(this.buffer.indexOf(fullTag) + fullTag.length);
        } else if (this.currentToolName) {
          // ツールのパラメータタグ
          console.info(`[XMLParser] Receiving parameter: <${tagName}>`);
          this.buffer = this.buffer.slice(this.buffer.indexOf(fullTag) + fullTag.length);
        } else {
          // 未知のタグはスキップ
          this.buffer = this.buffer.slice(this.buffer.indexOf(fullTag) + fullTag.length);
        }
      } else {
        // 終了タグ
        if (tagName === this.currentToolName) {
          // ツール終了
          console.info(`[XMLParser] Tool call <${this.currentToolName}> complete`);
          this.currentToolName = '';
          this.buffer = this.buffer.slice(this.buffer.indexOf(fullTag) + fullTag.length);
        } else if (tagName === 'response') {
          // 全体終了
          console.info('[XMLParser] XML parsing complete');
          this.buffer = '';
          break;
        } else {
          // 未知の終了タグはスキップ
          this.buffer = this.buffer.slice(this.buffer.indexOf(fullTag) + fullTag.length);
        }
      }
    }

    return output;
  }

  /**
   * 現在のツールコールIDを取得
   */
  getToolCallId(): string {
    return this.toolCallId;
  }

  /**
   * タグ名がツール名かチェック
   */
  private isToolName(name: string): boolean {
    return this.tools.some(t => t.name === name);
  }

  /**
   * no_tool_neededかどうか
   */
  isNoTool(): boolean {
    return this.isNoToolNeeded;
  }

  /**
   * 現在のツール名を取得
   */
  getCurrentToolName(): string {
    return this.currentToolName;
  }
}
