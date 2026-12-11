# Triage Studio

Categories defined by three example sentences each (no training), DistilBERT sentiment, explainable urgency, duplicate grouping, and a 25-message benchmark with a confusion matrix (84% on unseen messages). 6 tests.

**Live demo:** https://hafiz-aqib-akhtar.netlify.app/ai/smart-inbox/

![Screenshot](screenshot.png)

## Agent as a service

Every project in this set exposes itself as an agent. A goal such as "Triage the inbox then show urgent billing messages" is split into steps, each step is routed to one of the project's tools, and the page shows the plan and every observation. Other pages on the same origin can call it with JSON-RPC 2.0 over `postMessage` (`agent.describe`, `agent.run`, `agent.call`). The runtime is `agent-sdk.js`, shared by all five projects.

![Agent trace](agent.png)

## Features

- Built-in benchmark
- Confusion matrix
- CSV in and out

## How it works

Model: MiniLM embeddings and distilbert-sst2. Models are pretrained and used as they are; none were trained for this project. The first visit downloads them from Hugging Face and the browser caches them. Nothing you type or upload leaves your device.

## Run it

```
npx serve .
node --test triage.test.mjs
```

## Honest notes

Built with AI-assisted development. Results can be wrong; this is a demonstration, not a production system.
