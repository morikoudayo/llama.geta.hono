import type { ToolDefinition } from '../types.js';
import { createChunk, createToolNameChunk, generateToolCallId } from './chunk-builders.js';

/**
 * ストリーミングXMLパーサー（軽量版）
 * - tool_nameの検出と即座の送信
 * - tool_reasoningのリアルタイムストリーミング
 * - 完全なXMLは蓄積して最後にxml-parser.tsに渡す
 */
export class StreamingXmlParser {
  private fullXml = '';  // 完全なXMLを蓄積
  private isNoToolNeeded = false;
  private toolNameSent = false;
  private toolReasoningSent = false;
  private toolCallId = '';
  private lastToolReasoningLength = 0;  // tool_reasoningの既送信文字数
  private toolPattern: RegExp;

  constructor(private tools: ToolDefinition[]) {
    // 正規表現を事前生成（パフォーマンス最適化）
    this.toolPattern = new RegExp(`<(${tools.map(t => t.name).join('|')})>`);
  }

  /**
   * チャンクを処理してストリーミング出力を生成
   * @returns 送信すべきチャンク配列
   */
  async processChunk(chunk: string): Promise<string[]> {
    this.fullXml += chunk;
    const output: string[] = [];

    // no_tool_neededの検出
    if (!this.isNoToolNeeded && this.fullXml.includes('<no_tool_needed>')) {
      console.info('[XMLParser] Detected <no_tool_needed>');
      this.isNoToolNeeded = true;
    }

    // ツール名の検出と送信（一度だけ）
    if (!this.toolNameSent) {
      const match = this.fullXml.match(this.toolPattern);

      if (match) {
        const toolName = match[1];
        console.info(`[XMLParser] Detected tool: ${toolName}`);
        this.toolCallId = generateToolCallId();
        this.toolNameSent = true;
        output.push(createToolNameChunk(this.toolCallId, toolName));
      }
    }

    // tool_reasoningのストリーミング
    if (this.toolNameSent && !this.toolReasoningSent) {
      const startTag = '<tool_reasoning>';
      const endTag = '</tool_reasoning>';
      const startIndex = this.fullXml.indexOf(startTag);

      if (startIndex !== -1) {
        const contentStart = startIndex + startTag.length;
        const endIndex = this.fullXml.indexOf(endTag, contentStart);

        if (endIndex !== -1) {
          // 終了タグが見つかった - 全体を送信して完了
          const content = this.fullXml.slice(contentStart, endIndex);
          const newContent = content.slice(this.lastToolReasoningLength);
          if (newContent) {
            output.push(createChunk(newContent));
          }
          console.info(`[XMLParser] Streamed tool_reasoning (${content.length} chars)`);
          output.push(createChunk('\n\n'));
          this.toolReasoningSent = true;
        } else {
          // 終了タグがまだない - 安全な部分だけストリーミング
          const currentContent = this.fullXml.slice(contentStart);
          const safeLength = Math.max(0, currentContent.length - endTag.length);
          if (safeLength > this.lastToolReasoningLength) {
            const newContent = currentContent.slice(this.lastToolReasoningLength, safeLength);
            output.push(createChunk(newContent));
            this.lastToolReasoningLength = safeLength;
          }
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
   * no_tool_neededかどうか
   */
  isNoTool(): boolean {
    return this.isNoToolNeeded;
  }

  /**
   * 蓄積した完全なXMLを取得
   */
  getFullXml(): string {
    return this.fullXml;
  }
}
