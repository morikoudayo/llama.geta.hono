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
 * llama.cppに非ストリーミングリクエスト（Grammar制約付き）
 * ツール呼び出し判定フェーズで使用。XML形式の構造化出力を強制
 */
export async function completionWithGrammar(request: LlamaRequest): Promise<LlamaResponse> {
  const requestBody: any = {
    prompt: request.prompt,
    temperature: request.temperature ?? config.defaultTemperature,
    n_predict: request.max_tokens ?? config.defaultMaxTokens,
  };

  const hasGrammar = !!request.grammar;
  if (request.grammar) {
    requestBody.grammar = request.grammar;
    requestBody.stop = ['</tool_calls>'];
  }

  const response = await fetch(`${config.llamaServerUrl}/completion`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    throw new Error(`llama.cpp error: ${response.statusText}`);
  }

  const data = await response.json();
  let content = data.content;

  if (hasGrammar && !content.includes('</tool_calls>')) {
    content += '</tool_calls>';
  }

  return {
    content,
    tokens_evaluated: data.tokens_evaluated || 0,
    tokens_predicted: data.tokens_predicted || 0,
  };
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
    // stopトークンは設定しない - grammarが</response>で終了することを保証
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
