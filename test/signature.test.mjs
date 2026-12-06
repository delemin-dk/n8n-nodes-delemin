// The trigger's check of x-delemin-signature (HMAC-SHA256 over »t.body«, at most five minutes old) and the credential's fixed
// public client – against the built package (run `npm run build` first).
import { createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { validSignature } = require('../dist/nodes/DeleminTrigger/DeleminTrigger.node.js');
const {
	DeleminOAuth2Api,
	DELEMIN_CLIENT_ID,
} = require('../dist/credentials/DeleminOAuth2Api.credentials.js');

const secret = 'whsec_test';
const body = JSON.stringify({
	id: 'evt_1',
	type: 'company.bankruptcy',
	company: { cvr: '24256790' },
});
const sign = (t, b = body, s = secret) =>
	`t=${t},v1=${createHmac('sha256', s).update(`${t}.${b}`).digest('hex')}`;
const now = 1_765_000_000;

test('accepts a fresh, correct signature', () => {
	assert.equal(validSignature(secret, body, sign(now), now), true);
	assert.equal(validSignature(secret, body, ` ${sign(now - 299)} `, now), true);
});

test('refuses a wrong secret, a changed body, an old or future timestamp and a malformed header', () => {
	assert.equal(validSignature(secret, body, sign(now, body, 'other'), now), false);
	assert.equal(validSignature(secret, body + ' ', sign(now), now), false);
	assert.equal(validSignature(secret, body, sign(now - 301), now), false);
	assert.equal(validSignature(secret, body, sign(now + 301), now), false);
	assert.equal(validSignature(secret, body, '', now), false);
	assert.equal(validSignature(secret, body, `t=${now},v1=abc`, now), false);
	assert.equal(validSignature(secret, body, sign(now).replace('v1=', 'v0='), now), false);
});

test('the credential is the public PKCE client with scope api and no secret', () => {
	const props = Object.fromEntries(new DeleminOAuth2Api().properties.map((p) => [p.name, p]));
	assert.equal(DELEMIN_CLIENT_ID, 'dlmpc_592a81a00026e217479d4cecccff0ec9');
	assert.equal(props.grantType.default, 'pkce');
	assert.equal(props.clientId.default, DELEMIN_CLIENT_ID);
	assert.equal(props.clientSecret.default, '');
	assert.equal(props.scope.default, 'api');
	assert.equal(props.authUrl.default, 'https://delemin.com/oauth/authorize');
	assert.equal(props.accessTokenUrl.default, 'https://delemin.com/api/public/oauth/token');
	for (const p of Object.values(props))
		assert.equal(p.type, 'hidden', `${p.name} must not ask the user for anything`);
});
