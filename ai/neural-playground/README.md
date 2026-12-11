# Neural Lab

A neural network written from scratch (backpropagation, Adam, L2) with five datasets, a train/test split, live loss curves and weight export. 8 tests, including a numerical gradient check.

**Live demo:** https://hafiz-aqib-akhtar.netlify.app/ai/neural-playground/

![Screenshot](screenshot.png)

## Agent as a service

Every project in this set exposes itself as an agent. A goal such as "Triage the inbox then show urgent billing messages" is split into steps, each step is routed to one of the project's tools, and the page shows the plan and every observation. Other pages on the same origin can call it with JSON-RPC 2.0 over `postMessage` (`agent.describe`, `agent.run`, `agent.call`). The runtime is `agent-sdk.js`, shared by all five projects.

![Agent trace](agent.png)

## Features

- Backprop with Adam/SGD and L2
- 5 datasets, train/test split
- Gradient-checked, 8 tests

## How it works

Model: Pure JavaScript, no model download. Models are pretrained and used as they are; none were trained for this project (the network itself is written from scratch). The first visit downloads them from Hugging Face and the browser caches them. Nothing you type or upload leaves your device.

## Run it

```
npx serve .
node --test nn.test.mjs
```

## Honest notes

Built with AI-assisted development. Results can be wrong; this is a demonstration, not a production system.
