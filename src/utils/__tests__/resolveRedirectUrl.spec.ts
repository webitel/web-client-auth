import { describe, expect, it } from 'vitest';

import { resolveRedirectUrl } from '../resolveRedirectUrl';

const origin = 'https://dev.webitel.com';
const fallback = '/';

describe('resolveRedirectUrl', () => {
	// [https://webitel.atlassian.net/browse/WTEL-10705]
	it.each([
		'https://dast-check.invalid/',
		'//dast-check.invalid/',
		'/\\dast-check.invalid/',
		'\\\\dast-check.invalid/',
		'https://dev.webitel.com.dast-check.invalid/',
		'https://dev.webitel.com@dast-check.invalid/',
		'http://dev.webitel.com/app/admin/',
		'https://dev.webitel.com:8443/app/admin/',
		'javascript:alert(document.domain)',
		'JavaScript:alert(1)',
		' javascript:alert(1)',
		'data:text/html,<script>alert(1)</script>',
		'https://dast-check.invalid/%2F..',
		'blob:https://dev.webitel.com/0b1f4a2e-1111-2222-3333-444455556666',
		'/api/storage/file/1/download',
		'https://dev.webitel.com/api/storage/file/1',
		'/API/storage/file/1',
		'/apistorage/file/1',
		'//dev.webitel.com//api/storage/file/1',
		'https://dev.webitel.com//api/storage/file/1',
		'/crm/../api/storage/file/1',
		'/crm/%2e%2e/api/storage/file/1',
		'/crm/..%252Fapi/storage/file/1',
		'/crm/..%255C..%255Capi',
		'/%2561pi/storage/file/1',
	])('rejects %s and falls back', (redirectTo) => {
		expect(
			resolveRedirectUrl(redirectTo, {
				origin,
				fallback,
			}),
		).toBe(fallback);
	});

	it.each([
		[
			'app/admin/',
			'https://dev.webitel.com/app/admin/',
		],
		[
			'/contact-center/agents?page=2',
			'https://dev.webitel.com/contact-center/agents?page=2',
		],
		[
			'/crm/contacts?path=%2Fapi%2Fx',
			'https://dev.webitel.com/crm/contacts?path=/api/x',
		],
		[
			'/app/admin/',
			'https://dev.webitel.com/app/admin/',
		],
		[
			'https://dev.webitel.com/app/workspace/?x=1',
			'https://dev.webitel.com/app/workspace/?x=1',
		],
		[
			'https://dev.webitel.com/crm/contacts#tab',
			'https://dev.webitel.com/crm/contacts#tab',
		],
	])('allows same-origin %s', (redirectTo, expected) => {
		expect(
			resolveRedirectUrl(redirectTo, {
				origin,
				fallback,
			}),
		).toBe(expected);
	});

	it.each([
		undefined,
		null,
		'',
		[
			'/app/admin/',
			'https://dast-check.invalid/',
		],
	])('falls back for a missing or non-string value (%j)', (redirectTo) => {
		expect(
			resolveRedirectUrl(redirectTo, {
				origin,
				fallback,
			}),
		).toBe(fallback);
	});
});
