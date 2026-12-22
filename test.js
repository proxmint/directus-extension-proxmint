import { registerHooks } from 'node:module';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Directus provides 'directus:api' inside its sandbox. Here it hands over to a mock.
registerHooks({
	resolve: (name, context, next) =>
		name === 'directus:api'
			? { url: 'data:text/javascript,export const request = (...args) => globalThis.mockRequest(...args)', shortCircuit: true }
			: next(name, context),
});
const { default: operation } = await import('./src/api.js');
const { default: app } = await import('./src/app.js');

const KEY = 'pmk_test_secret';
let calls;
const answer = (data, isError = false) => {
	globalThis.mockRequest = async (url, options) => {
		calls.push({ url, ...options });
		return { status: 200, data: { jsonrpc: '2.0', id: 1, result: { content: [{ type: 'text', text: JSON.stringify(data) }], isError } } };
	};
};
/** Runs an operation that has to fail, and returns what the reject path gets. */
const failure = async (options) => {
	const thrown = await operation.handler({ url: 'https://a.test', apiKey: KEY, ...options }).then(
		() => assert.fail('it did not fail'),
		(error) => error,
	);
	assert.equal(typeof thrown, 'string', String(thrown));
	assert.ok(!thrown.includes(KEY), 'the key leaked');
	return JSON.parse(thrown);
};
beforeEach(() => {
	calls = [];
	answer({ ok: true });
});

test('asks the hosted server, with residential text as the default, and returns the page', async () => {
	const page = { ok: true, status: 200, url: 'https://example.com/', title: 'Example Domain', truncated: false, content: 'Hello' };
	answer(page);
	assert.deepEqual(await operation.handler({ url: 'https://example.com', country: 'de', apiKey: ` ${KEY}\n` }), page);
	assert.equal(calls[0].url, 'https://proxmint.com/api/mcp');
	assert.equal(calls[0].method, 'POST');
	assert.equal(calls[0].headers.authorization, `Bearer ${KEY}`);
	assert.deepEqual(calls[0].body.params, {
		name: 'fetch_url',
		arguments: { url: 'https://example.com', country: 'de', product: 'residential', format: 'text' },
	});
});

test('product and format are passed on; an empty country is left out', async () => {
	await operation.handler({ url: 'https://a.test', country: '', product: 'mobile', format: 'html', apiKey: KEY });
	assert.deepEqual(JSON.parse(JSON.stringify(calls[0].body.params.arguments)), { url: 'https://a.test', product: 'mobile', format: 'html' });
});

test('a file that is not text resolves with content null and the note', async () => {
	const page = { ok: true, status: 200, content: null, note: 'Not a text response, so the body was not read.' };
	answer(page);
	assert.deepEqual(await operation.handler({ url: 'https://a.test/x.png', apiKey: KEY }), page);
});

test('no key, or a broken one: a clear message and no request', async () => {
	for (const apiKey of [undefined, null, '', '  ', 'undefined']) assert.match((await failure({ apiKey })).message, /add your API key/);
	const broken = await failure({ apiKey: 'pmk_a b' });
	assert.match(broken.message, /space or line break/);
	assert.ok(!broken.message.includes('pmk_a'));
	assert.equal(calls.length, 0);
});

test('a refused key, a server error and no connection reject with our own message, never the text of the request error', async () => {
	const throws = (message) => {
		globalThis.mockRequest = async () => {
			throw new Error(message);
		};
	};
	throws('Request failed with status code 401');
	assert.deepEqual(await failure(), { message: 'Proxmint: the API key was refused. Check it under Settings in the dashboard.' });
	throws('Request failed with status code 502');
	assert.deepEqual(await failure(), { message: 'Proxmint: HTTP 502' });
	throws(`getaddrinfo ENOTFOUND ${KEY}`);
	assert.match((await failure()).message, /could not reach proxmint\.com/);
});

test('a failed fetch rejects with its reason and advice', async () => {
	answer({ ok: false, reason: 'no_exits', advice: 'Try without a country.' });
	assert.deepEqual(await failure(), {
		message: 'Proxmint: the fetch failed (no_exits). Try without a country.',
		reason: 'no_exits',
		advice: 'Try without a country.',
	});
});

test('tool errors, protocol errors and answers that are not JSON reject', async () => {
	answer({ error: 'No mobile product on this account' }, true);
	assert.equal((await failure()).message, 'Proxmint: No mobile product on this account');
	globalThis.mockRequest = async () => ({ status: 200, data: { error: { message: 'Bad request' } } });
	assert.equal((await failure()).message, 'Proxmint: Bad request');
	globalThis.mockRequest = async () => ({ status: 200, data: '<html>' });
	assert.match((await failure()).message, /not JSON/);
});

test('the key field is masked, and the tile does not show the key', () => {
	assert.equal(app.id, operation.id);
	assert.equal(app.options.find(({ field }) => field === 'apiKey').meta.options.masked, true);
	assert.ok(!JSON.stringify(app.overview({ url: 'https://a.test', apiKey: KEY })).includes(KEY));
});
