/** An error whose message is safe and useful to show to Discord users. */
export class UserError extends Error {
  override name = 'UserError';
}
