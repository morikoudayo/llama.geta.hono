import { XMLParser } from 'fast-xml-parser';
import type { ToolDefinition, ContinueToolCall, ParsedResponse } from '../types.js';

/**
 * XML パースされた値をパラメータの型に応じて型変換
 */
function parseValue(value: any, paramType?: string): any {
  // XML タグの内容を抽出（<param>#text</param> の形式に対応）
  if (typeof value === 'object' && value['#text']) {
    value = value['#text'];
  }

  if (paramType === 'number') return Number(value);
  if (paramType === 'boolean') return value === 'true' || value === true;
  return String(value);
}

/**
 * llama.cppからのXML出力をパースしてContinue IDE形式のツール呼び出しに変換
 */
export function parseXmlResponse(xmlOutput: string, tools: ToolDefinition[]): ParsedResponse {
  const parser = new XMLParser({
    ignoreAttributes: false,
    parseTagValue: true,
    trimValues: true,
    textNodeName: '#text',
  });

  const parsed = parser.parse(xmlOutput);

  // Grammarの構造: response-content ::= no-tool | tool-content
  // つまり <no_tool_needed> または <tool_calls> のどちらか必ず存在
  if (parsed.response.no_tool_needed !== undefined) {
    return { type: 'no_tool_needed' };
  }

  const toolCallsNode = parsed.response.tool_calls;

  const calls: ContinueToolCall[] = [];

  for (const tool of tools) {
    const nodes = toolCallsNode[tool.name];
    if (!nodes) continue;

    // XML パーサーが単一要素の場合はオブジェクト、複数要素の場合は配列を返すため正規化
    const nodeArray = Array.isArray(nodes) ? nodes : [nodes];
    for (const node of nodeArray) {
      if (!node || typeof node !== 'object') continue;

      const args: Record<string, any> = {};
      let toolReasoning: string | undefined;

      // ツールパラメータを抽出
      for (const [paramName, paramSchema] of Object.entries(tool.parameters.properties)) {
        const value = node[paramName];
        if (value === undefined) continue;

        // tool_reasoningは別フィールドとして扱い、argumentsには含めない
        if (paramName === 'tool_reasoning') {
          toolReasoning = parseValue(value, paramSchema.type);
        } else {
          args[paramName] = parseValue(value, paramSchema.type);
        }
      }

      // 必須パラメータのバリデーション
      const required = tool.parameters.required || [];
      for (const param of required) {
        if (!(param in args)) {
          throw new Error(`Missing required param '${param}' for tool '${tool.name}'`);
        }
      }

      calls.push({
        id: `call_${Math.random().toString(36).substring(2, 15)}`,
        type: 'function',
        function: {
          name: tool.name,
          arguments: JSON.stringify(args),
        },
        toolReasoning,
      });
    }
  }

  if (calls.length === 0) {
    throw new Error('No valid tool calls found in XML');
  }

  return { type: 'tool_calls', calls };
}
