import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import instance from '../../instance';
import AuthAPI from '../auth';

vi.mock('../../instance', () => ({
	default: {
		get: vi.fn(),
		post: vi.fn(),
		put: vi.fn(),
		defaults: {
			headers: {},
		},
	},
}));

const unauthorized = () =>
	Promise.reject(
		Object.assign(new Error('Unauthorized'), {
			code: 401,
		}),
	);

describe('AuthAPI', () => {
	beforeEach(() => {
		localStorage.clear();
		vi.clearAllMocks();
		vi.mocked(instance.get).mockReset();
	});

	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it('checkDomainExistence sends the domain as a query param', async () => {
		vi.mocked(instance.get).mockResolvedValue({
			data: {},
		});

		await AuthAPI.checkDomainExistence('example.com');

		expect(instance.get).toHaveBeenCalledWith('/login', {
			params: {
				domain: 'example.com',
			},
			withCredentials: true,
		});
	});

	it('does not ask for cross-origin credentials outside of development', async () => {
		vi.stubEnv('DEV', false);
		vi.mocked(instance.get).mockResolvedValue({
			data: {},
		});

		await AuthAPI.checkDomainExistence('example.com');

		expect(vi.mocked(instance.get).mock.calls[0][1]).toMatchObject({
			withCredentials: false,
		});
	});

	it('checkDomainExistence refuses an invalid domain', async () => {
		await expect(
			AuthAPI.checkDomainExistence('example.com&x=1'),
		).rejects.toThrow('Invalid domain');

		expect(instance.get).not.toHaveBeenCalled();
	});

	it('restores a session after sso from the cookie for the stored domain', async () => {
		localStorage.setItem('auth', '{"domain":"example.com"}');
		vi.mocked(instance.get).mockResolvedValueOnce({
			data: {
				access_token: 'sso-token',
			},
		});
		vi.mocked(instance.get).mockResolvedValueOnce({
			data: {},
		});

		await expect(AuthAPI.checkCurrentSession()).resolves.toBe('sso-token');

		expect(instance.get).toHaveBeenNthCalledWith(1, '/login', {
			params: {
				domain: 'example.com',
			},
			withCredentials: true,
			silent: true,
		});
	});

	it.each([
		'{',
		'{"domain":"example.com&x=1"}',
	])('skips the cookie check for stored value %s', async (stored) => {
		localStorage.setItem('auth', stored);

		await expect(AuthAPI.checkCurrentSession()).resolves.toBeUndefined();

		expect(instance.get).not.toHaveBeenCalled();
	});

	it('does not restore a session after logout', async () => {
		localStorage.setItem('auth', '{"domain":"example.com"}');
		localStorage.setItem('wt-logout-at', '1');

		await expect(AuthAPI.checkCurrentSession()).resolves.toBeUndefined();

		expect(instance.get).not.toHaveBeenCalled();
	});

	it('does not check a stored token after logout', async () => {
		localStorage.setItem('access-token', 'old');
		localStorage.setItem('wt-logout-at', '1');

		await expect(AuthAPI.checkCurrentSession()).resolves.toBeUndefined();

		expect(instance.get).not.toHaveBeenCalled();
	});

	it('removes the token rejected by the session check', async () => {
		localStorage.setItem('access-token', 'old');
		vi.mocked(instance.get).mockImplementation(unauthorized);

		await expect(AuthAPI.checkCurrentSession()).rejects.toThrow();

		expect(localStorage.getItem('access-token')).toBeNull();
	});

	it('keeps a token saved by another tab during the session check', async () => {
		localStorage.setItem('access-token', 'old');
		vi.mocked(instance.get).mockImplementation(() => {
			localStorage.setItem('access-token', 'new');
			return unauthorized();
		});

		await expect(AuthAPI.checkCurrentSession()).rejects.toThrow();

		expect(localStorage.getItem('access-token')).toBe('new');
	});
});
