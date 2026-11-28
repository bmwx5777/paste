# paste

A small self-hosted paste site. Paste text, links or code, hit **Save** and get your own short link (e.g. `/a9YqoXb66a`).

- No dependencies – just Node.js
- English / Russian UI, dark & light theme
- Copy, copy link, raw view, download
- Public or unlisted pastes, view counter, clickable links

## Run

```bash
node server.js
```

Then open http://localhost:3000 (on Windows you can also double-click `start.bat`).

Pastes are stored as JSON files in `data/`. Set `PORT` to use a different port.
