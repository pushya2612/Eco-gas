# EcoGas

EcoGas is a full-stack organic waste management, rewards wallet, biogas, and organic fertilizer platform built with React + Vite (`frontend/`) and Node.js + Express + MongoDB Atlas (`backend/`).

## Project Structure

- `frontend/` — React + Vite client application
- `backend/` — Express API server, Mongoose models, controllers, and middleware

## Local Development

### 1. Backend (`http://localhost:8000`)

```powershell
cd backend
npm install
npm run dev
```

Copy `backend/.env.example` to `backend/.env` and configure `MONGODB_URI`, `JWT_SECRET`, and admin credentials if not already set.

### 2. Frontend (`http://localhost:5173`)

```powershell
cd frontend
npm install
npm run dev
```

Copy `frontend/.env.example` to `frontend/.env` and ensure `VITE_API_URL=http://localhost:8000/api`.

## Validation

```powershell
cd frontend
npm run lint
npm run build

cd ..\backend
npm test
```
