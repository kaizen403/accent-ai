import { ElevenLabsClient } from "elevenlabs";
import type { Readable } from "node:stream";
import { config } from "../config.js";

export interface StsConvertArgs {
  audio: Blob;
  model_id: string;
  output_format: string;
  remove_background_noise?: boolean;
}

export interface ElevenLabsClientLike {
  speechToSpeech: {
    convert(voiceId: string, args: StsConvertArgs): Promise<Readable>;
  };
}

let _client: ElevenLabsClientLike | null = null;

export function getElevenLabsClient(): ElevenLabsClientLike {
  if (!_client) {
    if (!config.ELEVENLABS_API_KEY) {
      throw new Error("ELEVENLABS_API_KEY is not configured");
    }
    _client = new ElevenLabsClient({ apiKey: config.ELEVENLABS_API_KEY }) as unknown as ElevenLabsClientLike;
  }
  return _client;
}

/** Allow tests to inject a mock client */
export function __setElevenLabsClient(c: ElevenLabsClientLike | null) {
  _client = c;
}

export const STS_MODEL_ID = "eleven_multilingual_sts_v2";
export const STS_OUTPUT_FORMAT = "mp3_44100_128";
