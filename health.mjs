import { indianNumber } from './agent.mjs';
export async function health(settings, request=fetch) {
  const {vobizId:id, vobizToken:token, from}=settings;
  if (!id && !token) return {enabled:false};
  if (!id || !token || !from || indianNumber(from)!==from || !/^[A-Za-z0-9_-]+$/.test(id))
    throw Error('Check VOBIZ_AUTH_ID, VOBIZ_AUTH_TOKEN and BOLNA_FROM in .env.');
  const url='https://api.vobiz.ai/api/v1/account/'+encodeURIComponent(id)+'/numbers/'+encodeURIComponent(from)+'/health';
  let data;
  try {
    const res=await request(url,{headers:{'X-Auth-ID':id,'X-Auth-Token':token},
      signal:AbortSignal.timeout(8000),redirect:'error'});
    if (!res.ok) throw Error();
    data=await res.json();
  } catch {throw Error('Caller ID check failed. Verify Vobiz credentials and the number on your account.');}
  if (data?.e164!==from || typeof data.is_spam!=='boolean' || typeof data.status!=='string')
    throw Error('Vobiz did not return a usable status for your caller ID.');
  return {enabled:true,flagged:data.is_spam,active:data.status==='active'};
}
