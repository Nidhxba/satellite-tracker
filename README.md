# 🛰️ Satellite Tracker

A full-stack web application for tracking satellites in real-time with user authentication, interactive maps, and predictive pass calculations.

![Python](https://img.shields.io/badge/Python-3.8+-blue.svg)
![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-green.svg)
![React](https://img.shields.io/badge/React-18+-61DAFB.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-3178C6.svg)
![License](https://img.shields.io/badge/License-MIT-yellow.svg)

## 🌟 Features

- **Real-time Satellite Tracking**: Monitor satellite positions with live updates
- **Interactive Map Visualization**: View satellites on an interactive map
- **Predictive Pass Calculations**: Get predictions for satellite visibility
- **User Authentication**: Secure JWT-based authentication system
- **Responsive Design**: Works on desktop and mobile devices
- **Caching System**: Optimized API calls with intelligent caching
- **Fallback Data**: Graceful degradation when API is unavailable

## 📋 Prerequisites

- Python 3.8 or higher
- Node.js 18+ and npm/bun
- N2YO API Key (free - see below)

## 🔑 API Keys Required

### 1. N2YO Satellite API (Required)

**Purpose**: Get real-time satellite position data and predictions

**How to get it**:
1. Visit [https://www.n2yo.com/register/](https://www.n2yo.com/register/)
2. Create a free account
3. Your API key will be available in your dashboard
4. Free tier: 3,000 requests/day

**Documentation**: [https://www.n2yo.com/api/](https://www.n2yo.com/api/)

### 2. Mapbox API (Optional)

**Purpose**: Interactive map visualization for satellite positions

**How to get it**:
1. Visit [https://www.mapbox.com/](https://www.mapbox.com/)
2. Sign up for a free account
3. Create a new access token in your dashboard
4. Free tier: 50,000 map loads/month

**Documentation**: [https://docs.mapbox.com/](https://docs.mapbox.com/)

## 🚀 Quick Start

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/satellite_tracker.git
cd satellite_tracker
```

### 2. Backend Setup

```bash
# Navigate to backend directory
cd backend

# Create virtual environment
python -m venv venv

# Activate virtual environment
# On Windows:
venv\Scripts\activate
# On macOS/Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Create .env file from example
cp .env.example .env

# Edit .env and add your N2YO API key
# N2YO_API_KEY=your_actual_api_key_here
# SECRET_KEY=your-secret-key-here
```

### 3. Frontend Setup

```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install
# or if using bun:
bun install

# Create .env.local file from example
cp .env.example .env.local

# Edit .env.local and configure if needed
# VITE_API_URL=http://localhost:8000
```

### 4. Run the Application

**Start Backend** (in one terminal):
```bash
cd backend
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

**Start Frontend** (in another terminal):
```bash
cd frontend
npm run dev
# or:
bun run dev
```

The application will be available at:
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:8000
- **API Documentation**: http://localhost:8000/docs

## 📁 Project Structure

```
satellite_tracker/
├── backend/
│   ├── main.py              # FastAPI application with all endpoints
│   ├── requirements.txt     # Python dependencies
│   ├── .env.example         # Environment variables template
│   └── satellite_tracker.db # SQLite database (auto-created)
├── frontend/
│   ├── src/                 # React source files
│   ├── public/              # Static assets
│   ├── package.json         # Node dependencies
│   └── .env.example         # Environment variables template
├── Procfile                 # Deployment configuration
└── README.md               # This file
```

## 🔐 API Endpoints

### Public Endpoints (No Authentication Required)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | API information |
| GET | `/health` | Health check |
| POST | `/register` | Register new user |
| POST | `/login` | Login with credentials |
| POST | `/token` | OAuth2 compatible token endpoint |

### Protected Endpoints (Authentication Required)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/user/profile` | Get current user profile |
| GET | `/api/satellites/positions` | Get satellite positions |
| GET | `/api/satellites/predictions` | Get position predictions |
| GET | `/api/satellites/visual-passes` | Get visual pass times |
| GET | `/api/satellites/info/{satid}` | Get satellite information |
| GET | `/api/cache/stats` | Get cache statistics |
| DELETE | `/api/cache/clear` | Clear cache (admin only) |
| GET | `/api/health` | Extended health check |

### Example: Get Satellite Position

```bash
# First, get authentication token
curl -X POST "http://localhost:8000/login" \
  -H "Content-Type: application/json" \
  -d '{"username": "youruser", "password": "yourpassword"}'

# Then use the token to get satellite data
curl -X GET "http://localhost:8000/api/satellites/positions?satid=25544&lat=40.7128&lng=-74.0060" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

## 🛠️ Technology Stack

### Backend
- **FastAPI**: Modern, fast web framework for building APIs
- **SQLAlchemy**: SQL toolkit and ORM
- **JWT (python-jose)**: Token-based authentication
- **Passlib**: Password hashing and verification
- **httpx**: Async HTTP client
- **SQLite/PostgreSQL**: Database

### Frontend
- **React 18**: UI library
- **TypeScript**: Type-safe JavaScript
- **Vite**: Fast build tool
- **Tailwind CSS**: Utility-first CSS framework
- **shadcn/ui**: Beautiful UI components
- **React Query**: Data fetching and caching
- **Mapbox GL / react-map-gl**: Map visualization
- **React Router**: Client-side routing

## 🌐 Deployment

### Deploy to Heroku

```bash
# Install Heroku CLI
# Login to Heroku
heroku login

# Create app
heroku create your-app-name

# Add PostgreSQL (optional but recommended)
heroku addons:create heroku-postgresql:hobby-dev

# Set environment variables
heroku config:set N2YO_API_KEY=your_api_key
heroku config:set SECRET_KEY=your-secret-key

# Deploy
git push heroku main
```

### Deploy Backend Separately

```bash
# Using uvicorn in production
uvicorn main:app --host 0.0.0.0 --port 8000 --workers 4

# Or using gunicorn
gunicorn main:app -w 4 -k uvicorn.workers.UvicornWorker
```

### Deploy Frontend

```bash
# Build for production
npm run build

# Serve the dist folder with any static file server
# Example with nginx, Vercel, Netlify, etc.
```

## 📝 Environment Variables

### Backend (.env)

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `N2YO_API_KEY` | N2YO satellite API key | - | ✅ |
| `SECRET_KEY` | JWT secret key | your-secret-key-change-this | ✅ |
| `DATABASE_URL` | Database connection string | sqlite:///./satellite_tracker.db | ❌ |
| `ALLOWED_ORIGINS` | CORS allowed origins | * | ❌ |

### Frontend (.env.local)

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `VITE_API_URL` | Backend API URL | http://localhost:8000 | ❌ |
| `VITE_MAPBOX_TOKEN` | Mapbox API key | - | ❌ |

## 🧪 Development

### Run Tests

```bash
# Backend tests (if added)
cd backend
pytest

# Frontend tests
cd frontend
npm run test
```

### Code Quality

```bash
# Backend linting
cd backend
flake8 .

# Frontend linting
cd frontend
npm run lint
```

## 📊 Satellite IDs

Some popular satellites you can track:

| Satellite ID | Name | Description |
|--------------|------|-------------|
| 25544 | ISS (ZARYA) | International Space Station |
| 20580 | HUBBLE SPACE TELESCOPE | Hubble Space Telescope |
| 43013 | STARLINK-1007 | Starlink satellite |
| 40069 | NOAA-19 | Weather satellite |
| 25994 | AQUA | Earth observation satellite |
| 27424 | TERRA | Earth observation satellite |

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🙏 Acknowledgments

- [N2YO](https://www.n2yo.com/) for providing satellite tracking API
- [FastAPI](https://fastapi.tiangolo.com/) for the excellent framework
- [shadcn/ui](https://ui.shadcn.com/) for beautiful UI components
- [Mapbox](https://www.mapbox.com/) for map visualization

## 📧 Support

If you have any questions or issues, please open an issue on GitHub or contact the project maintainers.

---

Made with ❤️ for satellite enthusiasts everywhere
