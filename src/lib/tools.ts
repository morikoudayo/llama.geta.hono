import type { ToolDefinition } from '../types.js';
import { config } from '../config.js';

/**
 * Continue IDEで使用可能なツール定義
 * llama.cppのXML Grammar生成とプロンプト生成に使用
 */
const BASE_TOOLS: ToolDefinition[] = [
  {
    name: 'read_file',
    description: "To read a file with a known filepath, use the read_file tool. For example, to read a file located at 'path/to/file.txt', you would respond with this:",
    parameters: {
      type: 'object',
      properties: {
        filepath: { type: 'string', enum: ['path/to/the_file.txt'] },
      },
      required: ['filepath'],
    },
  },
  {
    name: 'create_new_file',
    description: "To create a NEW file, use the create_new_file tool with the relative filepath and new contents. For example, to create a file located at 'path/to/file.txt', you would respond with:",
    parameters: {
      type: 'object',
      properties: {
        filepath: { type: 'string', enum: ['path/to/the_file.txt'] },
        contents: { type: 'string', enum: ['Contents of the file'] },
      },
      required: ['filepath', 'contents'],
    },
  },
  {
    name: 'run_terminal_command',
    description: 'To run a terminal command, use the run_terminal_command tool\nThe shell is not stateful and will not remember any previous commands.      When a command is run in the background ALWAYS suggest using shell commands to stop it; NEVER suggest using Ctrl+C.      When suggesting subsequent shell commands ALWAYS format them in shell command blocks.      Do NOT perform actions requiring special/admin privileges.      Choose terminal commands and scripts optimized for darwin and arm64 and shell /bin/zsh.\nYou can also optionally include the waitForCompletion argument set to false to run the command in the background.\nFor example, to see the git log, you could respond with:',
    parameters: {
      type: 'object',
      properties: {
        command: { type: 'string', enum: ['git log'] },
        waitForCompletion: { type: 'boolean' },
      },
      required: ['command'],
    },
  },
  {
    name: 'file_glob_search',
    description: 'To return a list of files based on a glob search pattern, use the file_glob_search tool',
    parameters: {
      type: 'object',
      properties: {
        pattern: { type: 'string', enum: ['*.py'] },
      },
      required: ['pattern'],
    },
  },
  {
    name: 'view_diff',
    description: 'To view the current git diff, use the view_diff tool. This will show you the changes made in the working directory compared to the last commit.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'read_currently_open_file',
    description: "To view the user's currently open file, use the read_currently_open_file tool.\nIf the user is asking about a file and you don't see any code, use this to check the current file",
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'ls',
    description: 'To list files and folders in a given directory, call the ls tool with "dirPath" and "recursive". For example:',
    parameters: {
      type: 'object',
      properties: {
        dirPath: { type: 'string', enum: ['path/to/dir'] },
        recursive: { type: 'boolean', enum: [false] },
      },
      required: ['dirPath'],
    },
  },
  {
    name: 'create_rule_block',
    description: 'Sometimes the user will provide feedback or guidance on your output. If you were not aware of these "rules", consider using the create_rule_block tool to persist the rule for future interactions.\nThis tool cannot be used to edit existing rules, but you can search in the ".continue/rules" folder and use the edit tool to manage rules.\nTo create a rule, respond with a create_rule_block tool call and the following arguments:\n- name: Short, descriptive name summarizing the rule\'s purpose (e.g. \'React Standards\', \'Type Hints\')\n- rule: Clear, imperative instruction for future code generation (e.g. \'Use named exports\', \'Add Python type hints\'). Each rule should focus on one specific standard.\n- description: Description of when this rule should be applied. Required for Agent Requested rules (AI decides when to apply). Optional for other types.\n- globs: Optional file patterns to which this rule applies (e.g. [\'**/*.{ts,tsx}\'] or [\'src/**/*.ts\', \'tests/**/*.ts\'])\n- alwaysApply: Whether this rule should always be applied. Set to false for Agent Requested and Manual rules. Omit or set to true for Always and Auto Attached rules.\nFor example:',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', enum: ['Use PropTypes'] },
        rule: { type: 'string', enum: ['Always use PropTypes when declaring React component properties'] },
        description: { type: 'string', enum: ['Ensure that all prop types are explicitly declared for better type safety and code maintainability in React components.'] },
        globs: { type: 'string', enum: ['**/*.js'] },
        alwaysApply: { type: 'boolean', enum: [false] },
      },
      required: ['name', 'rule'],
    },
  },
  {
    name: 'fetch_url_content',
    description: 'To fetch the content of a URL, use the fetch_url_content tool. For example, to read the contents of a webpage, you might respond with:',
    parameters: {
      type: 'object',
      properties: {
        url: { type: 'string', enum: ['https://example.com'] },
      },
      required: ['url'],
    },
  },
  {
    name: 'edit_existing_file',
    description: 'To edit an EXISTING file, use the edit_existing_file tool with\n- filepath: the relative filepath to the file.\n- changes: Any modifications to the file, showing only needed changes. Do NOT wrap this in a codeblock or write anything besides the code changes. In larger files, use brief language-appropriate placeholders for large unmodified sections, e.g. \'// ... existing code ...\'\nOnly use this tool if you already know the contents of the file. Otherwise, use the read_file or read_currently_open_file tool to read it first.\nFor example:',
    parameters: {
      type: 'object',
      properties: {
        filepath: { type: 'string', enum: ['path/to/the_file.ts'] },
        changes: { type: 'string', enum: ['// ... existing code ...\nfunction subtract(a: number, b: number): number {\n  return a - b;\n}\n// ... rest of code ...'] },
      },
      required: ['filepath', 'changes'],
    },
  },
  {
    name: 'single_find_and_replace',
    description: 'To perform exact string replacements in files, use the single_find_and_replace tool with a filepath (relative to the root of the workspace) and the strings to find and replace.\n\n  For example, you could respond with:',
    parameters: {
      type: 'object',
      properties: {
        filepath: { type: 'string', enum: ['path/to/file.ts'] },
        old_string: { type: 'string', enum: ["const oldVariable = 'value'"] },
        new_string: { type: 'string', enum: ["const newVariable = 'updated'"] },
        replace_all: { type: 'boolean', enum: [false] },
      },
      required: ['filepath', 'old_string', 'new_string'],
    },
  },
  {
    name: 'grep_search',
    description: 'To perform a grep search within the project, call the grep_search tool with the query pattern to match. For example:',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', enum: ['.*main_services.*'] },
      },
      required: ['query'],
    },
  },
];

/**
 * ツール定義にtoolReasoningパラメータを動的に追加
 * 設定が有効な場合のみ、すべてのツールにオプショナルパラメータとして追加
 */
export const CONTINUE_TOOLS: ToolDefinition[] = BASE_TOOLS.map(tool => {
  if (!config.enableToolReasoning) return tool;

  return {
    ...tool,
    parameters: {
      ...tool.parameters,
      properties: {
        tool_reasoning: {
          type: 'string',
          enum: ['Explain why you need to use this tool'],
        },
        ...tool.parameters.properties,
      },
    },
  };
});
