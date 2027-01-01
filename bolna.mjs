import { existsSync, readFileSync } from 'node:fs';
export const isId = value => typeof value === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
export function config() {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const env=process.env;
  return {
    realtime: env.BOLNA_REALTIME_ID?.trim() || (existsSync('.realtime-id') ? readFileSync('.realtime-id','utf8').trim() : ''),
    vobizId: env.VOBIZ_AUTH_ID?.trim(),
    vobizToken: env.VOBIZ_AUTH_TOKEN?.trim(),
    alt: env.BOLNA_ALT_ID?.trim() || (existsSync('.alternate-id') ? readFileSync('.alternate-id','utf8').trim() : ''),
    key: env.BOLNA_API_KEY?.trim(),
    id: env.BOLNA_AGENT_ID?.trim() || (existsSync('.agent-id') ? readFileSync('.agent-id','utf8').trim() : ''),
    provider: env.BOLNA_PROVIDER?.trim() || 'vobiz',
    from: env.BOLNA_FROM?.trim() || '',
    test: env.TEST_NUMBER?.trim() || '',
    mobileOrigin: env.TAILSCALE_ORIGIN?.trim(),
    mobileUser: env.TAILSCALE_USER?.trim(),
    business: env.ALLOW_BUSINESS_CALLS==='yes'
  };
}
export async function bolna(key,path,body,request=fetch) {
  if (!key) throw Error('Set BOLNA_API_KEY in .env first.');
  let response;
  try {
    response = await request('https://api.bolna.ai'+path,{
      method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(16000),
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:body ? JSON.stringify(body) : undefined
    });
  } catch {
    throw Error('Bolna did not respond. Check the dashboard before trying again.');
  }
  if (!response.ok) {
    const help = {400:'Check the agent, phone setup and recipient verification.',
      401:'Check your API key and its expiry.',402:'Check your wallet balance.',
      403:'Check account permissions and number verification.',404:'Check the ID in your dashboard.',
      422:'Check the request fields and provider settings.',429:'Check call limits or number activation.'};
    throw Error('Bolna returned HTTP '+response.status+'. '+(help[response.status]??'Check your dashboard.'));
  }
  try { return await response.json(); }
  catch { throw Error('Unrecognised response. Check Bolna before trying again.'); }
}
