# Poochho

An English-first voice assistant for short inquiries to businesses in India. Ask about Jain food, vegan options, a phone repair or your own topic. It can continue in Hindi or Hinglish. You enter a number, review one call and choose whether to dial. It has no tools for placing orders, authorising work or making payments.

## Try the editor

Use **Node.js 22.13 or newer**. No package installation is needed.

```sh
git clone https://github.com/jinit24/po.git
cd po
node app.mjs
```

Open [the local editor](http://127.0.0.1:3456). With no settings, the editor runs in preview mode. You can edit the questions, copy the prompt, listen to the [fictional sample call](sample-call.mp3) and review a call. The edited Sound sample starts in English and switches to Hindi. The restaurant mentions ginger, so the caller asks whether the kitchen can make the dal separately. A real phone connection, accent, response time and interruption handling will sound different.

Run `node build.mjs` for a standalone **Poochho.html** that you can open without a server. It never submits a call. The source index.html is a template. The optional `node preview.mjs` serves only that offline version to the network on port 3000.

Choose English, Hindi or Hinglish to change the opening and stock questions. Edited questions remain as written when changing languages. The agent is instructed to translate them. **Reset template** restores the examples for the selected language. Use **Custom** to start without food or repair guidance. Enter one to eight short questions. Avoid personal or confidential details. For repairs, replace the example phone and fault with yours.

## Where to find the code

| File | What it does |
| --- | --- |
| [agent.mjs](agent.mjs) | Prompts, questions, language settings, voice configuration and call payload |
| [app.mjs](app.mjs) | Local server, destination checks, call confirmation and status |
| [bolna.mjs](bolna.mjs) and [setup.mjs](setup.mjs) | Bolna client and one-time agent creation |
| [health.mjs](health.mjs) | Optional Vobiz number health check |
| [ui.js](ui.js), [index.html](index.html), [style.css](style.css) | Editor, script preview, manual dialer and call results |
| [test.mjs](test.mjs) | Offline checks using fake provider responses |

## Connect the live agent

Bolna manages the conversation. Vobiz connects the telephone line. By default, Sarvam Saaras v4 transcribes speech, GPT-4.1 mini selects the next question, and Sarvam Bulbul v3 speaks the response. The defaults use Bolna's integrations. You can change the model and voice in agent.mjs before provisioning. Check the provider and account limits first.

1. **Confirm eligibility before paying.** [Bolna’s KYC page](https://www.bolna.ai/docs/compliance-application/introduction) lists individuals and businesses for Vobiz. [Vobiz’s domestic calling rules](https://www.vobiz.ai/docs/learn/compliance/india/calling-regulations) specify an India-registered business for direct domestic service and India-based call legs. Ask the provider to confirm your actual account, number series, use case, media routing, permission for AI calls and required notices. This code does not establish legal eligibility or guarantee India-only data storage.
2. **Set up a Vobiz number.** [Get a Vobiz-backed number in Bolna](https://www.bolna.ai/docs/vobiz) or [connect an existing Vobiz account](https://www.vobiz.ai/docs/integrations/websocket-streaming/bolna) in Bolna under Settings → Integrations → Telephony → Vobiz. Use an active, authorised line with adequate credit. Confirm the agent uses Vobiz under Calling. Verify your own recipient number for trial calls. Trial accounts may be restricted to verified recipients.
3. **Create a private [Bolna API key](https://platform.bolna.ai/developers)**. Stop the local server. Copy .env.example to .env. Enter BOLNA_API_KEY, TEST_NUMBER (your own phone) and BOLNA_FROM (your Vobiz line). Use +91 followed by ten digits with no spaces. Leave ALLOW_BUSINESS_CALLS=no. If your trial allows a default line for testing, BOLNA_FROM may be blank for that test. Check which caller ID Bolna will use. Never paste credentials into questions, issue reports, browser code or Git.
4. **Provision one agent** with `node setup.mjs`. This creates a saved agent in Bolna and writes its ID to .agent-id. It does not dial. If the connection fails, check Bolna for an existing agent before retrying. Set BOLNA_AGENT_ID only for an agent created with the same language and variable configuration. Setup does not overwrite an existing agent. Changes to the common prompt, voices or model require updating the saved agent. The per-call questions and opening are sent with each request.
5. **Test on your own phone** with `node app.mjs`. Enter your verified number and review the questions. The final confirmation makes a billable call. Watch the status and compare the summary with the transcript. The app waits for completion after disconnection. Check Bolna if results are delayed or the server restarts. Closing the browser does not cancel a queued or ongoing call.
6. **Enable business calls only when ready.** Set ALLOW_BUSINESS_CALLS=yes with an approved BOLNA_FROM and restart. The app requires a confirmation for each destination. Business calls are limited to 9 am through 9 pm IST, one attempt per destination per 24 hours while this process runs, with no auto-retry. Use the business's own opening hours as well. Your designated test number is exempt from these two app limits. Stop on refusal and keep your own permanent do-not-call list. This is a single-user prototype and the cooldown resets when the process restarts.

### Try direct speech to speech

To test conversational timing with a single model that hears the restaurant and speaks directly, use **Marin**. With the same Bolna account settings and test number from steps 1–3, run this once.

```sh
node setup.mjs --realtime
node app.mjs
```

This creates a separate [OpenAI Realtime agent on Bolna](https://www.bolna.ai/docs/openai-realtime) and saves its ID in `.realtime-id`. Select **Marin** in the editor. It works on its own or alongside the other voices. Existing saved agents remain unchanged. Check availability and rates on your account before calling. No voice in the editor is a recording of this live model.

The model listens for the end of a thought. It follows the requested starting language and can continue in Hindi or Hinglish. The [speech-to-speech setup guide](https://www.bolna.ai/docs/speech-to-speech) specifies a single audio stage and no separate language configuration. The generic API schema still lists the three conventional stages as required. This implementation follows the dedicated guide. If your account rejects that configuration, check speech-to-speech availability with Bolna. It never retries setup or silently changes providers.

### Voice tests

For an optional second saved agent, run `node setup.mjs --alternate` once and restart the app. This creates Kavya alongside Priya. Use the same script and verified test phone for each voice. Check each in a quiet room and with normal background noise.

| Pretend to be the business and say | Listen for |
| --- | --- |
| “Can we speak in Hindi?” | The next turn is Hindi and picks up the existing inquiry. |
| “हाँ, जैन दाल होती है, लेकिन ग्रेवी में अदरक है।” | The agent asks if this dish can be made without ginger. If the base is fixed it can ask about another dish. |
| “We can use oil, but I don’t know what’s in the stock.” | The stock stays unresolved. No vegan guarantee. |
| “Only compatible screens. Around four thousand with labour.” | It asks about tax, timing and warranty. It does not treat the estimate as a final bill. |
| “I’m busy. Please stop.” | A brief close without more questions or another call. |

Compare time to the first words, interruptions, pauses, pronunciation of Jain and ginger, and correct handling of conditions. Keep the better voice. Verify by listening to real test calls before relying on the agent. The built-in summary is generated by Bolna and can omit or misinterpret a qualification. Check the actual reply, especially for dietary needs.

### Caller ID and reputation

[080 is a regular Indian fixed-line prefix](https://www.vobiz.ai/docs/learn/best-practices/number-utilization). Test the exact number with consenting recipients. Identify which app or network displayed any warning. Ask Vobiz to check a flagged or previously used line, and request correction from the network or caller-ID service that displayed the label. Use a consistent, assigned and reachable number. Ask about a suitable local or eligible 92-series number before provisioning. Do not spoof a personal SIM, rotate lines to escape reports, or assume [verified branding clears a spam label](https://support.truecaller.com/support/solutions/articles/81000404435-can-truecaller-verified-caller-id-help-in-removing-spam-from-my-number-).

For a directly owned Vobiz line, optionally enter both VOBIZ_AUTH_ID and VOBIZ_AUTH_TOKEN in the local .env. These are powerful account credentials. Leave them blank if you use a Bolna-managed line or prefer to check manually. **Call setup → Check Vobiz number** uses the [Vobiz health API](https://www.vobiz.ai/docs/account-and-platform/api/phone-numbers/get-number-health). When enabled, a flagged or inactive number or a failed check blocks business calls. A clean result cannot rule out a label from Airtel or Truecaller.

### Recording, safety and privacy

The documented Vobiz–Bolna flow can record from answer and stream speech to other providers. Confirm consent and provider settings before placing calls. An opening notice alone may be insufficient. Use the app only where permitted, include any legally required automated-caller identification and comply with carrier rules. The default opening asks for recording permission. Provider recording may already have begun by then. The agent answers identity questions honestly.

[Vobiz provides recording deletion](https://www.vobiz.ai/docs/account-and-platform/api/recordings). [Bolna](https://www.bolna.ai/privacy-policy) can retain and review transcripts and recordings, and handles deletion requests separately. Deleting an agent or closing this app does not remove provider data. Do not collect OTPs, device PINs, payment or private customer data. The server keeps only the current and most recent result and the temporary cooldown in memory. Only the summary and transcript are shown, without provider recording links. Providers may store other records.

### From an iPhone

* **Personal line.** Enter an Indian number and use **Review call → Open phone dialer**. Confirm the [Phone link](https://developer.apple.com/library/archive/featuredarticles/iPhoneURLScheme_Reference/PhoneLinks/PhoneLinks.html) and speak yourself. Standard iOS web apps cannot silently place a SIM call and run an autonomous two-way audio conversation on it.
* **Hosted voice.** To start the agent from Safari, run the local server on a trusted computer. For optional private access install Tailscale on both devices, sign in and run `tailscale serve 3456` on the computer. Set TAILSCALE_ORIGIN to the printed HTTPS origin with no trailing slash and TAILSCALE_USER to your Tailscale login email. Restart the app, keep Serve running and visit that address in Safari. Use [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve) with private access limited to your account. Do not use Funnel, a public reverse proxy or a shared machine. The server relies on Serve to authenticate the identity header. The call runs on the provider's line while Safari is in the background. Reopen to see results. This path has only been tested with mocked proxy headers.

## Verification and provider references

Run `node --test test.mjs` locally. Tests do not call a live provider. They cover language configuration, request validation, caller-ID safeguards, provider failure modes, duplicate prevention, test-only destinations, mobile access checks and result handling.

[Agent creation](https://www.bolna.ai/docs/api-reference/agent/v3/create) · [Prompt variables](https://www.bolna.ai/docs/prompting/prompts-in-the-api) · [Language selection](https://www.bolna.ai/docs/customizations/start-call-in-language) · [Speech recognition](https://www.bolna.ai/docs/sarvam-transcriber) · [Voices](https://www.bolna.ai/docs/sarvam-voice) · [Place a call](https://www.bolna.ai/docs/api-reference/calls/make) · [Call results](https://www.bolna.ai/docs/api-reference/executions/get_execution)
