import { LoginOptions } from '@webitel/ui-sdk/enums';
import { LOGOUT_MARKER_KEY } from '@webitel/ui-sdk/scripts';
import { defineStore, storeToRefs } from 'pinia';
import { ref } from 'vue';

import AuthAPI from '../api/auth/auth';
import { useAuthStore } from './auth';
import { useTfaStore } from './tfa';

export const useSsoStore = defineStore('sso', () => {
	const providers = ref([]);
	const loginOptions = ref<LoginOptions>(LoginOptions.LOCAL_PASSWORD_ONLY);

	const tfaStore = useTfaStore();
	const { enabledTfa } = storeToRefs(tfaStore);

	const authStore = useAuthStore();
	const { domain: authDomain } = storeToRefs(authStore);

	async function checkDomain(domain: string) {
		const {
			accessToken,
			providers: loginProviders,
			enabledTfa: enabledTfaValue,
			loginOptions: loginOptionsValue,
		} = await AuthAPI.checkDomainExistence(domain);

		if (accessToken) {
			await authStore.onAuthSuccess(accessToken);
			return true;
		}

		providers.value = loginProviders;
		enabledTfa.value = enabledTfaValue;
		loginOptions.value = loginOptionsValue;
		return false;
	}

	const executeOnlySsoProvider = () => executeProvider(providers.value[0].url);

	function executeProvider(url: string) {
		if (authDomain.value) {
			localStorage.setItem(
				'auth',
				JSON.stringify({
					domain: authDomain.value,
				}),
			);
		}
		const providerUrl = new URL(
			`${import.meta.env.VITE_API_URL}/login${url}`,
			window.location.href,
		);
		providerUrl.searchParams.set('redirect_uri', window.location.href);
		localStorage.removeItem(LOGOUT_MARKER_KEY);
		window.location.href = providerUrl.toString();
	}

	return {
		providers,
		loginOptions,

		checkDomain,
		executeProvider,
		executeOnlySsoProvider,
	};
});
