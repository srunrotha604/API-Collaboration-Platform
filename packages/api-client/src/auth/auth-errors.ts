export class AuthenticationError extends Error {
  constructor(message = "Your session has expired.") {
    super(message);
    this.name = "AuthenticationError";
  }
}
