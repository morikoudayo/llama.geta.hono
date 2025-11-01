# llama-continue-bridge

llama.cppで動作する14B程度のモデルに、プロンプトエンジニアリングによって適切なツールの使用を判断させ、Continue IDEのツール呼び出し形式に変換するシステムです。XMLとGrammar（BNF）を使用して、各ツールごとに異なるスキーマを厳密に制御します。

## 特徴

- **XML Grammar制御**: BNF文法を動的生成し、llama.cppのGrammar機能で正確なXML出力を保証
- **no_tool_needed対応**: ツールが不要な質問には自然言語で応答
- **Continue IDE互換**: function calling形式に変換して返却
- **型安全**: TypeScriptによる完全な型定義
- **テストカバレッジ**: ユニットテストと統合テスト

## アーキテクチャ

```
ユーザーのリクエスト
  ↓
中間サーバー（Hono）
  ↓ プロンプト生成 + 動的にXML Grammarを生成（no_tool_neededを含む）
llama.cpp server（14Bモデル）
  ↓ XML形式でツール呼び出しを生成（Grammarで強制）
  ↓
  ├─ ツール呼び出しの場合
  │   ↓ Continue互換のfunction calling形式に変換
  │   ↓ Continue IDE
  │
  └─ <no_tool_needed />の場合
      ↓ Grammar制限を解除して再度リクエスト
      ↓ 自然言語レスポンスを返却
      ↓ ユーザーに直接返答
```

## セットアップ

### 前提条件

- Node.js 20以上
- llama.cpp server（実行中）

### インストール

```bash
# 依存関係のインストール
npm install

# 環境変数の設定
cp .env.example .env
# .envファイルを編集して、llama.cppサーバーのURLなどを設定
```

### llama.cpp serverの起動

```bash
# llama.cppをビルド後、以下のようにサーバーを起動
./llama-server -m models/qwen2.5-14b-instruct-q4_k_m.gguf -c 4096
```

### サーバーの起動

```bash
# 開発モード
npm run dev

# ビルド
npm run build

# 本番モード
npm start
```

## 使用方法

### 基本的な使い方

サーバーが起動したら、`/generate_tool_calls`エンドポイントにPOSTリクエストを送信します。

#### 例1: ツールを使用する場合

```bash
curl -X POST http://localhost:3000/generate_tool_calls \
  -H "Content-Type: application/json" \
  -d @examples/example-request.json
```

レスポンス:
```json
{
  "type": "tool_calls",
  "calls": [
    {
      "id": "call_abc123",
      "type": "function",
      "function": {
        "name": "edit_file",
        "arguments": "{\"path\":\"main.py\",\"content\":\"def hello():\\n    print('Hello, World!')\"}"
      }
    }
  ]
}
```

#### 例2: ツールが不要な場合（質問への回答）

```bash
curl -X POST http://localhost:3000/generate_tool_calls \
  -H "Content-Type: application/json" \
  -d @examples/no-tool-needed-request.json
```

レスポンス:
```json
{
  "type": "no_tool_needed",
  "message": "Pythonの関数は、特定のタスクを実行するためのコードブロックです..."
}
```

### リクエストパラメータ

| パラメータ | 型 | 必須 | デフォルト | 説明 |
|-----------|-----|------|-----------|------|
| `userRequest` | string | Yes | - | ユーザーのリクエスト |
| `tools` | array | Yes | - | 利用可能なツールの定義 |
| `context` | object | No | - | コンテキスト情報（ファイルツリーなど） |
| `llamaServerUrl` | string | No | `http://localhost:8080` | llama.cppサーバーのURL |
| `temperature` | number | No | `0.3` | モデルの温度パラメータ |
| `maxTokens` | number | No | `2048` | 最大トークン数 |

### ツール定義

ツールは以下の形式で定義します：

```json
{
  "name": "edit_file",
  "description": "ファイルの内容を編集する",
  "parameters": {
    "type": "object",
    "properties": {
      "path": {
        "type": "string",
        "description": "編集するファイルの相対パス"
      },
      "content": {
        "type": "string",
        "description": "ファイルに書き込む内容"
      }
    },
    "required": ["path", "content"]
  }
}
```

サポートされるパラメータ型：
- `string`: 文字列
- `number`: 数値
- `boolean`: 真偽値

## プロジェクト構造

```
llama-continue-bridge/
├── src/
│   ├── index.ts                 # Honoサーバーのエントリーポイント
│   ├── grammar-generator.ts     # BNF Grammar生成ロジック
│   ├── prompt-builder.ts        # プロンプト生成ロジック
│   ├── xml-to-continue.ts       # XML→Continue変換ロジック
│   ├── llama-client.ts          # llama.cppクライアント
│   └── types.ts                 # 型定義
├── tests/
│   ├── grammar-generator.test.ts
│   ├── prompt-builder.test.ts
│   ├── xml-parser.test.ts
│   └── integration.test.ts
├── config/
│   └── continue-tools.json      # Continueツール定義
├── examples/
│   ├── example-request.json
│   └── example-response.json
└── README.md
```

## テスト

```bash
# すべてのテストを実行
npm test

# カバレッジレポート付き
npm run test:coverage
```

## 技術スタック

- **Runtime**: Node.js 20+
- **Framework**: Hono
- **Validation**: Zod
- **XML Parsing**: fast-xml-parser
- **Testing**: Vitest
- **TypeScript**: 5.0+

## トラブルシューティング

### llama.cppサーバーに接続できない

- llama.cppサーバーが起動しているか確認してください
- `.env`ファイルの`LLAMA_SERVER_URL`が正しいか確認してください
- ポート番号が正しいか確認してください

### Grammarエラー

- ツール定義のJSON schemaが正しいか確認してください
- 生成されたGrammarをログで確認してください（開発モードで実行）
- 必須パラメータが正しく指定されているか確認してください

### no_tool_neededが正しく動作しない

- プロンプトの説明が明確か確認してください
- モデルが十分に大きいか確認してください（14B以上推奨）
- Few-shot examplesを増やすことを検討してください
- temperatureパラメータを調整してください（0.1〜0.5の範囲で）

### XMLパースエラー

- llama.cppの出力を確認してください
- Grammarが正しく適用されているか確認してください
- stopトークン（`</tool_calls>`）が正しく設定されているか確認してください

## API エンドポイント

### `POST /generate_tool_calls`

ユーザーのリクエストからツール呼び出しまたは自然言語レスポンスを生成します。

**Request Body:**
```json
{
  "userRequest": "string",
  "tools": [...],
  "context": {...},
  "llamaServerUrl": "string",
  "temperature": 0.3,
  "maxTokens": 2048
}
```

**Response:**

ツール呼び出しの場合:
```json
{
  "type": "tool_calls",
  "calls": [...]
}
```

ツールが不要な場合:
```json
{
  "type": "no_tool_needed",
  "message": "string"
}
```

### `GET /health`

サーバーのヘルスチェック

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### `GET /`

サーバー情報とエンドポイント一覧

## ライセンス

MIT

## 貢献

プルリクエストを歓迎します。大きな変更の場合は、まずissueを開いて変更内容を議論してください。

## 参考資料

- [llama.cpp](https://github.com/ggerganov/llama.cpp)
- [Continue IDE](https://continue.dev/)
- [Hono](https://hono.dev/)
