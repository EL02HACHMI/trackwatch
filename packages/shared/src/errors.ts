export class TrackWatchError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 400
  ) {
    super(message);
  }
}

export type ApiErrorShape = {
  error: {
    code: string;
    message: string;
    requestId: string;
  };
};
