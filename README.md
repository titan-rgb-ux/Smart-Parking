<<<<<<< HEAD
# ParkFlow — Smart Parking Management System

A full-stack real-time smart parking management system with IoT sensor simulation.

## Tech Stack

| Layer    | Technology                          |
|----------|-------------------------------------|
| Frontend | React 18, Vite, Tailwind CSS, JSX   |
| Backend  | Node.js, Express.js, CommonJS → ESM |
| Database | PostgreSQL (pg driver)               |
| Realtime | Socket.IO                           |
| Charts   | Recharts                            |
| Routing  | Wouter                              |

## Project Structure

```
parkflow-js/
├── frontend/               # React + Vite JSX app
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx   # Live parking grid, stats, activity feed
│   │   │   ├── Manage.jsx      # Add/delete/update slots
│   │   │   ├── Analytics.jsx   # Charts and utilization trends
│   │   │   └── NotFound.jsx
│   │   ├── components/
│   │   │   ├── Layout.jsx      # Sidebar + mobile nav
│   │   │   └── ThemeProvider.jsx
│   │   ├── hooks/
│   │   │   └── useSocketSlots.js  # Socket.IO real-time hook
│   │   ├── lib/
│   │   │   ├── api.js          # Axios API calls
│   │   │   └── utils.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── package.json
│
└── backend/                # Node.js + Express API
    ├── src/
    │   ├── routes/
    │   │   ├── index.js
    │   │   ├── slots.js        # GET/POST/PUT/DELETE /api/slots
    │   │   ├── stats.js        # GET /api/stats
    │   │   ├── activity.js     # GET /api/activity
    │   │   ├── sensor.js       # POST /api/sensor-update
    │   │   └── health.js       # GET /api/healthz
    │   ├── services/
    │   │   └── sensorSimulator.js  # IoT simulation (random status every 6s)
    │   ├── lib/
    │   │   └── socket.js       # Socket.IO setup
    │   ├── db/
    │   │   └── index.js        # PostgreSQL pool
    │   ├── app.js
    │   └── index.js
    ├── db-setup.sql            # Database setup + seed data
    ├── .env.example
    └── package.json
```

## Quick Start

### 1. Set up the Database

```bash
# Create a PostgreSQL database
createdb parkflow

# Run the setup script
psql -d parkflow -f backend/db-setup.sql
```

### 2. Start the Backend

```bash
cd backend
npm install

# Copy and edit environment variables
cp .env.example .env
# Edit .env and set your DATABASE_URL

npm run dev
# Backend runs on http://localhost:5000
```

### 3. Start the Frontend

```bash
cd frontend
npm install
npm run dev
# Frontend runs on http://localhost:3000
```

Then open **http://localhost:3000** in your browser.

## API Endpoints

| Method | Path                | Description              |
|--------|---------------------|--------------------------|
| GET    | /api/healthz        | Health check             |
| GET    | /api/slots          | List all slots           |
| POST   | /api/slots          | Create a new slot        |
| GET    | /api/slots/:id      | Get slot by ID           |
| PUT    | /api/slots/:id      | Update slot status       |
| DELETE | /api/slots/:id      | Delete a slot            |
| GET    | /api/stats          | Get occupancy statistics |
| GET    | /api/activity       | Get activity log         |
| POST   | /api/sensor-update  | IoT sensor update        |

### IoT Sensor Update (Hardware Integration)

Send from ESP32 / Arduino / Raspberry Pi:

```http
POST /api/sensor-update
Content-Type: application/json

{
  "sensorId": "IR001",
  "slotNumber": "A-01",
  "status": "occupied"
}
```

## Socket.IO Events

| Event           | Direction       | Payload                    |
|-----------------|-----------------|----------------------------|
| `slot:update`   | Server → Client | Updated slot object        |
| `activity:new`  | Server → Client | New activity log entry     |

## Features

- Live parking grid (green = free, red = occupied)
- Real-time updates via Socket.IO
- IoT sensor simulation (status changes every 6 seconds)
- Statistics dashboard (total, free, occupied, utilization %)
- Activity feed with timestamps
- Filter by status + search by slot number
- Add / delete / manually toggle slots
- Occupancy trend charts (24h area chart)
- Slot distribution pie chart
- High-turnover slot leaderboard
- Dark / light mode toggle
- Mobile responsive design
=======
# Introduction 
TODO: Give a short introduction of your project. Let this section explain the objectives or the motivation behind this project. 

# Getting Started
TODO: Guide users through getting your code up and running on their own system. In this section you can talk about:
1.	Installation process
2.	Software dependencies
3.	Latest releases
4.	API references

# Build and Test
TODO: Describe and show how to build your code and run the tests. 

# Contribute
TODO: Explain how other users and developers can contribute to make your code better. 

If you want to learn more about creating good readme files then refer the following [guidelines](https://docs.microsoft.com/en-us/azure/devops/repos/git/create-a-readme?view=azure-devops). You can also seek inspiration from the below readme files:
- [ASP.NET Core](https://github.com/aspnet/Home)
- [Visual Studio Code](https://github.com/Microsoft/vscode)
- [Chakra Core](https://github.com/Microsoft/ChakraCore)
>>>>>>> 760094eb1d5ad2e07b1f7aecb00d682b26c8aa09
