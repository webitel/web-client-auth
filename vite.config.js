// temporary: verifies the coverage report from reusable-workflows@v2 (do not merge)
import vue from '@vitejs/plugin-vue';
import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'path';
import { nodePolyfills } from 'vite-plugin-node-polyfills';

export default ({ mode }) => {
	const env = loadEnv(mode, process.cwd(), '');
	const isStagingEnv = env.VITE_STAGING_ENV === 'true';

	return defineConfig({
		base: '/app/auth',
		build: {
			sourcemap: isStagingEnv,
			minify: !isStagingEnv, // Disable minification for readable debugging
		},
		define: {
			'process.env': JSON.parse(
				JSON.stringify(env).replaceAll('VITE_', 'VUE_APP_'),
			),
		},
		server: {
			// host: true,  // uncomment me to enable localhost access by IP (including from other devices in the network)
		},
		css: {
			preprocessorOptions: {
				scss: {
					api: 'modern',
					additionalData: `@use "@/assets/css/main.scss" as *;`,
				},
			},
		},
		optimizeDeps: {
			include: [
				'clipboard-copy',
				'deep-equal',
				'deepmerge',
			],
		},
		resolve: {
			alias: {
				'@': resolve(__dirname, 'src'),
				lodash: 'lodash-es',
			},
		},
		plugins: [
			vue(),
			nodePolyfills({
				include: [
					'node:querystring',
					'querystring',
				],
			}),
		],
		test: {
			globals: true,
			coverage: {
				enabled: false,
				reporter: 'json',
				// without `include` Vitest only reports files imported by tests,
				// so untested files would be invisible instead of 0%
				include: [
					'src/**/*.{js,ts,vue}',
				],
				exclude: [
					'**/*.d.ts',
					'**/*.{test,spec,config}.*',
					'**/{__tests__,tests,test,e2e,gen,gen-wire,locale}/**',
				],
			},
			environment: 'happy-dom',
			setupFiles: [
				'./tests/config/config.js',
			],
			server: {
				deps: {
					inline: [
						/@webitel\/ui-sdk/,
						/@webitel\/api-services/,
					],
				},
			},
		},
	});
};
