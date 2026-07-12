# TransitOps

TransitOps is a transport operations platform built for an Odoo hackathon. It manages vehicles, drivers, trips, maintenance, fuel, expenses, and analytics while automatically enforcing business rules.

---

## Features

- Authentication with Role-Based Access Control (RBAC)
- Vehicle Management
- Driver Management
- Trip Management
- Maintenance Management
- Fuel & Expense Tracking
- Dashboard & Analytics
- CSV Export

---

## Business Rules

The system automatically:

- Prevents duplicate vehicle registrations
- Blocks retired or maintenance vehicles from dispatch
- Blocks drivers with expired licenses or suspended status
- Prevents assigning a vehicle or driver already on a trip
- Validates cargo weight against vehicle capacity
- Updates vehicle and driver status during trip lifecycle
- Calculates operational costs and fuel efficiency

---

## Workflow

1. Register a vehicle.
2. Register a driver.
3. Create a trip.
4. Validate vehicle capacity and driver eligibility.
5. Dispatch the trip.
6. Vehicle and driver become **On Trip**.
7. Complete the trip.
8. Record fuel usage and expenses.
9. Add maintenance records when required.
10. Dashboard and reports update automatically.

---

## Tech Stack

- Odoo
- Python
- PostgreSQL
- XML
- JavaScript
- HTML/CSS

---

## Project Structure

```
addons/
└── transit_ops/
    ├── models/
    ├── views/
    ├── security/
    ├── data/
    ├── static/
    └── __manifest__.py
```

---

## Running the Project

### Clone the repository

```bash
git clone https://github.com/your-username/transitops.git
cd transitops
```

### Start the application

If using the provided startup script:

```powershell
.\start.ps1
```

Or start manually according to your Odoo setup:

```bash
odoo-bin -c odoo.conf
```

Open:

```
http://localhost:8069
```

---

## Demo Accounts

Use the credentials configured in your local Odoo database.

Available roles include:

- Fleet Manager
- Dispatcher
- Safety Officer
- Financial Analyst

---

## Built For

TransitOps Smart Transport Operations Platform Hackathon
