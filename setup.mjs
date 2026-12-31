import { writeFileSync } from 'node:fs';
import { agentConfig } from './agent.mjs';
import { config, isId, bolna } from './bolna.mjs';
try {
  const settings=config();
  const alternate=process.argv[2]==='--alternate';
  if (alternate?settings.alt:settings.id) throw Error('An agent ID is already configured. No new agent created.');
  const body=agentConfig(settings.provider,alternate?'Kavya':'Priya');
  const data=await bolna(settings.key,'/v3/agent',body);
  if (!isId(data.agent_id)) throw Error('Check the Bolna dashboard for the agent ID before retrying.');
  console.log('Created one Bolna agent. ID:',data.agent_id);
  const file=alternate?'.alternate-id':'.agent-id';
  writeFileSync(file,data.agent_id+'\n',{flag:'wx',mode:0o600});
  console.log('Saved to '+file+'. No call placed. Start with node app.mjs');
} catch(e) {
  console.error(e.message);
  process.exitCode=1;
}
