export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public retryAfterSeconds?: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export class RateLimitError extends ApiError {
  constructor(retryAfterSeconds: number) {
    super(429, "Rate limit exceeded", retryAfterSeconds);
    this.name = "RateLimitError";
  }
}

export class FileTooLargeError extends ApiError {
  constructor() {
    super(413, "Audio file too large (max 25MB / 5 min)");
    this.name = "FileTooLargeError";
  }
}

export class InvalidVoiceError extends ApiError {
  constructor() {
    super(400, "Invalid voice selected");
    this.name = "InvalidVoiceError";
  }
}

export class InvalidMimeError extends ApiError {
  constructor() {
    super(400, "Unsupported audio format");
    this.name = "InvalidMimeError";
  }
}
