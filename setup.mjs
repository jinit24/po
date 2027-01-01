import { writeFileSync } from 'node:fs';
import { agentConfig } from './agent.mjs';
import { config, isId, bolna } from './bolna.mjs';
try {
  const settings=config();
  const flag=process.argv[2];
  if (process.argv.length>3 || (flag && !['--alternate','--realtime'].includes(flag)))
    throw Error('Use node setup.mjs with either --alternate or --realtime, or no flag.');
  const [speaker,existing,file]=flag==='--realtime' ? ['Marin',settings.realtime,'.realtime-id'] :
    flag==='--alternate' ? ['Kavya',settings.alt,'.alternate-id'] : ['Priya',settings.id,'.agent-id'];
  if (existing) throw Error('An agent ID is already configured. No new agent created.');
  const body=agentConfig(settings.provider,speaker);
  const data=await bolna(settings.key,'/v3/agent',body);
  if (!isId(data.agent_id)) throw Error('Check the Bolna dashboard for the agent ID before retrying.');
  console.log('Created one Bolna agent. ID:',data.agent_id);
  writeFileSync(file,data.agent_id+'\n',{flag:'wx',mode:0o600});
  console.log('Saved to '+file+'. No call placed. Start with node app.mjs');
} catch(e) {
  console.error(e.message);
  process.exitCode=1;
}
