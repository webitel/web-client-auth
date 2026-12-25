import querystring from 'node:querystring';
import { createTestingPinia } from '@pinia/testing';
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import TheApp from '../the-app.vue';

vi.mock('node:querystring', () => ({
	default: {
		parse: vi.fn(() => {
			throw new URIError('URI malformed');
		}),
	},
}));

vi.mock('vue-i18n', () => ({
	useI18n: () => ({
		locale: {
			value: 'en',
		},
		fallbackLocale: {
			value: 'en',
		},
	}),
}));

vi.mock('../api/auth/auth', () => ({
	default: {
		checkCurrentSession: vi.fn(() => Promise.resolve(undefined)),
	},
}));

describe('TheApp', () => {
	it('shows the page when the query string cannot be parsed', async () => {
		const wrapper = mount(TheApp, {
			global: {
				plugins: [
					createTestingPinia({
						stubActions: false,
					}),
				],
				provide: {
					$eventBus: {
						$emit: vi.fn(),
					},
				},
				stubs: {
					RouterView: {
						template: '<div class="stub-router-view" />',
					},
				},
			},
		});
		await flushPromises();

		expect(querystring.parse).toHaveBeenCalled();
		expect(wrapper.find('.stub-router-view').exists()).toBe(true);
	});
});
