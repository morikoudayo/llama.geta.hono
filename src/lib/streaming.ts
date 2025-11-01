import { stream } from 'hono/streaming';
import { StreamingXmlParser } from './streaming-xml-parser.js';
import { parseXmlResponse } from './xml-parser.js';
import { createChunk, createToolArgumentsChunk } from './chunk-builders.js';
import { processStreamWithSse } from './streaming-utils.js';
import { streamNaturalResponse } from './natural-response-stream.js';

/**
 * llama.cppのストリーミングレスポンスをOpenAI形式に変換してクライアントに送信
 */
export async function streamResponse(c: any, llamaStream: ReadableStream) {
  return stream(c, async (writer) => {
    await processStreamWithSse(llamaStream, async (data) => {
      if (data.content) {
        await writer.write(createChunk(data.content));
      }
      if (data.stop) {
        await writer.write(createChunk('', 'stop'));
      }
    });

    await writer.write('data: [DONE]\n\n');
  });
}

/**
 * ツール判定フェーズをストリーミングで処理
 * tool_reasoningをリアルタイムで送信し、no_tool_neededの場合は自然言語応答に切り替え
 */
export async function streamToolDecisionAndResponse(
  c: any,
  prompt: string,
  modifiedMessages: any[],
  temperature?: number,
  maxTokens?: number
) {
  const { completionStream, completionStreamWithGrammar } = await import('./llama-client.js');
  const { buildPrompt, appendPromptContext } = await import('./prompt.js');
  const { generateXmlGrammar } = await import('./grammar.js');
  const { CONTINUE_TOOLS } = await import('./tools.js');

  // Grammar付きストリーミングを開始
  const grammar = generateXmlGrammar(CONTINUE_TOOLS);
  console.info('[ToolDecision] Querying LLM with grammar (streaming)');
  const llamaStream = await completionStreamWithGrammar({ prompt, grammar, temperature, max_tokens: maxTokens });

  return stream(c, async (writer) => {
    const parser = new StreamingXmlParser(CONTINUE_TOOLS);
    let fullXml = '';

    // XMLストリーミングを処理
    await processStreamWithSse(llamaStream, async (data) => {
      if (data.content) {
        fullXml += data.content;
        const chunks = await parser.processChunk(data.content);
        for (const chunk of chunks) {
          await writer.write(chunk);
        }
      }
    });

    // no_tool_neededの場合は自然言語応答に切り替え
    if (parser.isNoTool()) {
      console.info('[StreamToolDecision] No tool needed, streaming natural response');
      const prompt = buildPrompt(modifiedMessages);
      const context = '<tool_calls>\n  <no_tool_needed></no_tool_needed>\n</tool_calls>\n\nYou have determined that no tools are needed to answer this request. You should now provide a direct, natural language response based on the information already available in the conversation. Do NOT call any tools - just answer the user\'s question directly.';
      const finalPrompt = appendPromptContext(prompt, context);

      const naturalStream = await completionStream(finalPrompt, temperature, maxTokens);
      await streamNaturalResponse(writer, naturalStream);
      return;
    }

    // XMLが不完全な場合は終了タグを補完
    let completeXml = fullXml;
    if (!completeXml.includes('</response>')) {
      console.warn('[StreamToolDecision] Incomplete XML, adding closing tags');
      const openToolTag = parser.getCurrentToolName();
      if (openToolTag && !completeXml.includes(`</${openToolTag}>`)) {
        completeXml += `</${openToolTag}>`;
      }
      if (!completeXml.includes('</tool_calls>')) {
        completeXml += '\n</tool_calls>';
      }
      completeXml += '\n</response>';
    }

    // ツール呼び出しの引数を送信
    const parsed = parseXmlResponse(completeXml, CONTINUE_TOOLS);
    if (parsed.type === 'tool_calls') {
      console.info(`[StreamToolDecision] Sending ${parsed.calls.length} tool call(s)`);
      for (const call of parsed.calls) {
        await writer.write(createToolArgumentsChunk(parser.getToolCallId(), call.function.arguments));
      }
    }

    await writer.write(createChunk('', 'tool_calls'));
    await writer.write('data: [DONE]\n\n');
  });
}
