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

    if (msg.role === 'system') prompt += content + '\n\n';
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
 * 例: "Assistant:\n" → "Assistant: {context}\n\nAssistant:\n"
 */
export function appendPromptContext(prompt: string, context: string): string {
  return prompt.replace(/Assistant:\n$/, `Assistant: ${context}\n\nAssistant:\n`);
}

function generateToolInstructions(): string {
  const toolSections = CONTINUE_TOOLS.map(tool => {
    const properties = tool.parameters.properties;
    const propertiesWithEnum = Object.entries(properties).filter(([, schema]) =>
      schema.enum && schema.enum.length > 0
    );

    let xmlSample = '';
    if (propertiesWithEnum.length === 0) {
      xmlSample = `<tool_calls>\n  <${tool.name}></${tool.name}>\n</tool_calls>`;
    } else {
      const xmlElements = propertiesWithEnum
        .map(([key, schema]) => `    <${key}>${schema.enum![0]}</${key}>`)
        .join('\n');
      xmlSample = `<tool_calls>\n  <${tool.name}>\n${xmlElements}\n  </${tool.name}>\n</tool_calls>`;
    }

    return `${tool.description || ''}\n${xmlSample}`;
  }).join('\n\n');

  return `<tool_use_instructions>
MOST IMPORTANT: In 90% of cases, you should respond with <no_tool_needed> and answer directly based on the information already in the conversation. Only use tools in special cases when information is truly missing.

You have access to several "tools" that you can use ONLY when absolutely necessary.

DEFAULT BEHAVIOR: If you can provide ANY reasonable answer with existing information, you MUST respond with:
<tool_calls>
  <no_tool_needed></no_tool_needed>
</tool_calls>

The following tools are available ONLY for special cases:

When NO tool is needed (THIS IS THE DEFAULT - use it in most cases), respond with:
<tool_calls>
  <no_tool_needed></no_tool_needed>
</tool_calls>

Examples of when to use <no_tool_needed> (ALWAYS PREFER THIS):
- User asks "What is this project about?" and you have ANY file contents (like README.md) - answer with what you know
- User asks about code/files that are already shown in the conversation - use that information directly
- User asks for explanations, summaries, or descriptions about visible content
- User asks general questions that can be answered with available context
- You have partial information that can reasonably answer the question - provide it without seeking more files

Examples of when tools ARE needed:
- User explicitly asks to read a specific file that is NOT yet in the conversation
- User asks to execute a command or make changes to files
- User asks about content that is truly not available in any form

${toolSections}

TOOL REASONING:
- Include <tool_reasoning> only when it's necessary to explain why you're using a tool
- Keep the content of <tool_reasoning> short

DECISION PROCESS (FOLLOW THIS STRICTLY):
1. Can I provide ANY reasonable answer with the information I already have? → YES = use <no_tool_needed>
2. Does the user EXPLICITLY ask me to read/access specific files not yet shown? → YES = use appropriate tool
3. Is the information completely absent and cannot be reasonably answered? → YES = use appropriate tool
4. Default to <no_tool_needed>

IMPORTANT RULES:
- STRONGLY PREFER <no_tool_needed> - use it by default unless you have a strong reason not to
- If you have 70% of the information needed, answer with <no_tool_needed> using what you know
- Do NOT use tools to "gather more details" or "be thorough" - answer with what you have
- Do NOT use tools just to "verify" or "supplement" information you already know
- Do not perform actions with/for hypothetical files
- You can only call ONE tool at a time
- The tool XML block should be the last thing you output; stop your response after the </tool_calls> closing tag

If using a tool, send the <tool_calls> XML block. Always start the block on a new line.
</tool_use_instructions>`;
}
