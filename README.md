# Blanket Run

Blanket Run is a local-first winter donation and delivery management prototype. It connects collection centres, shelters, volunteers and administrators in a role-based web application.

## Architecture

- **Frontend:** React, Vite, state-based role navigation, Lucide icons
- **Local backend:** Express REST API
- **Local persistence:** JSON file (`backend/data.json`)
- **AWS-ready design:** API base URL and server configuration are environment-driven
- **AWS deployment:** Amplify/Cognito/API Gateway/Lambda/DynamoDB/S3/SNS can replace or wrap the local API. This prototype does not claim those services are deployed.

## Project structure

```text
Blanket-Run/
├── frontend/
│   ├── src/App.jsx
│   ├── src/App.css
│   └── src/index.css
├── backend/
│   ├── server.js
│   ├── test-api.js
│   └── data.json
├── .env.example
└── README.md
```

## Prerequisites

- Node.js 20 or newer
- npm 10 or newer

## Installation

```powershell
cd "F:\Blanket - Run\Blanket-Run\backend"
npm install

cd "..\frontend"
npm install
```

## Run locally

Start the backend:

```powershell
cd "F:\Blanket - Run\Blanket-Run\backend"
npm run dev
```

Start the frontend in a second terminal:

```powershell
cd "F:\Blanket - Run\Blanket-Run\frontend"
npm run dev
```

Open the Vite URL shown in the terminal. Choose a demo role from **Sign in**. The volunteer demo offers Arun Kumar and Priya Sharma; both use the same local API, inventory and assignments.

API health: `http://localhost:4000/api/health`

## Environment variables

Backend:

- `PORT`: Express port (default `4000`)
- `DATA_FILE`: JSON persistence file (default `backend/data.json`)

Frontend:

- `VITE_API_URL`: REST API base URL (default `http://localhost:4000/api`)

Copy `.env.example` and use a project-specific environment configuration where needed.

## Local workflow

1. Sign in as Shelter and create an urgent blanket request.
2. Generate matches to reserve the required stock.
3. Sign in as Volunteer, open available tasks and claim a pickup.
4. Update the claimed assignment through Picked Up and In Transit.
5. Mark it Delivered.
6. Sign in as Shelter and confirm receipt.
7. Review changed inventory and audit activity in the Admin dashboard.

## Delivery statuses

- **Available:** Matched pickup awaiting a volunteer.
- **Claimed:** A volunteer accepted the task; items have not yet been collected.
- **Picked Up:** The volunteer collected the items from the centre.
- **In Transit:** The volunteer is transporting the items to the shelter.
- **Delivered:** The volunteer marked the handoff complete; shelter receipt confirmation is tracked separately.

## Matching and inventory

Matching filters donations by category and available stock, then scores candidates using:

- Availability weight
- Urgency weight
- Proximity by coordinates

The request receives partial fulfilment if no centre can satisfy the full quantity. Matching moves quantity from `available` to `reserved`; claiming moves it to `claimed`; delivery moves it to `delivered`.

Inventory rollups are derived from donation records: donated totals sum `quantity`; the available, reserved, claimed and delivered totals sum those fields separately. Each donation must reconcile as `quantity = available + reserved + claimed + delivered`. Collection-centre totals and category breakdowns are scoped to that centre; Shelter, Volunteer and Admin network summaries cover all centres. The API returns both scopes from the same calculation, and the dashboard labels them to avoid comparing centre stock with network-wide stock.

## Double-claim protection

The local API performs the assignment-status and reserved-stock checks, updates the assignment, stock and audit record in a synchronous transaction, then atomically replaces the persisted JSON snapshot. A second volunteer receives HTTP `409 Conflict` and an already-claimed message. For DynamoDB production use, use conditional `UpdateItem` expressions or a `TransactWriteItems` operation that compares the assignment status and available quantity.

## Tests

Run the API workflow test:

```powershell
cd "F:\Blanket - Run\Blanket-Run\backend"
npm test
```

It verifies both volunteer demo logins, inventory reconciliation across global and centre scopes, and inventory transitions through matching, claiming and delivery. It also races simultaneous claims for the same assignment: exactly one must succeed and the other must receive `409 Conflict`. All tests use isolated JSON data.

Run the frontend dashboard metric tests:

```powershell
cd "F:\Blanket - Run\Blanket-Run\frontend"
npm test
```

Frontend tests also cover role-specific sidebar destinations, centre-scoped pending pickups, and the legacy urgency fallback. Shelter request responses distinguish matched/reserved quantity from delivered and shelter-confirmed quantity; volunteer notification panels display only recorded transaction activity.

## AWS deployment outline

1. Host the frontend through AWS Amplify.
2. Create a Cognito user pool with admin, collection, shelter and volunteer groups.
3. Deploy the Express route handlers as Lambda functions or port the data operations to Lambda.
4. Replace JSON persistence with DynamoDB:
   - `BLANKET_RUN_TABLE` partition key `PK`, sort key `SK`
   - GSI for `GSI1PK/GSI1SK` availability and request queries
   - Conditional writes for assignment claim and inventory updates
5. Expose handlers through API Gateway.
6. Store evidence and photos in S3.
7. Set `VITE_API_URL` to the deployed API Gateway URL and configure Cognito environment values outside source control.
