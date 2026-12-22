import { request } from 'directus:api';

// Directus turns a thrown JSON string into an object, so the reject path can read $last.message.
function fail(message, more) {
	throw JSON.stringify({ message: `Proxmint: ${message}`, ...more });
}

export default {
	id: 'proxmint-fetch-page',
	handler: async ({ url, country, product, format, apiKey }) => {
		const key = typeof apiKey === 'string' ? apiKey.trim() : '';
		// Directus fills in 'undefined' for a variable that is missing or not in FLOWS_ENV_ALLOW_LIST.
		if (!key || key === 'undefined') fail('add your API key to this operation. Create one under Settings: https://proxmint.com/dashboard/settings');
		if (!/^[\x21-\x7e]+$/.test(key)) fail('the API key holds a space or line break. Copy it again.');

		let res;
		try {
			res = await request('https://proxmint.com/api/mcp', {
				method: 'POST',
				headers: {
					authorization: `Bearer ${key}`,
					'content-type': 'application/json',
					accept: 'application/json, text/event-stream',
				},
				body: {
					jsonrpc: '2.0',
					id: 1,
					method: 'tools/call',
					params: {
						name: 'fetch_url',
						arguments: { product: product || 'residential', url, country: country || undefined, format: format || 'text' },
					},
				},
			});
		} catch (error) {
			// Keep the status and drop the text: it is not ours, and the key must never show in an error.
			const status = /status code (\d+)/.exec(error?.message)?.[1];
			if (status === '401') fail('the API key was refused. Check it under Settings in the dashboard.');
			fail(status ? `HTTP ${status}` : 'this server could not reach proxmint.com. Try again.');
		}

		if (res.data?.error) fail(res.data.error.message);
		const text = res.data?.result?.content?.[0]?.text;
		let page;
		try {
			page = JSON.parse(text);
		} catch {
			fail(res.data?.result?.isError && text ? text : 'the answer was not JSON. Try again.');
		}
		if (res.data.result.isError) fail(page.error ?? text);
		if (page.ok === false) fail(`the fetch failed (${page.reason}). ${page.advice ?? ''}`.trim(), { reason: page.reason, advice: page.advice });
		return page;
	},
};
