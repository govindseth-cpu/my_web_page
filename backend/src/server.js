import { createApp } from './app.js';
import { env, getServiceStatus } from './config/env.js';

const app = createApp();

app.listen(env.port, () => {
  const status = getServiceStatus();
  console.log(`\nTaskPilot AI Backend listening on http://localhost:${env.port}`);
  console.log(`Health endpoint: http://localhost:${env.port}/api/health`);
  console.log(`Supabase configured: ${status.supabase}`);
  console.log(`Gemini configured: ${status.gemini}`);
  if (status.missing.length > 0) {
    console.warn(`Missing credentials: ${status.missing.join(' | ')}`);
  }
});

