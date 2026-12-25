import { afterEach, describe, expect, it } from 'vitest';

import { readStoredAuth } from '../readStoredAuth';

describe('readStoredAuth', () => {
	afterEach(() => {
		localStorage.clear();
	});

	it('returns the stored value', () => {
		localStorage.setItem('auth', '{"domain":"example.com"}');

		expect(readStoredAuth()).toEqual({
			domain: 'example.com',
		});
	});

	it.each([
		'{',
		'undefined',
		'null',
	])('returns an empty object for %s', (stored) => {
		localStorage.setItem('auth', stored);

		expect(readStoredAuth()).toEqual({});
	});
});
