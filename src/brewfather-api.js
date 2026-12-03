// -----------------------------------------------------------------------------
// Client of the official Brewfather REST API v2
// (https://docs.brewfather.app/api), with the user id and an API key the user
// creates in Brewfather (Settings → API keys), sent as HTTP Basic
// `userid:apikey`.
//
//   GET   https://api.brewfather.app/v2/batches                 batches (paged by start_after)
//   GET   .../v2/batches/:id/readings/last                       last reading of a batch
//   GET   .../v2/batches/:id/readings                            every reading of a batch
//   PATCH .../v2/batches/:id                                     status (scope batches.write)
//
// - Documented allowance: 500 calls per hour per API key; a 429 carries a
//   Retry-After header. Requests go one at a time, 2 s apart, and the client
//   counts the calls of the last hour so the caller can stay far below.
// - 401 "Unauthorized": wrong user id or key, or a revoked key (KeyError).
//   403 "Forbidden": the key lacks the scope (ScopeError: only that operation
//   is refused, never retried in a loop — API Terms §4).
// - The key is never logged nor put in an error message.
// -----------------------------------------------------------------------------

const API_URL = 'https://api.brewfather.app/v2';
// Two requests to the API are this far apart at least.
const MIN_INTERVAL_MS = 2 * 1000;
const TIMEOUT_MS = 20 * 1000;
// A 429 without Retry-After asks to wait this long.
const RATE_LIMIT_WAIT_MS = 10 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
// The documented allowance per key and hour.
const HOURLY_ALLOWANCE = 500;
// One page of batches (the maximum of the API).
const PAGE_SIZE = 50;
// The batch fields read on top of the default ones.
const BATCH_FIELDS = [
  'measuredOg',
  'measuredFg',
  'estimatedOg',
  'estimatedFg',
  'measuredAbv',
  'fermentationStartDate',
  'bottlingDate',
  'recipe.fermentation',
  'recipe.style',
  'events',
];
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/** The user id / API key pair is missing or refused (401). */
class KeyError extends Error {
  /** @param {string} reason - MISSING or REFUSED. */
  constructor(reason) {
    super(`Brewfather refused the API key (${reason})`);
    this.name = 'KeyError';
    this.reason = reason;
  }
}

/** The API key lacks the scope of this operation (403). */
class ScopeError extends Error {
  /** @param {string} scope - The scope needed (batches.read, batches.write). */
  constructor(scope) {
    super(`The Brewfather API key lacks the "${scope}" scope`);
    this.name = 'ScopeError';
    this.scope = scope;
  }
}

/** Brewfather asks to slow down (429). */
class RateLimitError extends Error {
  /** @param {number} retryAfterMs - The wait before the next request. */
  constructor(retryAfterMs) {
    super('Brewfather limits the requests');
    this.name = 'RateLimitError';
    this.retryAfterMs = retryAfterMs;
  }
}

/** Any other HTTP error of the API. */
class ApiError extends Error {
  /**
   * @param {number} status - HTTP status.
   * @param {string} [detail] - A short detail, free of any secret.
   */
  constructor(status, detail = '') {
    super(`Brewfather API error ${status}${detail ? ` (${detail})` : ''}`);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** The API cannot be reached (DNS, timeout, connection refused). */
class NetworkError extends Error {
  /** @param {string} message - What failed. */
  constructor(message) {
    super(`Brewfather API unreachable: ${message}`);
    this.name = 'NetworkError';
  }
}

/**
 * @description The wait a Retry-After header asks for.
 * @param {string|null} value - Seconds or an HTTP date.
 * @param {number} now - Now (ms).
 * @returns {number} The wait in ms.
 */
function retryAfterMs(value, now) {
  if (!value) return RATE_LIMIT_WAIT_MS;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 2 * HOUR_MS);
  const at = Date.parse(value);
  return Number.isFinite(at) ? Math.max(0, Math.min(at - now, 2 * HOUR_MS)) : RATE_LIMIT_WAIT_MS;
}

/**
 * @description Create a Brewfather API client.
 * @param {object} [options] - Options.
 * @param {Function} [options.fetchImpl] - `fetch` (tests).
 * @param {Function} [options.now] - `() => ms` (tests).
 * @param {Function} [options.sleep] - `(ms) => Promise` (tests).
 * @param {number} [options.minIntervalMs] - Spacing of two API requests.
 * @param {number} [options.timeoutMs] - Timeout of a request.
 * @param {string} [options.userAgent] - User-Agent header.
 * @returns {object} The client.
 * @example
 * const api = createBrewfatherApi();
 * api.setCredentials('user id', 'key');
 * const batches = await api.getBatches();
 */
function createBrewfatherApi({
  fetchImpl = (...args) => fetch(...args),
  now = () => Date.now(),
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  minIntervalMs = MIN_INTERVAL_MS,
  timeoutMs = TIMEOUT_MS,
  userAgent = 'gladys-brewfather',
} = {}) {
  let authorization = '';
  let queue = Promise.resolve();
  let nextSlot = 0;
  const sentAt = [];

  /** @description Forget the requests older than an hour. */
  function prune() {
    const limit = now() - HOUR_MS;
    while (sentAt.length && sentAt[0] < limit) sentAt.shift();
  }

  /**
   * @description Run a task in the queue, spaced from the previous one.
   * @param {Function} task - `() => Promise`.
   * @returns {Promise<unknown>} Its result.
   */
  function enqueue(task) {
    const run = async () => {
      const wait = nextSlot - now();
      if (wait > 0) await sleep(wait);
      try {
        return await task();
      } finally {
        nextSlot = now() + minIntervalMs;
      }
    };
    const result = queue.then(run, run);
    queue = result.catch(() => {});
    return result;
  }

  /**
   * @description One call to the API (in the queue).
   * @param {string} method - GET or PATCH.
   * @param {string} path - The path, from /v2.
   * @param {object} [options] - Options.
   * @param {object} [options.payload] - The JSON body.
   * @param {string} [options.scope] - The scope it needs (for a 403).
   * @param {boolean} [options.notFoundIsNull] - A 404 resolves null.
   * @returns {Promise<unknown>} The parsed answer.
   */
  function call(method, path, { payload, scope = 'batches.read', notFoundIsNull = false } = {}) {
    return enqueue(async () => {
      if (!authorization) throw new KeyError('MISSING');
      sentAt.push(now());
      prune();
      let response;
      try {
        response = await fetchImpl(`${API_URL}${path}`, {
          method,
          headers: {
            Accept: 'application/json',
            Authorization: authorization,
            'User-Agent': userAgent,
            ...(payload ? { 'Content-Type': 'application/json' } : {}),
          },
          ...(payload ? { body: JSON.stringify(payload) } : {}),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (err) {
        const reason = err?.name === 'TimeoutError' ? 'timeout' : (err?.cause?.code ?? 'network');
        throw new NetworkError(reason);
      }
      const text = await response.text().catch(() => '');
      if (response.status === 401) throw new KeyError('REFUSED');
      if (response.status === 403) throw new ScopeError(scope);
      if (response.status === 429) {
        throw new RateLimitError(retryAfterMs(response.headers?.get?.('retry-after'), now()));
      }
      if (response.status === 404 && notFoundIsNull) return null;
      if (response.status >= 400) throw new ApiError(response.status, text.slice(0, 80));
      if (!text) return null;
      try {
        return JSON.parse(text);
      } catch {
        // PATCH answers plain text ("Updated").
        return text;
      }
    });
  }

  /**
   * @description Check a batch id before it goes into a URL.
   * @param {string} id - The `_id` of a batch.
   * @returns {string} The id.
   */
  function batchId(id) {
    if (!ID_PATTERN.test(String(id ?? ''))) throw new ApiError(400, 'unexpected batch id');
    return String(id);
  }

  return {
    /**
     * @description Use these credentials from now on.
     * @param {string} userId - The user id (Settings → API keys).
     * @param {string} key - The API key.
     */
    setCredentials(userId, key) {
      const user = typeof userId === 'string' ? userId.trim() : '';
      const secret = typeof key === 'string' ? key.trim() : '';
      authorization =
        user && secret ? `Basic ${Buffer.from(`${user}:${secret}`).toString('base64')}` : '';
    },
    hasCredentials: () => Boolean(authorization),
    /**
     * @description The most recent batches (by brew date), with the fields
     * the integration reads.
     * @param {object} [options] - Options.
     * @param {number} [options.pages] - Pages of 50 batches at most.
     * @returns {Promise<object[]>} The batches.
     */
    async getBatches({ pages = 1 } = {}) {
      const batches = [];
      let after = null;
      for (let page = 0; page < pages; page += 1) {
        const query = new URLSearchParams({
          include: BATCH_FIELDS.join(','),
          limit: String(PAGE_SIZE),
          order_by: '_id',
          order_by_direction: 'desc',
          ...(after ? { start_after: after } : {}),
        });
        const body = await call('GET', `/batches?${query}`);
        if (!Array.isArray(body)) throw new ApiError(200, 'unexpected batch list');
        batches.push(...body.filter((item) => item && typeof item === 'object'));
        if (body.length < PAGE_SIZE) break;
        after = body.at(-1)?._id;
        if (!after) break;
      }
      return batches;
    },
    /**
     * @param {string} id - The batch.
     * @returns {Promise<object|null>} Its last reading (null: none yet).
     */
    async getLastReading(id) {
      const body = await call('GET', `/batches/${batchId(id)}/readings/last`, {
        notFoundIsNull: true,
      });
      return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
    },
    /**
     * @param {string} id - The batch.
     * @returns {Promise<object[]>} Every reading of the batch.
     */
    async getReadings(id) {
      const body = await call('GET', `/batches/${batchId(id)}/readings`, { notFoundIsNull: true });
      return Array.isArray(body) ? body.filter((item) => item && typeof item === 'object') : [];
    },
    /**
     * @description Change the status of a batch (scope batches.write).
     * @param {string} id - The batch.
     * @param {string} status - Planning, Brewing, Fermenting, Conditioning, Completed, Archived.
     * @returns {Promise<void>} Resolved once saved.
     */
    async setStatus(id, status) {
      await call('PATCH', `/batches/${batchId(id)}`, {
        payload: { status },
        scope: 'batches.write',
      });
    },
    /** @returns {number} Requests sent during the last hour. */
    requestsLastHour() {
      prune();
      return sentAt.length;
    },
  };
}

export {
  API_URL,
  MIN_INTERVAL_MS,
  RATE_LIMIT_WAIT_MS,
  HOURLY_ALLOWANCE,
  PAGE_SIZE,
  BATCH_FIELDS,
  KeyError,
  ScopeError,
  RateLimitError,
  ApiError,
  NetworkError,
  retryAfterMs,
  createBrewfatherApi,
};
