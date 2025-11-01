import type { ToolDefinition } from '../types.js';

/**
 * llama.cpp用のXML Grammar (GBNF形式) を動的生成
 * ツール定義からBNFルールを自動生成して、LLMの出力を構造化
 */
export function generateXmlGrammar(tools: ToolDefinition[]): string {
  // ツール名を GBNF ルール名にマップ（単純な名前をハイフン付きに変換）
  // 例: 'ls' → 'ls-tool'（BNF文法内での曖昧性回避）
  const toolNameMap: Record<string, string> = { 'ls': 'ls-tool' };

  const toolRuleNames = tools.map(t =>
    toolNameMap[t.name] || t.name.replace(/_/g, '-')
  );

  const toolRules = tools.map(tool => {
    const ruleName = toolNameMap[tool.name] || tool.name.replace(/_/g, '-');
    const properties = tool.parameters.properties || {};
    const propertyNames = Object.keys(properties);

    if (propertyNames.length === 0) {
      return `${ruleName} ::= "<${tool.name}>" ws "</${tool.name}>"`;
    }

    const required = tool.parameters.required || [];
    const params = propertyNames.map(name => {
      const isRequired = required.includes(name);
      const type = properties[name].type === 'boolean' ? 'bool' : 'text';
      const rule = `"<${name}>" ws ${type} ws "</${name}>" ws`;
      return isRequired ? rule : `(${rule})?`;
    });

    return `${ruleName} ::= "<${tool.name}>" ws ${params.join(' ')} "</${tool.name}>"`;
  }).join('\n');

  return `root ::= "<response>" ws response-content ws "</response>"
response-content ::= no-tool | tool-content
tool-content ::= "<tool_calls>" ws tool-call ws "</tool_calls>"
no-tool ::= "<no_tool_needed>" ws "</no_tool_needed>"
tool-call ::= ${toolRuleNames.join(' | ')}
${toolRules}
text ::= [^<]+
bool ::= "true" | "false"
ws ::= [ \\t\\n\\r]*`;
}
