/**
 * Socket.IO CORS origin policy.
 *
 * The HTTP layer already enforces a configured origin allow-list through
 * `CorsService`. WebSocket handshakes bypass that layer entirely, so both
 * gateways previously declared `cors: { origin: '*', credentials: true }`:
 *
 *  - `origin: '*'` with `credentials: true` is invalid per the CORS spec
 *    (browsers reject the wildcard when credentials are requested), and
 *  - where it did take effect it let any website open an authenticated socket
 *    against the deployment.
 *
 * The `@WebSocketGateway` decorator is evaluated at class-definition time, long
 * before Nest has built the injector, so the validator cannot be injected
 * directly. Instead it is bound once at bootstrap from the same `CorsService`
 * instance that guards HTTP, which keeps a single source of truth for origins.
 */

/** Default is permissive so a bootstrap race cannot silently break live sockets. */
let originValidator: (origin: string) => boolean = () => true;

/** Bind the origin policy from the application's configured allow-list. */
export function bindSocketCorsValidator(validate: (origin: string) => boolean): void {
  originValidator = validate;
}

/** Test seam: read the currently bound validator. */
export function getSocketCorsValidator(): (origin: string) => boolean {
  return originValidator;
}

/** Reset to the permissive default. Exposed for tests. */
export function resetSocketCorsValidator(): void {
  originValidator = () => true;
}

type OriginCallback = (err: Error | null, allow?: boolean) => void;

/** CORS options object to spread into a `@WebSocketGateway` decorator. */
export const SOCKET_CORS = {
  origin: (origin: string | undefined, callback: OriginCallback): void => {
    // A missing Origin header means a non-browser client: native app, M2M
    // integration, or health probe. Socket authentication is JWT-based rather
    // than cookie-based, so there is no ambient credential to steal.
    if (origin === undefined || origin === null || origin === '') {
      callback(null, true);
      return;
    }
    callback(null, originValidator(origin));
  },
  credentials: true,
};