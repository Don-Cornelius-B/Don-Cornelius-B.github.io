/** Builds the sample city off the main thread, so the page stays responsive while it loads (cost option 1). */
import { buildWorld } from './world';

export type Chunk = { pos: Float32Array; col: Float32Array; line: Float32Array };
export type WorkerMessage = { type: 'progress'; done: number; total: number } | { type: 'done'; chunks: Chunk[]; ms: number };

const send = (m: WorkerMessage, transfer: ArrayBuffer[] = []) => (self as unknown as Worker).postMessage(m, transfer);

const start = performance.now();
const chunks: Chunk[] = buildWorld((done, total) => send({ type: 'progress', done, total })).map((m) => ({
  pos: m.pos.trimmed(),
  col: m.col.trimmed(),
  line: m.line.trimmed(),
}));
send(
  { type: 'done', chunks, ms: Math.round(performance.now() - start) },
  chunks.flatMap((c) => [c.pos.buffer, c.col.buffer, c.line.buffer] as ArrayBuffer[]),
);
