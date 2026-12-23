import { LOGOUT_MARKER_KEY } from '@webitel/ui-sdk/scripts';
import { defineStore, storeToRefs } from 'pinia';
import { ref } from 'vue';

import AuthAPI from '../api/auth/auth';
import router from '../router/router';
import { readStoredAuth } from '../utils/readStoredAuth';
import { resolveRedirectUrl } from '../utils/resolveRedirectUrl';
import { useExpiredPasswordStore } from './expiredPassword';
import { useLoginAttemptsStore } from './loginAttempts';
import { useTfaStore } from './tfa';

const cached = readStoredAuth();

export const useAuthStore = defineStore('auth', () => {
	const username = ref(cached.username ?? '');
	const password = ref('');
	const domain = ref(cached.domain ?? '');
	const certificate = ref('');
	const confirmPassword = ref('');
	const newPassword = ref('');
	const isRedirecting = ref(false);

	const expiredPasswordStore = useExpiredPasswordStore();
	const { handleError } = expiredPasswordStore;
	const { passwordChangeToken } = storeToRefs(expiredPasswordStore);

	const loginAttemptsStore = useLoginAttemptsStore();
	const { handleError: handleLoginAttemptsError } = loginAttemptsStore;

	const tfaStore = useTfaStore();
	const { sessionId } = storeToRefs(tfaStore);
	const { login2fa } = tfaStore;

	async function login() {
		try {
			return await AuthAPI.login({
				username: username.value,
				password: password.value,
			});
		} catch (error) {
			handleError(error);
			handleLoginAttemptsError(error, username.value);
			throw error;
		}
	}

	function register() {
		return AuthAPI.register({
			username: username.value,
			password: password.value,
			certificate: certificate.value,
			domain: domain.value,
		});
	}

	async function submitLogin() {
		const accessToken = await (sessionId.value ? login2fa() : login());
		return onAuthSuccess(accessToken);
	}

	async function submitRegister() {
		const accessToken = await register();
		return onAuthSuccess(accessToken);
	}

	async function checkCurrentSession() {
		const accessToken = await AuthAPI.checkCurrentSession();
		if (!accessToken) return;
		return onAuthSuccess(accessToken);
	}

	async function onAuthSuccess(accessToken: string) {
		let url = '';
		if (accessToken) localStorage.removeItem(LOGOUT_MARKER_KEY);
		try {
			if (domain.value) {
				localStorage.setItem(
					'auth',
					JSON.stringify({
						domain: domain.value,
					}),
				);
			}

			const redirect = resolveRedirectUrl(
				router.currentRoute.value.query?.redirectTo,
				{
					fallback: import.meta.env.VITE_START_PAGE_URL,
				},
			);

			if (
				typeof redirect === 'undefined' ||
				typeof accessToken === 'undefined'
			) {
				throw new Error(
					`No redirect (${redirect}) or access token (${accessToken}) provided`,
				);
			}

			// [https://webitel.atlassian.net/browse/WTEL-10705]
			// the token is already in localStorage, shared with every app on this
			// origin: never put it in the url (history, server logs, Referer)
			url = redirect;
		} finally {
			isRedirecting.value = !import.meta.env.DEV && !!url;
			if (isRedirecting.value) window.location.href = url;
		}
	}

	async function changePassword() {
		await AuthAPI.changePassword({
			password_change_token: passwordChangeToken.value,
			user_password: newPassword.value,
			confirm_password: confirmPassword.value,
		});
		password.value = newPassword.value;
		passwordChangeToken.value = '';
	}

	function reset() {
		username.value = '';
		password.value = '';
		domain.value = '';
		certificate.value = '';
		confirmPassword.value = '';
		newPassword.value = '';
	}

	return {
		username,
		password,
		domain,
		certificate,
		confirmPassword,
		newPassword,
		isRedirecting,

		submitLogin,
		submitRegister,
		login,
		register,
		checkCurrentSession,
		onAuthSuccess,
		changePassword,
		reset,
	};
});
