import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    define: {
      __ANTHROPIC_API_KEY__: JSON.stringify(env.ANTHROPIC_API_KEY || '')
    }
  };
});
