# EcoGas

EcoGas is a React/Vite frontend backed by an Express API and MongoDB. The root Vite entry point uses the integrated frontend in `frontend/src`; the frontend can also be run directly from its own directory.

## Local development

1. Configure the backend environment:

   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```

   Set `MONGODB_URI`, a strong `JWT_SECRET`, and unique `ADMIN_USERNAME`, `ADMIN_PHONE`, and `ADMIN_PASSWORD` values in `backend\.env`. The configured admin account is created at startup when it does not exist. An existing account is only promoted when its password matches `ADMIN_PASSWORD`.

2. Start the backend in one terminal:

   ```powershell
   Set-Location backend
   npm install
   npm run dev
   ```

3. Configure and start the frontend in another terminal:

   ```powershell
   Copy-Item .env.example .env.local
   npm install
   npm run dev
   ```

   Set `VITE_API_URL` to the backend origin (for example `http://localhost:8000`) or to the API root ending in `/api`. The frontend adds `/api` when it is omitted.

For Vercel, configure `VITE_API_URL` as a build environment variable using the deployed backend origin, and set the backend's `CLIENT_URL` to the deployed frontend origin.

## Validation

```powershell
npm run lint
npm run build
Set-Location backend
npm test
```
