import type { ICredentialTestRequest, ICredentialType, Icon, INodeProperties } from 'n8n-workflow';

/**
 * »Log ind med delemin«: one click – the user signs in on delemin and clicks »Tillad«; no key, no client id, no secret.
 *
 * delemin's pre-registered PUBLIC client »n8n« (registered by delemin): PKCE S256 is required and there is no secret, so
 * nothing secret ships in this package. delemin sends the code back only to <your n8n>/rest/oauth2-credential/callback – the
 * address n8n itself uses – and its consent page names that address so the user can see it is their own n8n.
 *
 * Scope »api« selects deleminAPI (https://delemin.com/api/v1): the token answers there only, for 1 hour, and n8n renews it
 * with the refresh token (30 days, rotated on every use). Usage counts towards the user's plan, quota and credits.
 */
export const DELEMIN_CLIENT_ID = 'dlmpc_592a81a00026e217479d4cecccff0ec9';
export const DELEMIN_BASE_URL = 'https://delemin.com';

export class DeleminOAuth2Api implements ICredentialType {
	name = 'deleminOAuth2Api';

	extends = ['oAuth2Api'];

	// eslint-disable-next-line n8n-nodes-base/cred-class-field-display-name-miscased -- the brand »delemin« is always lower case
	displayName = 'delemin OAuth2 API';

	// the sun stands on its own colours, so one drawing serves both themes
	icon: Icon = { light: 'file:../icons/delemin.svg', dark: 'file:../icons/delemin.svg' };

	documentationUrl = 'https://delemin.com/developers/docs/godkendelse#oauth';

	properties: INodeProperties[] = [
		{
			displayName: 'Grant Type',
			name: 'grantType',
			type: 'hidden',
			default: 'pkce',
		},
		{
			displayName: 'Authorization URL',
			name: 'authUrl',
			type: 'hidden',
			default: `${DELEMIN_BASE_URL}/oauth/authorize`,
			required: true,
		},
		{
			displayName: 'Access Token URL',
			name: 'accessTokenUrl',
			type: 'hidden',
			default: `${DELEMIN_BASE_URL}/api/public/oauth/token`,
			required: true,
		},
		{
			displayName: 'Client ID',
			name: 'clientId',
			type: 'hidden',
			default: DELEMIN_CLIENT_ID,
		},
		{
			// a public client: n8n sends client_id in the body and no secret (RFC 7636)
			displayName: 'Client Secret',
			name: 'clientSecret',
			type: 'hidden',
			typeOptions: { password: true },
			default: '',
		},
		{
			displayName: 'Scope',
			name: 'scope',
			type: 'hidden',
			default: 'api',
		},
		{
			// the consent page follows the user's language; the resource is implied by scope=api
			displayName: 'Auth URI Query Parameters',
			name: 'authQueryParameters',
			type: 'hidden',
			default: '',
		},
		{
			displayName: 'Authentication',
			name: 'authentication',
			type: 'hidden',
			default: 'body',
		},
	];

	// the connection's own usage and plan – free, counts no credits
	test: ICredentialTestRequest = {
		request: {
			baseURL: `${DELEMIN_BASE_URL}/api/v1`,
			url: '/usage',
		},
	};
}
