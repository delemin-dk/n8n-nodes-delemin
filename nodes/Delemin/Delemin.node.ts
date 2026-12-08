import { NodeConnectionTypes, type INodeType, type INodeTypeDescription } from 'n8n-workflow';

/**
 * delemin – official data on Danish companies through deleminAPI (https://delemin.com/api/v1), signed in with
 * »Log ind med delemin« (credential Delemin OAuth2 API). Declarative: every operation is one REST call; the answer's `data`
 * envelope is unwrapped so each item is the company, a search hit, a statement year or an event.
 * Credits: a look-up costs 2 credits and a search 5 on Pro and Team; free accounts count calls in their monthly quota.
 */
const cvrField = (operation: string, resource: string) => ({
	displayName: 'CVR Number',
	name: 'cvr',
	type: 'string' as const,
	required: true,
	default: '',
	placeholder: '24256790',
	description: 'The company’s eight-digit Danish CVR number',
	displayOptions: { show: { resource: [resource], operation: [operation] } },
});

export class Delemin implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'delemin',
		name: 'delemin',
		icon: { light: 'file:../../icons/delemin.svg', dark: 'file:../../icons/delemin.svg' },
		group: ['input'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Official data on Danish companies: register details, annual accounts and events',
		defaults: {
			name: 'delemin',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'deleminOAuth2Api',
				required: true,
			},
		],
		requestDefaults: {
			baseURL: 'https://delemin.com/api/v1',
			headers: {
				Accept: 'application/json',
			},
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Company', value: 'company' },
					{ name: 'Event', value: 'event' },
					{ name: 'Financial Statement', value: 'financials' },
				],
				default: 'company',
			},

			// ── Company ────────────────────────────────────────────────────────────────────────────────────────────
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['company'] } },
				options: [
					{
						name: 'Get',
						value: 'get',
						action: 'Get a company',
						description:
							'Get a company’s register details, key figures and the data sections it has',
						routing: {
							request: {
								method: 'GET',
								url: '=/companies/{{encodeURIComponent($parameter.cvr.trim())}}',
							},
							output: { postReceive: [{ type: 'rootProperty', properties: { property: 'data' } }] },
						},
					},
					{
						name: 'Search',
						value: 'search',
						action: 'Search companies',
						description: 'Find companies by name, CVR number, ISIN, BIC, GLN or address',
						routing: {
							request: { method: 'GET', url: '/companies' },
							output: {
								postReceive: [
									{ type: 'rootProperty', properties: { property: 'data' } },
									{ type: 'rootProperty', properties: { property: 'results' } },
								],
							},
						},
					},
				],
				default: 'get',
			},
			cvrField('get', 'company'),
			{
				displayName: 'Query',
				name: 'query',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'Novo Nordisk',
				description:
					'A company name, a CVR number, an ISIN, a BIC, a GLN or an address (street, house number, postcode)',
				displayOptions: { show: { resource: ['company'], operation: ['search'] } },
				routing: { send: { type: 'query', property: 'q' } },
			},
			{
				displayName: 'Search In',
				name: 'mode',
				type: 'options',
				default: 'auto',
				options: [
					{
						name: 'Names and Addresses',
						value: 'auto',
						description: 'Names, plus addresses when the query looks like one',
					},
					{ name: 'Names Only', value: 'name' },
					{ name: 'Addresses Only', value: 'address' },
				],
				displayOptions: { show: { resource: ['company'], operation: ['search'] } },
				routing: { send: { type: 'query', property: 'mode' } },
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 50 },
				default: 50,
				description: 'Max number of results to return',
				displayOptions: { show: { resource: ['company'], operation: ['search'] } },
				routing: { send: { type: 'query', property: 'limit' } },
			},

			// ── Financial statements ───────────────────────────────────────────────────────────────────────────────
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['financials'] } },
				options: [
					{
						name: 'Get Many',
						value: 'getAll',
						action: 'Get many annual statements',
						description:
							'Get the annual statements filed with the Danish Business Authority, oldest first – one item per year',
						routing: {
							request: {
								method: 'GET',
								url: '=/companies/{{encodeURIComponent($parameter.cvr.trim())}}/financials',
							},
							output: {
								postReceive: [
									{ type: 'rootProperty', properties: { property: 'data' } },
									{ type: 'rootProperty', properties: { property: 'statements' } },
								],
							},
						},
					},
				],
				default: 'getAll',
			},
			cvrField('getAll', 'financials'),

			// ── Events ─────────────────────────────────────────────────────────────────────────────────────────────
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['event'] } },
				options: [
					{
						name: 'Get Many',
						value: 'getAll',
						action: 'Get many events',
						description:
							'Get a company’s events, newest first – annual reports, capital changes, bankruptcies, management changes and more',
						routing: {
							request: {
								method: 'GET',
								url: '=/companies/{{encodeURIComponent($parameter.cvr.trim())}}/events',
							},
							output: {
								postReceive: [
									{ type: 'rootProperty', properties: { property: 'data' } },
									{ type: 'rootProperty', properties: { property: 'events' } },
								],
							},
						},
					},
				],
				default: 'getAll',
			},
			cvrField('getAll', 'event'),
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 500 },
				default: 50,
				description: 'Max number of results to return',
				displayOptions: { show: { resource: ['event'], operation: ['getAll'] } },
				routing: { send: { type: 'query', property: 'limit' } },
			},
		],
	};
}
