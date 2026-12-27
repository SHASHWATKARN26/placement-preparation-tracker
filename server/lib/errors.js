/** An error that is safe to show to the client. */
export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}
export const notFound = (what) => new HttpError(404, `${what} was not found.`);
