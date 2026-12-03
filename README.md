# SmartMart 360 Frontend

React and Vite app for the customer storefront, staff administration, and point of sale.

## Run locally

1. Install Node.js 22 and run `npm ci`.
2. Start the [SmartMart 360 backend](https://github.com/anurag-anurag/martbackend)
   on port 4000. For a different local backend, copy `.env.example` to `.env`
   and set `API_PROXY_TARGET`.
3. Run `npm run dev`. Open http://127.0.0.1:5173 for the storefront or
   http://127.0.0.1:5173/admin/login for staff sign-in.

## Verify a build

Run `npm run lint` to check the source and `npm run build` to build into
`dist/`. Run `npm run preview` to preview the production build locally.
Use `npm run generate:models` to regenerate the sample 3D models.

## Host the frontend

Serve `dist/` over HTTPS, enable single-page app routing, and forward
`/api`, `/uploads`, and `/socket.io` to the backend through the same origin.
Allow WebSocket upgrades on the Socket.IO path and configure the frontend
origin in the backend's `APP_ORIGINS`.

For Cloudflare Pages with a Render backend, run `npm run build:pages`, use
`dist` as the output directory, and configure `RENDER_ORIGIN` as a Pages runtime
variable with the backend's HTTPS origin. To validate and zip the Pages build
for a manual upload, run `npm run pack:pages`.

Use the hosting environment for deployment configuration. Keep database
credentials and other secrets on the backend.
