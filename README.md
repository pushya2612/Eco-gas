
# 🌱 EcoGas – Clean Energy & Biowaste Management

### ♻️ Turning Biowaste into Clean Energy

**EcoGas** is a smart biowaste management platform designed to convert organic waste into valuable resources such as biogas and organic fertilizers. The platform connects households and waste contributors with a sustainable waste collection system while encouraging participation through a reward-based wallet system.

---

## 🌍 About the Project

Food waste and organic waste are major environmental challenges. EcoGas provides a digital solution to collect, manage and process organic waste efficiently.

Users can schedule waste collections, track their contributions, earn reward points and request withdrawals. Administrators manage collection requests, verify contributions, monitor production and manage products.

Our goal is to promote renewable energy, reduce waste and encourage a circular economy.

## ✨ Key Features

### 👤 User Module
- User registration and secure login
- Submit organic waste collection requests
- Select waste category and quantity
- Schedule collection date and time
- Track contribution history
- View earned reward points
- Manage wallet balance
- Request withdrawals through UPI
- Purchase biogas and organic fertilizers
- Track product orders
- Contact customer support

### 🛡️ Admin Module
- Admin dashboard
- Manage registered users
- View and verify waste submissions
- Approve or reject collection requests
- Manage waste collection records
- Monitor biogas and fertilizer production estimates
- Configure reward conversion rates
- Process withdrawal requests
- Manage product catalog and orders
- Respond to customer support messages

### 🌿 Sustainability Features
- Organic waste management
- Renewable biogas production
- Organic fertilizer generation
- Waste contribution monitoring
- Reward-based environmental participation

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, Vite |
| Programming | JavaScript |
| Styling | CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB |
| ODM | Mongoose |
| Authentication | Username/Password Authentication |
| Deployment | Render |
| Version Control | Git & GitHub |

## 🏗️ Project Architecture

```text
                 EcoGas Platform
                       |
          +------------+------------+
          |                         |
       Frontend                  Backend
       React.js                 Node.js
       Vite                     Express.js
          |                         |
          |                    REST API
          |                         |
          +------------+------------+
                       |
                    MongoDB
                       |
              Application Data
          +------------+------------+
          |            |            |
         Users       Waste        Orders
                    Records
```

## 📁 Project Structure

```text
EcoGas/
│
├── frontend/
│   ├── public/
│   ├── src/
│   ├── index.html
│   └── package.json
│
├── backend/
│   ├── server.js
│   ├── package.json
│   └── ...
│
└── README.md
```

## ⚙️ Installation and Setup

### Prerequisites

- Node.js
- npm
- MongoDB database
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/pushya2612/Eco-gas.git
```

### 2. Backend Setup

```bash
cd Eco-gas/backend
npm install
```

Configure the backend environment variables, including your MongoDB connection string.

Start the backend:

```bash
npm start
```

### 3. Frontend Setup

Open another terminal:

```bash
cd Eco-gas/frontend
npm install
npm run dev
```

### 4. Access the Application

Open the local Vite development URL displayed in your terminal, usually:

```text
http://localhost:5173
```

## 🔐 Environment Configuration

Configure the necessary environment variables in your backend and frontend environment files.

Example:

```env
MONGODB_URI=your_mongodb_connection_string
PORT=8000
CLIENT_URL=http://localhost:5173
```

Frontend:

```env
VITE_API_URL=http://localhost:8000/api
```

**Important:** Never commit real database credentials, passwords or secret API keys to GitHub.

## 🔄 Working Process

1. Users register and log in.
2. Users submit organic waste collection requests.
3. Administrators review and verify submissions.
4. Approved contributions are recorded.
5. Users receive reward points.
6. Waste can be processed into biogas and organic fertilizer.
7. Users can redeem eligible wallet balances.
8. Users can purchase available products through the platform.

## 🎯 Project Objectives

- Reduce organic waste disposal.
- Encourage waste segregation and collection.
- Promote renewable energy production.
- Support organic fertilizer utilization.
- Encourage community participation through rewards.
- Build a sustainable and circular waste management ecosystem.

## 🚀 Future Enhancements

- Real-time waste collection tracking.
- IoT-based smart waste monitoring.
- AI-powered waste classification.
- Biogas production analytics.
- Advanced environmental impact dashboard.
- Automated collection route optimization.

## 👨‍💻 Team

**Team Name: ECONOVA**

**Project:** EcoGas – Clean Energy & Biowaste Management

---

### 🌱 Our Vision

**"Waste is not the end. It is the beginning of a sustainable future."**

