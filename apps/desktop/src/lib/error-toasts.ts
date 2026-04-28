import { toast } from "sonner";
import {
  RateLimitError,
  FileTooLargeError,
  InvalidVoiceError,
  ApiError,
} from "@accent-ai/shared";

export function handleApiError(err: unknown): void {
  if (err instanceof RateLimitError) {
    toast.error(`Too many requests. Try again in ${err.retryAfterSeconds ?? 30}s.`);
  } else if (err instanceof FileTooLargeError) {
    toast.error("Recording too long. Please trim under 5 minutes.");
  } else if (err instanceof InvalidVoiceError) {
    toast.error("Selected voice is invalid. Pick another accent.");
  } else if (err instanceof ApiError && err.status === 0) {
    toast.error("Can't reach server. Is the API running on http://localhost:3001?");
  } else if (err instanceof ApiError) {
    toast.error(err.message);
  } else if (err instanceof Error) {
    toast.error(err.message);
  } else {
    toast.error("An unexpected error occurred.");
  }
}
