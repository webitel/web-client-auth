export const readStoredAuth = (): {
	username?: string;
	domain?: string;
} => {
	try {
		return JSON.parse(localStorage.getItem('auth') ?? '{}') ?? {};
	} catch {
		return {};
	}
};
