const choices = (values) => values.map(([value, text]) => ({ value, text }));

export default {
	id: 'proxmint-fetch-page',
	name: 'Fetch page from a country',
	icon: 'travel_explore',
	description: 'Fetch a web page as a visitor from the country you name, with Proxmint.',
	overview: ({ url, country, product }) => [
		{ label: 'URL', text: url },
		{ label: 'Country', text: country || 'Any' },
		{ label: 'Product', text: product || 'residential' },
	],
	options: [
		{
			field: 'url',
			name: 'URL',
			type: 'string',
			meta: {
				width: 'full',
				interface: 'input',
				required: true,
				options: { placeholder: 'https://example.com/pricing', trim: true },
			},
		},
		{
			field: 'country',
			name: 'Country',
			type: 'string',
			meta: {
				width: 'half',
				interface: 'input',
				options: { placeholder: 'de', trim: true },
				note: 'Two letters, such as us, de or jp. Empty: the targeting saved in your Proxmint dashboard.',
			},
		},
		{
			field: 'product',
			name: 'Product',
			type: 'string',
			schema: { default_value: 'residential' },
			meta: {
				width: 'half',
				interface: 'select-dropdown',
				options: {
					choices: choices([
						['residential', 'Residential'],
						['premium-residential', 'Premium residential'],
						['mobile', 'Mobile'],
						['datacenter', 'Datacenter'],
					]),
				},
				note: 'Your account needs data on this product.',
			},
		},
		{
			field: 'format',
			name: 'Format',
			type: 'string',
			schema: { default_value: 'text' },
			meta: {
				width: 'half',
				interface: 'select-dropdown',
				options: {
					choices: choices([
						['text', 'Readable text'],
						['html', 'Raw HTML'],
					]),
				},
			},
		},
		{
			field: 'apiKey',
			name: 'API key',
			type: 'string',
			meta: {
				width: 'half',
				interface: 'input',
				required: true,
				options: { placeholder: '{{$env.PROXMINT_API_KEY}}', masked: true, trim: true },
				note: 'From Settings in your Proxmint dashboard. Use an environment variable to keep it out of the Flow log.',
			},
		},
	],
};
