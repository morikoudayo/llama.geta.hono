import { createChunk } from './chunk-builders.js';
import { processStreamWithSse } from './streaming-utils.js';

/**
 * 自然言語応答をストリーミングで送信
 */
export async function streamNaturalResponse(
  writer: any,
  naturalStream: ReadableStream
): Promise<void> {
  await processStreamWithSse(naturalStream, async (data) => {
    if (data.content) {
      await writer.write(createChunk(data.content));
    }
    if (data.stop) {
      await writer.write(createChunk('', 'stop'));
    }
  });

  await writer.write('data: [DONE]\n\n');
}
