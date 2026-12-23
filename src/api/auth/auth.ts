import {
	applyTransform,
	camelToSnake,
	notify,
	snakeToCamel,
} from '@webitel/api-services/api/transformers';
import { ApiLoginResponse } from '@webitel/api-services/gen/models';
import { LOGOUT_MARKER_KEY } from '@webitel/ui-sdk/scripts';
import domainValidator from '@webitel/ui-sdk/validators/domainValidator';
import type { AxiosResponse } from 'axios';
import { StatusCodes } from 'http-status-codes';
import { readStoredAuth } from '../../utils/readStoredAuth';
import instance from '../instance';

export const login = async (credentials) => {
	const url = '/login';

	const options = applyTransform(credentials, [
		camelToSnake(),
	]);

	try {
		const response: AxiosResponse<ApiLoginResponse> = await instance.post(
			url,
			options,
		);

		const data = applyTransform(response.data, [
			snakeToCamel(),
		]);

		// [https://webitel.atlassian.net/browse/WTEL-3405]
		// If two-factor authentication is enabled,
		// API returns the two-factor authentication session ID instead of a token
		// and saving to localStorage is not needed

		if (data.accessToken) {
			localStorage.setItem('access-token', data.accessToken);
			return postToken();
		}
		return data;
	} catch (err) {
		// [Claude] [https://webitel.atlassian.net/browse/WTEL-10763]
		// login block with a timer is shown inline under the password field, not as a toast
		if (err.code === StatusCodes.TOO_MANY_REQUESTS && err.retry_after > 0)
			throw err;
		throw applyTransform(err, [
			notify,
		]);
	}
};

export const login2fa = async (credentials) => {
	const url = '/login/2fa';
	const options = applyTransform(credentials, [
		camelToSnake(),
	]);
	try {
		const response = await instance.post(url, options);

		const data = applyTransform(response.data, [
			snakeToCamel(),
		]);

		if (data?.accessToken) {
			localStorage.setItem('access-token', data.accessToken);
			return postToken();
		}
	} catch (err) {
		throw applyTransform(err, [
			notify,
		]);
	}
};

export const changePassword = async (data) => {
	const url = '/users/password';
	const options = applyTransform(data, [
		camelToSnake(),
	]);
	try {
		await instance.put(url, options);
	} catch (err) {
		throw applyTransform(err, [
			notify,
		]);
	}
};

export const getPasswordSettings = async (credentials) => {
	const url = 'users/password/settings';
	try {
		const response = await instance.post(url, credentials);
		return applyTransform(response.data, [
			snakeToCamel(),
		]);
	} catch (err) {
		throw applyTransform(err, [
			notify,
		]);
	}
};

export const generatePassword = async (
	credentials,
): Promise<{
	password?: string;
}> => {
	const url = '/users/password/generate';
	try {
		const response = await instance.post(url, credentials);
		return applyTransform(response.data, [
			snakeToCamel(),
		]);
	} catch (err) {
		throw applyTransform(err, [
			notify,
		]);
	}
};

export const register = async (credentials) => {
	const url = '/signup';
	const options = applyTransform(credentials, [
		camelToSnake(),
	]);

	try {
		await instance.post(`${url}?generate_device=true`, options);
		return await login({
			username: credentials.username,
			password: credentials.password,
			domain: credentials.domain,
		});
	} catch (err) {
		throw applyTransform(err, [
			notify,
		]);
	}
};

const checkSessionByToken = async () => {
	const url = '/userinfo';

	const token = localStorage.getItem('access-token');

	try {
		await instance.get(url, {
			silent: true,
		});
		return postToken();
	} catch (err) {
		if (localStorage.getItem('access-token') === token) clearToken();
		throw applyTransform(err, [
			notify,
		]);
	}
};

const checkSessionByCookies = async () => {
	/* OAUTH CHECK, IF THIS USER IS AUTHENTICATED AND HAS COOKIES */
	const accessToken = localStorage.getItem('access-token');
	const { domain } = readStoredAuth();
	if (!accessToken && domain && domainValidator(domain)) {
		try {
			const response = await instance.get('/login', {
				params: {
					domain,
				},
				withCredentials: import.meta.env.DEV,
				silent: true,
			});
			const data = applyTransform(response.data, [
				snakeToCamel(),
			]);
			if (data?.accessToken) {
				localStorage.setItem('access-token', data.accessToken);
			}
		} catch (err) {}
	}
};

const checkCurrentSession = async () => {
	if (localStorage.getItem(LOGOUT_MARKER_KEY)) return;

	try {
		const token = localStorage.getItem('access-token');
		if (!token || token === 'undefined') {
			clearToken();
			console.info(
				'No valid access-token in localStorage present at checkCurrentSession',
			);
		}

		await checkSessionByCookies();

		// @author @Lera24
		// Don't show notification for unauthorized user during first load app
		const currentToken = localStorage.getItem('access-token');
		if (!currentToken) return;

		const accessToken = await checkSessionByToken();
		return accessToken;
	} catch (err) {
		throw applyTransform(err, [
			notify,
		]);
	}
};

const clearToken = () => {
	localStorage.removeItem('access-token');
};

const postToken = () => {
	const accessToken = localStorage.getItem('access-token');
	return accessToken;
};

const checkDomainExistence = async (domain) => {
	try {
		if (!domainValidator(domain)) throw new Error('Invalid domain');
		const response = await instance.get('/login', {
			params: {
				domain,
			},
			withCredentials: import.meta.env.DEV,
		});
		const data = applyTransform(response.data, [
			snakeToCamel(),
		]);
		if (data?.accessToken) {
			localStorage.setItem('access-token', data.accessToken);
		}
		return data;
	} catch (err) {
		throw applyTransform(err, [
			notify,
		]);
	}
};

const AuthAPI = {
	login,
	login2fa,
	register,
	changePassword,
	getPasswordSettings,
	generatePassword,
	checkCurrentSession,
	checkDomainExistence,
};

export default AuthAPI;
