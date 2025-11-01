export const config = {
  llamaServerUrl: process.env.LLAMA_SERVER_URL || 'http://localhost:8080',
  port: parseInt(process.env.PORT || '3000'),
  maxToolCalls: parseInt(process.env.MAX_TOOL_CALLS || '3'),
  logMaxLength: parseInt(process.env.LOG_MAX_LENGTH || '1000'),
  defaultTemperature: 0.3,
  defaultMaxTokens: 4096,
  enableToolReasoning: process.env.ENABLE_TOOL_REASONING !== 'false',
} as const;
