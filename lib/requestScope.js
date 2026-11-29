'use strict';

const { AsyncLocalStorage } = require('node:async_hooks');
const storage = new AsyncLocalStorage();

// Workers may retain settled values across requests, never pending I/O promises.
// Separate maps also keep the two cache layers' namespaces independent, while
// optional `maxSubrequests` guards Cloudflare Workers Free's 50-subrequest limit.
function run(loader, options = {}) {
  const maxSubrequests = Number.isFinite(options?.maxSubrequests) && options.maxSubrequests > 0
    ? Number(options.maxSubrequests)
    : Infinity;
  const ultrapelishdCookies = options?.ultrapelishdCookies && typeof options.ultrapelishdCookies === 'object'
    ? options.ultrapelishdCookies
    : null;
  return storage.run({
    namespaces: new Map(),
    subrequests: 0,
    maxSubrequests,
    ultrapelishdCookies,
  }, loader);
}

function ultrapelishdCookies() {
  const scope = storage.getStore();
  return scope?.ultrapelishdCookies || null;
}

function flights(namespace, fallback) {
  const scope = storage.getStore();
  if (!scope) return fallback; // Node server / unit tests: process-wide single-flight is safe.
  const map = scope.namespaces;
  if (!map.has(namespace)) map.set(namespace, new Map());
  return map.get(namespace);
}

function countSubrequest() {
  const scope = storage.getStore();
  if (!scope) return { used: 0, max: Infinity, exceeded: false };
  if (scope.subrequests >= scope.maxSubrequests) {
    return { used: scope.subrequests, max: scope.maxSubrequests, exceeded: true };
  }
  scope.subrequests += 1;
  return { used: scope.subrequests, max: scope.maxSubrequests, exceeded: false };
}

function usedSubrequests() {
  const scope = storage.getStore();
  return scope ? scope.subrequests : 0;
}

function remainingSubrequests() {
  const scope = storage.getStore();
  if (!scope || !Number.isFinite(scope.maxSubrequests)) return Infinity;
  return Math.max(0, scope.maxSubrequests - scope.subrequests);
}

module.exports = {
  run,
  flights,
  countSubrequest,
  usedSubrequests,
  remainingSubrequests,
  ultrapelishdCookies,
};
