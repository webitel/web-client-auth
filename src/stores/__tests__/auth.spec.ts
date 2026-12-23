import { createTestingPinia } from '@pinia/testing';
import { setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AuthAPI from '../../api/auth/auth';
import router from '../../router/router';
import { useAuthStore } from '../auth';
import { useExpiredPasswordStore } from '../expiredPassword';

vi.mock('../../api/auth/auth', () => ({
	default: {
		login: vi.fn(),
		register: vi.fn(),
		changePassword: vi.fn(),
		checkCurrentSession: vi.fn(),
	},
}));

describe('useAuthStore', () => {
	beforeEach(() => {
		setActivePinia(
			createTestingPinia({
				stubActions: false,
			}),
		);
		vi.clearAllMocks();
	});

	it('login sends the current username and password', async () => {
		vi.mocked(AuthAPI.login).mockResolvedValue('token');
		const store = useAuthStore();
		store.username = 'user@example.com';
		store.password = 'secret';

		const result = await store.login();

		expect(AuthAPI.login).toHaveBeenCalledWith({
			username: 'user@example.com',
			password: 'secret',
		});
		expect(result).toBe('token');
	});

	it('login reports the error to the expired password store and rethrows', async () => {
		const error = {
			code: 412,
			id: 'app.password.expired',
		};
		vi.mocked(AuthAPI.login).mockRejectedValue(error);
		const store = useAuthStore();
		const expiredPasswordStore = useExpiredPasswordStore();

		await expect(store.login()).rejects.toEqual(error);
		expect(expiredPasswordStore.isExpiredPassword).toBe(true);
	});

	it('register sends username, password, certificate and domain', () => {
		const store = useAuthStore();
		store.username = 'user@example.com';
		store.password = 'secret';
		store.certificate = 'cert';
		store.domain = 'example.com';

		store.register();

		expect(AuthAPI.register).toHaveBeenCalledWith({
			username: 'user@example.com',
			password: 'secret',
			certificate: 'cert',
			domain: 'example.com',
		});
	});

	// [Claude] [https://webitel.atlassian.net/browse/WTEL-11068]
	it('changePassword sends the password change token and updates the current password', async () => {
		vi.mocked(AuthAPI.changePassword).mockResolvedValue(undefined);
		const expiredPasswordStore = useExpiredPasswordStore();
		expiredPasswordStore.passwordChangeToken = 'change-token';
		const store = useAuthStore();
		store.username = 'user@example.com';
		store.domain = 'example.com';
		store.password = 'old-pass';
		store.newPassword = 'new-pass';
		store.confirmPassword = 'new-pass';

		await store.changePassword();

		expect(AuthAPI.changePassword).toHaveBeenCalledWith({
			password_change_token: 'change-token',
			user_password: 'new-pass',
			confirm_password: 'new-pass',
		});
		expect(store.password).toBe('new-pass');
		expect(expiredPasswordStore.passwordChangeToken).toBe('');
	});

	// [Claude] [https://webitel.atlassian.net/browse/WTEL-11068]
	it('changePassword keeps the token when the api fails', async () => {
		vi.mocked(AuthAPI.changePassword).mockRejectedValue(new Error('weak'));
		const expiredPasswordStore = useExpiredPasswordStore();
		expiredPasswordStore.passwordChangeToken = 'change-token';
		const store = useAuthStore();

		await expect(store.changePassword()).rejects.toThrow('weak');

		expect(expiredPasswordStore.passwordChangeToken).toBe('change-token');
	});

	it('checkCurrentSession does nothing when there is no access token', async () => {
		vi.mocked(AuthAPI.checkCurrentSession).mockResolvedValue(undefined);
		const store = useAuthStore();

		const result = await store.checkCurrentSession();

		expect(result).toBeUndefined();
	});

	describe('onAuthSuccess redirect', () => {
		const origin = 'https://dev.webitel.com';
		let location: {
			origin: string;
			href: string;
		};

		beforeEach(() => {
			location = {
				origin,
				href: `${origin}/app/auth/`,
			};
			vi.stubGlobal('location', location);
			vi.stubEnv('DEV', false);
			vi.stubEnv('VITE_START_PAGE_URL', '/');
		});

		afterEach(() => {
			vi.unstubAllGlobals();
			vi.unstubAllEnvs();
			router.currentRoute.value.query = {};
		});

		// [https://webitel.atlassian.net/browse/WTEL-10705]
		it('does not send the token to a foreign origin from redirectTo', async () => {
			router.currentRoute.value.query = {
				redirectTo: 'https://dast-check.invalid/',
			};
			const store = useAuthStore();

			await store.onAuthSuccess('token');

			expect(location.href).toBe('/');
		});

		it.each([
			[
				'/crm/contacts',
				`${origin}/crm/contacts`,
			],
			[
				'//dast-check.invalid/path',
				'/',
			],
			[
				'javascript:alert(document.domain)',
				'/',
			],
			[
				'/api/storage/file/1/download',
				'/',
			],
		])('password login with redirectTo %s goes to %s', async (redirectTo, expected) => {
			vi.mocked(AuthAPI.login).mockResolvedValue('token');
			router.currentRoute.value.query = {
				redirectTo,
			};
			const store = useAuthStore();

			await store.submitLogin();

			expect(location.href).toBe(expected);
		});

		// an already logged-in user is redirected on page load, without the login form
		it.each([
			'https://dast-check.invalid/',
			'//dast-check.invalid/',
			'javascript:alert(document.domain)',
		])('checkCurrentSession with a valid session does not send the token to %s', async (redirectTo) => {
			vi.mocked(AuthAPI.checkCurrentSession).mockResolvedValue('token');
			router.currentRoute.value.query = {
				redirectTo,
			};
			const store = useAuthStore();

			await store.checkCurrentSession();

			expect(location.href).toBe('/');
		});

		it('redirects to a same-origin redirectTo without the token', async () => {
			router.currentRoute.value.query = {
				redirectTo: `${origin}/app/workspace/?x=1`,
			};
			const store = useAuthStore();

			await store.onAuthSuccess('token');

			expect(location.href).toBe(`${origin}/app/workspace/?x=1`);
		});

		it('forgets the logout once signed in again', async () => {
			localStorage.setItem('wt-logout-at', '1');
			const store = useAuthStore();

			await store.onAuthSuccess('token');

			expect(localStorage.getItem('wt-logout-at')).toBeNull();
		});

		it('redirects to the start page without the token', async () => {
			const store = useAuthStore();

			await store.onAuthSuccess('token');

			expect(location.href).toBe('/');
			expect(location.href).not.toContain('token');
		});
	});

	it('reset clears all credential fields', () => {
		const store = useAuthStore();
		store.username = 'user@example.com';
		store.password = 'secret';
		store.domain = 'example.com';
		store.certificate = 'cert';
		store.confirmPassword = 'confirm';
		store.newPassword = 'new';

		store.reset();

		expect(store.username).toBe('');
		expect(store.password).toBe('');
		expect(store.domain).toBe('');
		expect(store.certificate).toBe('');
		expect(store.confirmPassword).toBe('');
		expect(store.newPassword).toBe('');
	});
});
