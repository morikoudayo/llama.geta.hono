import { config } from '../config.js';

export interface LlamaRequest {
  prompt: string;
  grammar?: string;
  temperature?: number;
  max_tokens?: number;
}

export interface LlamaResponse {
  content: string;
  tokens_evaluated: number;
  tokens_predicted: number;
}

/**
 * llama.cppからストリーミングレスポンス（Grammar制約なし）
 * 自然言語応答を生成。no_tool_needed時やツール制限到達時に使用
 */
export async function completionStream(prompt: string, temperature?: number, maxTokens?: number): Promise<ReadableStream> {
  const response = await fetch(`${config.llamaServerUrl}/completion`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      temperature: temperature ?? config.defaultTemperature,
      n_predict: maxTokens ?? config.defaultMaxTokens,
      stream: true,
    }),
  });

  if (!response.ok) {
    throw new Error(`llama.cpp error: ${response.statusText}`);
  }

  if (!response.body) {
    throw new Error('Response body is null');
  }

  return response.body;
}

/**
 * llama.cppからストリーミングレスポンス（Grammar制約付き）
 * ツール呼び出し判定フェーズで使用。tool_reasoningをリアルタイムで送信可能
 */
export async function completionStreamWithGrammar(request: LlamaRequest): Promise<ReadableStream> {
  const requestBody: any = {
    prompt: request.prompt,
    temperature: request.temperature ?? config.defaultTemperature,
    n_predict: request.max_tokens ?? config.defaultMaxTokens,
    stream: true,
  };

  if (request.grammar) {
    requestBody.grammar = request.grammar;
    requestBody.stop = ['</response>'];
  }

  const response = await fetch(`${config.llamaServerUrl}/completion`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    throw new Error(`llama.cpp error: ${response.statusText}`);
  }

  if (!response.body) {
    throw new Error('Response body is null');
  }

  return response.body;
}
