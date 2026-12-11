# Vision Studio

YOLOS-tiny detection with an IoU tracker (ids, trails, expiry), per-class totals, confidence slider, privacy blur and PNG export. 5 tracker tests.

**Live demo:** https://hafiz-aqib-akhtar.netlify.app/ai/vision-detect/

![Screenshot](screenshot.png)

## Agent as a service

Every project in this set exposes itself as an agent. A goal such as "Triage the inbox then show urgent billing messages" is split into steps, each step is routed to one of the project's tools, and the page shows the plan and every observation. Other pages on the same origin can call it with JSON-RPC 2.0 over `postMessage` (`agent.describe`, `agent.run`, `agent.call`). The runtime is `agent-sdk.js`, shared by all five projects.

![Agent trace](agent.png)

## Features

- Live webcam tracking
- Privacy blur
- 5 tracker tests

## How it works

Model: Xenova/yolos-tiny. Models are pretrained and used as they are; none were trained for this project. The first visit downloads them from Hugging Face and the browser caches them. Nothing you type or upload leaves your device.

## Run it

```
npx serve .
node --test tracker.test.mjs
```

## Honest notes

Built with AI-assisted development. Results can be wrong; this is a demonstration, not a production system.
