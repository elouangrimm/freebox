# FreeboxOS Test Client

A feature-rich test client for the Freebox OS API to authorize apps and test endpoints.

## Features

- App authentication flow implementation (App Token)
- HMAC-SHA1 session negotiation
- Secure LocalStorage for keeping auth context between refreshes
- Live endpoint testing (System info, connections, WiFi, file system, LAN)
- Realtime JSON console output for testing

## Usage

Since the Freebox API doesn't send Cross-Origin Resource Sharing (CORS) headers to web browsers, you must run the provided local proxy server to test it.

1. Ensure Node.js is installed.
2. Start the proxy server: `node server.js`
3. Hit [http://localhost:3000](http://localhost:3000) in your browser.
4. Type in an App ID and App Name. 
5. Click "Authorize App".

Deployed on [Vercel](https://vercel.com).

## Tech Stack

- Plain HTML5
- CSS3 (custom properties, no preprocessor)
- Vanilla JavaScript (ES6+)

## Design System

This project uses [Elouan's Design System](https://e5g.dev/css).

## License

MIT
