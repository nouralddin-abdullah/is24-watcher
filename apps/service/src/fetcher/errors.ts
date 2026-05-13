export type IS24ErrorClass = "SESSION_EXPIRED" | "RATE_LIMITED" | "SERVER_ERROR" | "NETWORK_ERROR" | "PARSE_ERROR";

export class IS24Error extends Error {
  constructor(public readonly kind: IS24ErrorClass, message: string, public override readonly cause?: unknown) {
    super(message);
    this.name = "IS24Error";
  }
}
