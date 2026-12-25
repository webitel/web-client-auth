import { beforeEach, describe, expect, it, vi } from 'vitest';

import instance from '../instance';

vi.mock('@webitel/api-services/api/defaults', () => ({
	getDefaultInstance: () => ({
		defaults: {
			headers: {},
		},
		interceptors: {
			response: {
				use: vi.fn(),
				eject: vi.fn(),
			},
		},
	}),
}));

const rejected = vi
	.mocked(instance.interceptors.response.use)
	.mock.calls.at(-1)?.[1];

const unauthorized = (token: string) => ({
	config: {
		headers: {
			'X-Webitel-Access': token,
		},
	},
	response: {
		status: 401,
		data: {},
	},
});

describe('api instance 401 handling', () => {
	beforeEach(() => {
		localStorage.setItem('access-token', 'current');
	});

	it('removes the token the request was sent with', async () => {
		await expect(rejected?.(unauthorized('current'))).rejects.toBeDefined();

		expect(localStorage.getItem('access-token')).toBeNull();
	});

	it('keeps a newer token when a request with an older one fails', async () => {
		await expect(rejected?.(unauthorized('older'))).rejects.toBeDefined();

		expect(localStorage.getItem('access-token')).toBe('current');
	});
});
