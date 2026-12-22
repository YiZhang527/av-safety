# AV Safety Dashboard

A full-stack data platform for California DMV autonomous vehicle testing and collision data.

**Live dashboard:** https://av-safety.vercel.app

**API docs:** https://av-safety.onrender.com/docs

![Dashboard](docs/dashboard.png)

## Features

- Compares manufacturers by miles per disengagement, with a minimum-mileage filter
- Shows collision trends, driving mode, what each vehicle was doing, and collision types
- Refreshes all data with one command when the DMV publishes new reports

## Architecture

```
DMV data → Python pipeline → PostgreSQL (Supabase) → FastAPI (Render) → React (Vercel)
```

## Tech Stack

PostgreSQL, Python, FastAPI, React, TypeScript, Recharts, GitHub Actions
