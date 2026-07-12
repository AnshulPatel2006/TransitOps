# TransitOps

TransitOps is a transport operations platform built for an Odoo hackathon. It provides a centralized system to manage vehicles, drivers, trips, maintenance, fuel, expenses, and analytics while automatically enforcing transport business rules.

---

## Features

- Secure Authentication with Role-Based Access Control (RBAC)
- Dashboard with real-time fleet KPIs
- Vehicle Management
- Driver Management
- Trip Management
- Maintenance Management
- Fuel & Expense Tracking
- Reports & Analytics
- CSV Export

---

## Business Rules

TransitOps automatically enforces the following rules:

- Vehicle registration numbers must be unique.
- Vehicles under maintenance or retired cannot be dispatched.
- Drivers with expired licenses or suspended status cannot be assigned.
- A vehicle or driver already on a trip cannot be assigned again.
- Cargo weight cannot exceed vehicle capacity.
- Dispatching a trip automatically marks both the vehicle and driver as **On Trip**.
- Completing a trip automatically restores both to **Available**.
- Creating a maintenance record automatically moves the vehicle to **In Shop**.
- Reports and analytics update automatically after trips and expense entries.

---

## Workflow

1. Register a vehicle.
2. Register a driver.
3. Create a trip.
4. Validate driver and vehicle availability.
5. Validate cargo capacity.
6. Dispatch the trip.
7. Complete the trip.
8. Record fuel usage and expenses.
9. Schedule vehicle maintenance.
10. View updated dashboard and analytics.

---

## Tech Stack

### Frontend

- React
- TypeScript
- Tailwind CSS
- Framer Motion

### Backend

- Python
- Odoo
- PostgreSQL

---

## Project Structure

```text
TransitOps/
├── backend/          # Backend (Odoo modules and business logic)
├── frontend/         # React frontend
├── .claude/          # AI development configuration
├── .gitignore
├── README.md
└── start.ps1         # Starts frontend and backend
```

---

## Getting Started

### Clone the Repository

```bash
git clone https://github.com/<your-username>/TransitOps.git
cd TransitOps
```

### Start the Project

Windows (PowerShell)

```powershell
.\start.ps1
```

The startup script launches both the frontend and backend.

---

## Run Manually

### Backend

```bash
cd backend

# Install dependencies
pip install -r requirements.txt

# Start the backend
python app.py
```

### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

---

## User Roles

- Fleet Manager
- Dispatcher
- Safety Officer
- Financial Analyst

Each role has its own permissions enforced through Role-Based Access Control (RBAC).

---

## Repository

```bash
backend/      -> Backend application
frontend/     -> Frontend application
start.ps1     -> Starts the complete project
README.md     -> Project documentation
```

---

## Demo

The recommended demo flow is:

1. Login
2. Register a vehicle
3. Register a driver
4. Create and dispatch a trip
5. Complete the trip
6. Create a maintenance record
7. Add fuel and expenses
8. View updated analytics

---

## Built For

**TransitOps Smart Transport Operations Platform Hackathon**
