export interface ToolDefinition {
  name: string;
  description?: string;
  parameters: {
    type: 'object';
    properties: Record<string, ParameterSchema>;
    required?: string[];
  };
}

export interface ParameterSchema {
  type: 'string' | 'number' | 'boolean';
  description?: string;
  enum?: (string | number | boolean)[];
}

export interface ContinueToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
  toolReasoning?: string;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content?: string | null;
  tool_calls?: any[];
  tool_call_id?: string;
  name?: string;
}

export type ParsedResponse =
  | { type: 'tool_calls'; calls: ContinueToolCall[] }
  | { type: 'no_tool_needed' };
