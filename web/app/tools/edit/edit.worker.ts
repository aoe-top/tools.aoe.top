import type { Job } from "./model";
import { processEdit } from "./process";

self.onmessage = async (event: MessageEvent<Job>) => {
  self.postMessage(await processEdit(event.data));
};
