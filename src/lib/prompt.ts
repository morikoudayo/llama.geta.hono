import type { ChatMessage } from '../types.js';
import { CONTINUE_TOOLS } from './tools.js';

/**
 * ChatMessage配列をllama.cpp用の単一プロンプト文字列に変換
 */
export function buildPrompt(messages: ChatMessage[]): string {
  let prompt = '';

  for (const msg of messages) {
    const content = msg.content;
    if (!content) continue; // 空メッセージはスキップ

    if (msg.role === 'system') prompt += `System: ${content}\n\n`;
    else if (msg.role === 'user') prompt += `User: ${content}\n\n`;
    else if (msg.role === 'assistant') prompt += `Assistant: ${content}\n\n`;
    else if (msg.role === 'tool') prompt += `Tool Result: ${content}\n\n`;
  }

  prompt += 'Assistant:\n';
  return prompt;
}

/**
 * systemメッセージ内の<tool_use_instructions>をXML形式に置換
 */
export function replaceToolInstructions(systemContent: string): string {
  const xmlInstructions = generateToolInstructions();
  const regex = /<tool_use_instructions>[\s\S]*?<\/tool_use_instructions>/;
  return regex.test(systemContent)
    ? systemContent.replace(regex, xmlInstructions)
    : systemContent + '\n\n' + xmlInstructions;
}

/**
 * メッセージリスト内のsystemメッセージのツール指示を置換
 */
export function updateToolInstructionsInMessages(messages: ChatMessage[]): ChatMessage[] {
  return messages.map((m) => {
    if (m.role === 'system' && m.content) {
      return { ...m, content: replaceToolInstructions(m.content) };
    }
    return m;
  });
}

/**
 * プロンプトの最後（Assistant:\n）の直前に追加のコンテキストを挿入
 * 例: prefix="System:" → "System: {context}\n\nAssistant:\n"
 * 例: prefix="Assistant:" → "Assistant: {context}\n\nAssistant:\n"
 */
export function appendPromptContext(prompt: string, context: string, prefix: string = 'Assistant:'): string {
  return prompt.replace(/Assistant:\n$/, `${prefix} ${context}\n\nAssistant:\n`);
}

/**
 * ツール使用判断のためのコンテキストをプロンプトに追加
 */
export function appendToolDecisionContext(prompt: string): string {
  const context = `If you can answer the User's request without using any tools, respond with <no_tool_needed>.
If you must use a tool to answer the request, follow the <tool_use_instructions> to execute the appropriate tool.
There is a limit to consecutive tool calls. Avoid calling the same tool with the same arguments unless absolutely necessary.`;
  return appendPromptContext(prompt, context, 'System:');
}

function generateToolInstructions(): string {
  const toolSections = CONTINUE_TOOLS.map(tool => {
    const properties = tool.parameters.properties;
    const propertiesWithEnum = Object.entries(properties).filter(([, schema]) =>
      schema.enum && schema.enum.length > 0
    );

    let xmlSample = '';
    if (propertiesWithEnum.length === 0) {
      xmlSample = `<response>\n  <tool_calls>\n    <${tool.name}></${tool.name}>\n  </tool_calls>\n</response>`;
    } else {
      const xmlElements = propertiesWithEnum
        .map(([key, schema]) => `      <${key}>${schema.enum![0]}</${key}>`)
        .join('\n');
      xmlSample = `<response>\n  <tool_calls>\n    <${tool.name}>\n${xmlElements}\n    </${tool.name}>\n  </tool_calls>\n</response>`;
    }

    return `${tool.description || ''}\n${xmlSample}`;
  }).join('\n\n');

  return `<tool_use_instructions>
You have access to several \"tools\" that you can use at any time to retrieve information and/or perform tasks for the User.
To use a tool, respond with an XML response using the syntax shown in the examples below:

The following tools are available to you:

When NO tool is needed, respond with:
<response>
  <no_tool_needed></no_tool_needed>
</response>

${toolSections}

IMPORTANT: Tool Usage Rules

When executing tools such as read_file, edit_existing_file, or single_find_and_replace — which require an exact filepath — based on a user's request,
if the request includes an obviously unclear or misspelled filename or filepath, or
if the tool was executed but the target file does not exist, use file_glob_search, grep_search, or ls first.

Before using edit_existing_file or single_find_and_replace, use the read_file to read it first.
Only use these tools if you already know the contents of the file.

If it seems like the User's request could be solved with one of the tools, choose the BEST one for the job based on the user's request and the tool descriptions.
Then send the XML response (YOU call the tool, not the user).
Do not perform actions with/for hypothetical files. Ask the user or use tools to deduce which files are relevant.
You can only call ONE tool at a time. The XML response should be the last thing you say; stop your response after the tool call.
</tool_use_instructions>`;
}
