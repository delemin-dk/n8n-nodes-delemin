import { createHmac, timingSafeEqual } from 'crypto';
import {
	NodeConnectionTypes,
	type IDataObject,
	type IHookFunctions,
	type INodeType,
	type INodeTypeDescription,
	type IWebhookFunctions,
	type IWebhookResponseData,
} from 'n8n-workflow';

const API = 'https://delemin.com/api/v1';
const CREDENTIAL = 'deleminOAuth2Api';
/** Deliveries older than this are refused (the signature carries its own timestamp). */
const TOLERANCE_SECONDS = 300;

/**
 * delemin Trigger – a REST hook on deleminAPI: activating the workflow subscribes the workflow's webhook address with
 * POST /hooks (delemin answers with the hook's id and its signing secret), deactivating removes it with DELETE /hooks/{id}.
 * delemin then posts every new event of the companies the account follows on delemin. Each delivery is checked against
 * x-delemin-signature (HMAC-SHA256 of »timestamp.body« with the hook's secret, at most five minutes old) before it starts
 * the workflow. Webhooks are part of Pro and Team (3 and 20 webhooks); n8n must be reachable from the internet over https.
 */
export class DeleminTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'delemin Trigger',
		name: 'deleminTrigger',
		icon: { light: 'file:../../icons/delemin.svg', dark: 'file:../../icons/delemin.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["event"] || "All events"}}',
		description: 'Starts the workflow when a company you follow on delemin has a new event',
		defaults: {
			name: 'delemin Trigger',
		},
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: CREDENTIAL,
				required: true,
			},
		],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName:
					'The trigger covers the companies your delemin account follows. Webhooks need delemin Pro or Team, and n8n must be reachable from the internet over https.',
				name: 'notice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Event',
				name: 'event',
				type: 'options',
				default: '',
				description: 'The kind of event that starts the workflow',
				options: [
					{ name: 'All Events', value: '' },
					{ name: 'Annual Report', value: 'company.annual_report' },
					{ name: 'Auditor’s Qualification or Emphasis', value: 'company.auditor_opinion' },
					{ name: 'Bankruptcy', value: 'company.bankruptcy' },
					{ name: 'Capital Increase', value: 'company.capital_injection' },
					{ name: 'Change of Auditor', value: 'company.auditor_change' },
					{ name: 'Change of Management', value: 'company.management_change' },
					{ name: 'Change of Name', value: 'company.name_change' },
					{ name: 'Change of Owner', value: 'company.ownership_change' },
					{ name: 'Compulsory Dissolution', value: 'company.compulsory_dissolution' },
					{ name: 'Going-Concern Doubt', value: 'company.going_concern' },
					{ name: 'Liquidation', value: 'company.liquidation' },
					{ name: 'Move to Another Postcode or Municipality', value: 'company.address_change' },
					{ name: 'Negative Equity', value: 'company.equity_negative' },
					{ name: 'New Registered Purpose', value: 'company.purpose_change' },
					{ name: 'Reconstruction', value: 'company.reconstruction' },
					{ name: 'Sharp Decline', value: 'company.growth_down' },
					{ name: 'Stake Taken or Sold', value: 'company.subsidiary_change' },
					{ name: 'Strong Growth', value: 'company.growth_up' },
					{ name: 'Turned Loss-Making', value: 'company.turned_loss' },
					{ name: 'Turned Profitable', value: 'company.turned_profit' },
				],
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				if (!data.hookId) return false;
				const hooks = (await this.helpers.httpRequestWithAuthentication.call(this, CREDENTIAL, {
					method: 'GET',
					url: `${API}/hooks`,
					json: true,
				})) as IDataObject;
				const list = (
					Array.isArray(hooks) ? hooks : ((hooks.data as IDataObject[] | undefined) ?? [])
				) as IDataObject[];
				if (list.some((h) => String(h.id) === String(data.hookId))) return true;
				delete data.hookId;
				delete data.hookSecret;
				return false;
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const event = this.getNodeParameter('event', '') as string;
				const answer = (await this.helpers.httpRequestWithAuthentication.call(this, CREDENTIAL, {
					method: 'POST',
					url: `${API}/hooks`,
					body: { target_url: this.getNodeWebhookUrl('default'), event: event || null },
					json: true,
				})) as IDataObject;
				const hook = ((answer.data as IDataObject | undefined) ?? answer) as IDataObject;
				if (!hook.id || !hook.secret) return false;
				const data = this.getWorkflowStaticData('node');
				data.hookId = hook.id;
				data.hookSecret = hook.secret;
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				if (data.hookId) {
					try {
						await this.helpers.httpRequestWithAuthentication.call(this, CREDENTIAL, {
							method: 'DELETE',
							url: `${API}/hooks/${encodeURIComponent(String(data.hookId))}`,
							json: true,
						});
					} catch (error) {
						this.logger.warn(
							`delemin: could not remove webhook ${String(data.hookId)} – ${(error as Error).message}`,
						);
						return false;
					}
				}
				delete data.hookId;
				delete data.hookSecret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const secret = this.getWorkflowStaticData('node').hookSecret as string | undefined;
		const req = this.getRequestObject();
		const header = String(this.getHeaderData()['x-delemin-signature'] ?? '');
		const raw = (req as unknown as { rawBody?: Buffer }).rawBody;
		const body = raw ? raw.toString('utf8') : JSON.stringify(this.getBodyData());
		if (!secret || !validSignature(secret, body, header, Math.floor(Date.now() / 1000))) {
			const res = this.getResponseObject();
			res.status(401).json({ error: 'invalid signature' });
			return { noWebhookResponse: true };
		}
		const delivery = this.getBodyData();
		// delemin's test deliveries (»Test« in delemin, POST /hooks/{id}/test) are marked type »test«: they start the workflow
		// only while n8n listens for a test event, never an active workflow
		if (delivery.type === 'test' && this.getMode() !== 'manual')
			return { webhookResponse: { ok: true } };
		return { workflowData: [this.helpers.returnJsonArray(delivery)] };
	}
}

/** x-delemin-signature: »t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body">«, at most TOLERANCE_SECONDS old. */
export function validSignature(
	secret: string,
	body: string,
	header: string,
	nowS: number,
): boolean {
	const m = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(header.trim());
	if (!m) return false;
	const t = Number(m[1]);
	if (Math.abs(nowS - t) > TOLERANCE_SECONDS) return false;
	const expected = createHmac('sha256', secret).update(`${t}.${body}`).digest();
	const given = Buffer.from(m[2], 'hex');
	return given.length === expected.length && timingSafeEqual(given, expected);
}
