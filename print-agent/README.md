# Coffee House Print Agent

The local print agent runs on the shop PC. It polls the web app for queued ESC/POS jobs and prints them to the RETSOL RTP-81 on the shop LAN, or to a USB-installed printer through the operating system driver.

## Install

```bash
cd print-agent
npm install
```

Create `print-agent/.env`:

```env
WEBAPP_URL=http://localhost:3000
AGENT_API_KEY=the-same-agent-api-key-as-the-web-app
AGENT_ID=shop-pc-1
POLL_INTERVAL_MS=3000
PRINTER_MODE=NETWORK
SYSTEM_PRINTER_NAME=RETSOL RTP-81
PRINTER_PORT=9100
```

For cloud deployments set `WEBAPP_URL` to the public HTTPS URL of the web app.

## Run

```bash
npm start
```

Install as a Windows service with `nssm` if you need it to start automatically:

```powershell
nssm install CoffeeHousePrintAgent "C:\Program Files\nodejs\node.exe" "C:\path\to\coffee-house\print-agent\index.mjs"
nssm start CoffeeHousePrintAgent
```

On Linux, use systemd with `ExecStart=/usr/bin/node /path/to/print-agent/index.mjs`.

## Modes

- `PRINTER_MODE=NETWORK` sends raw ESC/POS bytes to the printer IP supplied by the web app on TCP port 9100.
- `PRINTER_MODE=SYSTEM` sends raw bytes to the OS printer driver named in `SYSTEM_PRINTER_NAME`. This is the USB fallback on Windows and Linux.

Browser-mode jobs are intentionally skipped because the browser prints those receipts directly with `@page { size: 80mm auto; margin: 0 }`.
