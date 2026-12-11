# Ask My Docs

Chunking, MiniLM embeddings, BM25, hybrid ranking, an embedding map (PCA) and extractive question answering with DistilBERT. 6 tests on the retrieval maths.

**Live demo:** https://hafiz-aqib-akhtar.netlify.app/ai/semantic-search/

![Screenshot](screenshot.png)

## Agent as a service

Every project in this set exposes itself as an agent. A goal such as "Triage the inbox then show urgent billing messages" is split into steps, each step is routed to one of the project's tools, and the page shows the plan and every observation. Other pages on the same origin can call it with JSON-RPC 2.0 over `postMessage` (`agent.describe`, `agent.run`, `agent.call`). The runtime is `agent-sdk.js`, shared by all five projects.

![Agent trace](agent.png)

## Features

- Hybrid BM25 + embeddings
- PCA embedding map
- Answers with sources

## How it works

Model: Xenova/all-MiniLM-L6-v2 and distilbert-base-cased-distilled-squad. Models are pretrained and used as they are; none were trained for this project. The first visit downloads them from Hugging Face and the browser caches them. Nothing you type or upload leaves your device.

## Run it

```
npx serve .
node --test ir.test.mjs
```

## Honest notes

Built with AI-assisted development. Results can be wrong; this is a demonstration, not a production system.
