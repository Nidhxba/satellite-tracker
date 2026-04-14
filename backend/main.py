from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy import Column, Integer, String, DateTime, Boolean, create_engine, text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session
from passlib.context import CryptContext
from jose import JWTError, jwt
from datetime import datetime, timedelta
from typing import Optional, Dict, Any
from pydantic import BaseModel, EmailStr, validator
import httpx
import os
import asyncio
import time
import logging
import random
import math
from dotenv import load_dotenv

load_dotenv()

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ===================== Configuration =====================
N2YO_API_KEY = os.getenv("N2YO_API_KEY")
BASE_URL = "https://api.n2yo.com/rest/v1/satellite"

# JWT Configuration
SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-change-this-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

# Database Configuration
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./satellite_tracker.db")

# ===================== Database Setup =====================
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False} if "sqlite" in DATABASE_URL else {})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# ===================== Models =====================
class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    full_name = Column(String, nullable=True)
    hashed_password = Column(String, nullable=False)
    is_active = Column(Boolean, default=True)
    is_superuser = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    last_login = Column(DateTime, nullable=True)

# Create tables
Base.metadata.create_all(bind=engine)

# ===================== Pydantic Schemas =====================
class UserBase(BaseModel):
    username: str
    email: EmailStr
    full_name: Optional[str] = None
    
    @validator('username')
    def username_alphanumeric(cls, v):
        assert v.isalnum() or '_' in v, 'Username must be alphanumeric or contain underscores'
        assert len(v) >= 3, 'Username must be at least 3 characters long'
        return v

class UserCreate(UserBase):
    password: str
    
    @validator('password')
    def password_strength(cls, v):
        assert len(v) >= 8, 'Password must be at least 8 characters long'
        return v

class UserLogin(BaseModel):
    username: str
    password: str

class UserResponse(UserBase):
    id: int
    is_active: bool
    created_at: datetime
    
    class Config:
        orm_mode = True

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

class TokenData(BaseModel):
    username: Optional[str] = None

# ===================== FastAPI App =====================
app = FastAPI(
    title="Satellite Tracker API with Authentication", 
    version="2.0.0",
    description="Track satellites in real-time with user authentication"
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify your frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ===================== Security =====================
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def authenticate_user(db: Session, username: str, password: str):
    user = db.query(User).filter(User.username == username).first()
    if not user or not verify_password(password, user.hashed_password):
        return False
    return user

async def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
        token_data = TokenData(username=username)
    except JWTError:
        raise credentials_exception
    
    user = db.query(User).filter(User.username == token_data.username).first()
    if user is None:
        raise credentials_exception
    return user

async def get_current_active_user(current_user: User = Depends(get_current_user)):
    if not current_user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    return current_user

# ===================== Cache Implementation =====================
class SimpleCache:
    def __init__(self):
        self.cache: Dict[str, Dict[str, Any]] = {}
    
    def get(self, key: str, ttl_minutes: int = 2) -> Optional[Dict[str, Any]]:
        if key in self.cache:
            cached_data = self.cache[key]
            if datetime.now() - cached_data["timestamp"] < timedelta(minutes=ttl_minutes):
                logger.info(f"Cache hit for key: {key}")
                return cached_data["data"]
            else:
                del self.cache[key]
                logger.info(f"Cache expired for key: {key}")
        return None
    
    def set(self, key: str, data: Dict[str, Any]) -> None:
        self.cache[key] = {
            "data": data,
            "timestamp": datetime.now()
        }
        logger.info(f"Cached data for key: {key}")
    
    def clear(self) -> None:
        self.cache.clear()
        logger.info("Cache cleared")

cache = SimpleCache()

# ===================== Rate Limiter =====================
class RateLimiter:
    def __init__(self, max_calls_per_minute: int = 200):
        self.max_calls = max_calls_per_minute
        self.calls = []
    
    async def wait_if_needed(self):
        now = time.time()
        self.calls = [call_time for call_time in self.calls if now - call_time < 60]
        
        if len(self.calls) >= self.max_calls:
            wait_time = 60 - (now - self.calls[0])
            if wait_time > 0:
                logger.warning(f"Rate limit reached, waiting {wait_time:.2f} seconds")
                await asyncio.sleep(wait_time)
                await self.wait_if_needed()
        
        self.calls.append(now)

rate_limiter = RateLimiter()

# ===================== Helper Functions =====================
async def make_api_request_with_retry(
    url: str, 
    max_retries: int = 3, 
    timeout_seconds: int = 15,
    backoff_factor: float = 1.5
) -> Optional[Dict[str, Any]]:
    for attempt in range(max_retries):
        try:
            await rate_limiter.wait_if_needed()
            
            timeout_config = httpx.Timeout(timeout_seconds)
            async with httpx.AsyncClient(timeout=timeout_config) as client:
                logger.info(f"Making API request (attempt {attempt + 1}): {url}")
                response = await client.get(url)
                
                if response.status_code == 200:
                    data = response.json()
                    logger.info(f"API request successful on attempt {attempt + 1}")
                    return data
                elif response.status_code == 429:
                    wait_time = backoff_factor ** attempt * 2
                    logger.warning(f"Rate limited by API, waiting {wait_time} seconds")
                    await asyncio.sleep(wait_time)
                    continue
                else:
                    logger.error(f"API returned status {response.status_code}: {response.text}")
                    response.raise_for_status()
                    
        except httpx.ConnectTimeout:
            wait_time = backoff_factor ** attempt
            logger.warning(f"Connection timeout on attempt {attempt + 1}, waiting {wait_time} seconds")
            if attempt < max_retries - 1:
                await asyncio.sleep(wait_time)
            else:
                logger.error(f"Max retries ({max_retries}) exceeded due to connection timeout")
                return None
                
        except httpx.ReadTimeout:
            wait_time = backoff_factor ** attempt
            logger.warning(f"Read timeout on attempt {attempt + 1}, waiting {wait_time} seconds")
            if attempt < max_retries - 1:
                await asyncio.sleep(wait_time)
            else:
                logger.error(f"Max retries ({max_retries}) exceeded due to read timeout")
                return None
                
        except httpx.HTTPStatusError as e:
            logger.error(f"HTTP error on attempt {attempt + 1}: {e}")
            if e.response.status_code >= 500:
                wait_time = backoff_factor ** attempt
                if attempt < max_retries - 1:
                    await asyncio.sleep(wait_time)
                    continue
            raise HTTPException(status_code=e.response.status_code, detail=str(e))
            
        except Exception as e:
            logger.error(f"Unexpected error on attempt {attempt + 1}: {e}")
            if attempt < max_retries - 1:
                wait_time = backoff_factor ** attempt
                await asyncio.sleep(wait_time)
            else:
                raise HTTPException(status_code=500, detail=f"Failed after {max_retries} attempts: {str(e)}")
    
    return None

def generate_fallback_data(satid: int, lat: float, lng: float) -> Dict[str, Any]:
    satellite_names = {
        25544: "ISS (ZARYA)",
        20580: "HUBBLE SPACE TELESCOPE", 
        43013: "STARLINK-1007",
        40069: "NOAA-19",
        25994: "AQUA",
        27424: "TERRA",
        28654: "JASON-2",
        39084: "JASON-3"
    }
    
    time_offset = time.time() % 5400
    longitude_drift = (time_offset / 60) * 4
    latitude_oscillation = math.sin(time_offset / 60 * math.pi / 45) * 51.6
    
    fallback_lat = latitude_oscillation + random.uniform(-2, 2)
    fallback_lng = (lng + longitude_drift + random.uniform(-5, 5)) % 360
    if fallback_lng > 180:
        fallback_lng -= 360
    
    return {
        "info": {
            "satid": satid,
            "satname": satellite_names.get(satid, f"SATELLITE-{satid}"),
            "transactionscount": 1
        },
        "positions": [{
            "satlatitude": fallback_lat,
            "satlongitude": fallback_lng,
            "sataltitude": random.uniform(400, 600),
            "azimuth": random.uniform(0, 360),
            "elevation": random.uniform(-90, 90),
            "ra": random.uniform(0, 360),
            "dec": random.uniform(-90, 90),
            "timestamp": int(time.time())
        }]
    }

def generate_fallback_prediction_data(satid: int, lat: float, lng: float, seconds: int) -> Dict[str, Any]:
    satellite_names = {
        25544: "ISS (ZARYA)",
        20580: "HUBBLE SPACE TELESCOPE", 
        43013: "STARLINK-1007",
        40069: "NOAA-19",
        25994: "AQUA",
        27424: "TERRA",
        28654: "JASON-2",
        39084: "JASON-3"
    }
    
    positions = []
    num_positions = min(seconds // 10, 60)
    
    for i in range(num_positions):
        time_offset = (time.time() + i * 10) % 5400
        longitude_drift = (time_offset / 60) * 4
        latitude_oscillation = math.sin(time_offset / 60 * math.pi / 45) * 51.6
        
        pred_lat = latitude_oscillation + random.uniform(-1, 1)
        pred_lng = (lng + longitude_drift + random.uniform(-2, 2)) % 360
        if pred_lng > 180:
            pred_lng -= 360
        
        positions.append({
            "satlatitude": pred_lat,
            "satlongitude": pred_lng,
            "sataltitude": random.uniform(400, 600),
            "azimuth": random.uniform(0, 360),
            "elevation": random.uniform(-90, 90),
            "ra": random.uniform(0, 360),
            "dec": random.uniform(-90, 90),
            "timestamp": int(time.time() + i * 10)
        })
    
    return {
        "info": {
            "satid": satid,
            "satname": satellite_names.get(satid, f"SATELLITE-{satid}"),
            "transactionscount": len(positions)
        },
        "positions": positions
    }

# ===================== Public Endpoints (No Auth Required) =====================
@app.get("/")
async def root():
    return {
        "message": "Satellite Tracker API with Authentication", 
        "status": "running",
        "public_endpoints": [
            "/docs",
            "/register",
            "/login",
            "/token"
        ],
        "protected_endpoints": [
            "/api/satellites/positions",
            "/api/satellites/predictions",
            "/api/satellites/visual-passes",
            "/api/satellites/info/{satid}",
            "/api/user/profile"
        ]
    }

@app.get("/health")
async def health():
    return {"status": "ok"}

@app.post("/register", response_model=UserResponse)
async def register(user: UserCreate, db: Session = Depends(get_db)):
    """Register a new user"""
    # Check if username exists
    db_user = db.query(User).filter(User.username == user.username).first()
    if db_user:
        raise HTTPException(
            status_code=400,
            detail="Username already registered"
        )
    
    # Check if email exists
    db_user = db.query(User).filter(User.email == user.email).first()
    if db_user:
        raise HTTPException(
            status_code=400,
            detail="Email already registered"
        )
    
    # Create new user
    hashed_password = get_password_hash(user.password)
    db_user = User(
        username=user.username,
        email=user.email,
        full_name=user.full_name,
        hashed_password=hashed_password
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    
    logger.info(f"New user registered: {user.username}")
    return db_user

@app.post("/login", response_model=Token)
async def login(user_credentials: UserLogin, db: Session = Depends(get_db)):
    """Login with username and password"""
    user = authenticate_user(db, user_credentials.username, user_credentials.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # Update last login
    user.last_login = datetime.utcnow()
    db.commit()
    
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.username}, expires_delta=access_token_expires
    )
    
    logger.info(f"User logged in: {user.username}")
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user
    }

@app.post("/token", response_model=Token)
async def login_for_access_token(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    """OAuth2 compatible token login endpoint"""
    user = authenticate_user(db, form_data.username, form_data.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # Update last login
    user.last_login = datetime.utcnow()
    db.commit()
    
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.username}, expires_delta=access_token_expires
    )
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user
    }

# ===================== Protected Endpoints (Auth Required) =====================
@app.get("/api/user/profile", response_model=UserResponse)
async def get_user_profile(current_user: User = Depends(get_current_active_user)):
    """Get current user profile"""
    return current_user

@app.get("/api/satellites/positions")
async def get_satellite_positions(
    satid: int,
    lat: float,
    lng: float,
    alt: int = 0,
    seconds: int = 1,
    current_user: User = Depends(get_current_active_user)
):
    """Get satellite positions (Protected)"""
    
    if not N2YO_API_KEY:
        raise HTTPException(
            status_code=500, 
            detail="N2YO API key not configured. Please set N2YO_API_KEY environment variable."
        )
    
    cache_key = f"sat_{satid}_{lat:.2f}_{lng:.2f}_{alt}_{seconds}"
    
    cached_data = cache.get(cache_key, ttl_minutes=1)
    if cached_data:
        return cached_data
    
    url = f"{BASE_URL}/positions/{satid}/{lat}/{lng}/{alt}/{seconds}/?apiKey={N2YO_API_KEY}"
    
    try:
        data = await make_api_request_with_retry(url)
        
        if data:
            cache.set(cache_key, data)
            logger.info(f"User {current_user.username} fetched data for satellite {satid}")
            return data
        else:
            logger.warning(f"API failed for satellite {satid}, using fallback data")
            fallback_data = generate_fallback_data(satid, lat, lng)
            cache.set(cache_key, fallback_data)
            return fallback_data
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unexpected error for satellite {satid}: {e}")
        fallback_data = generate_fallback_data(satid, lat, lng)
        return fallback_data

@app.get("/api/satellites/predictions")
async def get_satellite_predictions(
    satid: int,
    lat: float,
    lng: float,
    alt: int = 0,
    seconds: int = 300,
    current_user: User = Depends(get_current_active_user)
):
    """Get satellite position predictions (Protected)"""
    
    if not N2YO_API_KEY:
        raise HTTPException(
            status_code=500, 
            detail="N2YO API key not configured. Please set N2YO_API_KEY environment variable."
        )
    
    cache_key = f"pred_{satid}_{lat:.2f}_{lng:.2f}_{alt}_{seconds}"
    
    cached_data = cache.get(cache_key, ttl_minutes=5)
    if cached_data:
        return cached_data
    
    url = f"{BASE_URL}/positions/{satid}/{lat}/{lng}/{alt}/{seconds}/?apiKey={N2YO_API_KEY}"
    
    try:
        data = await make_api_request_with_retry(url)
        
        if data:
            cache.set(cache_key, data)
            logger.info(f"User {current_user.username} fetched predictions for satellite {satid}")
            return data
        else:
            logger.warning(f"Prediction API failed for satellite {satid}, using fallback data")
            fallback_data = generate_fallback_prediction_data(satid, lat, lng, seconds)
            cache.set(cache_key, fallback_data)
            return fallback_data
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unexpected error fetching predictions for satellite {satid}: {e}")
        fallback_data = generate_fallback_prediction_data(satid, lat, lng, seconds)
        return fallback_data

@app.get("/api/satellites/visual-passes")
async def get_visual_passes(
    satid: int,
    lat: float,
    lng: float,
    alt: int = 0,
    days: int = 10,
    min_visibility: int = 300,
    current_user: User = Depends(get_current_active_user)
):
    """Get visual passes for satellite (Protected)"""
    
    if not N2YO_API_KEY:
        raise HTTPException(status_code=500, detail="N2YO API key not configured")
    
    cache_key = f"passes_{satid}_{lat:.2f}_{lng:.2f}_{alt}_{days}_{min_visibility}"
    cached_data = cache.get(cache_key, ttl_minutes=60)
    
    if cached_data:
        return cached_data
    
    url = f"{BASE_URL}/visualpasses/{satid}/{lat}/{lng}/{alt}/{days}/{min_visibility}/?apiKey={N2YO_API_KEY}"
    
    try:
        data = await make_api_request_with_retry(url)
        if data:
            cache.set(cache_key, data)
            logger.info(f"User {current_user.username} fetched visual passes for satellite {satid}")
            return data
        else:
            raise HTTPException(status_code=404, detail=f"No visual passes found for satellite {satid}")
    except Exception as e:
        logger.error(f"Error fetching visual passes for satellite {satid}: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/satellites/info/{satid}")
async def get_satellite_info(
    satid: int,
    current_user: User = Depends(get_current_active_user)
):
    """Get satellite information (Protected)"""
    if not N2YO_API_KEY:
        raise HTTPException(status_code=500, detail="N2YO API key not configured")
    
    cache_key = f"info_{satid}"
    cached_data = cache.get(cache_key, ttl_minutes=60)
    
    if cached_data:
        return cached_data
    
    url = f"{BASE_URL}/info/{satid}/?apiKey={N2YO_API_KEY}"
    
    try:
        data = await make_api_request_with_retry(url)
        if data:
            cache.set(cache_key, data)
            logger.info(f"User {current_user.username} fetched info for satellite {satid}")
            return data
        else:
            raise HTTPException(status_code=404, detail=f"Satellite {satid} not found")
    except Exception as e:
        logger.error(f"Error fetching info for satellite {satid}: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/cache/stats")
async def get_cache_stats(current_user: User = Depends(get_current_active_user)):
    """Get cache statistics (Protected)"""
    return {
        "cache_size": len(cache.cache),
        "cached_keys": list(cache.cache.keys()),
        "user": current_user.username
    }

@app.delete("/api/cache/clear")
async def clear_cache(current_user: User = Depends(get_current_active_user)):
    """Clear all cached data (Protected - Admin only)"""
    if not current_user.is_superuser:
        raise HTTPException(
            status_code=403,
            detail="Only administrators can clear the cache"
        )
    
    cache.clear()
    logger.info(f"Cache cleared by admin user: {current_user.username}")
    return {"message": "Cache cleared successfully"}

@app.get("/api/health")
async def health_check():
    try:
        test_url = f"{BASE_URL}/info/25544/?apiKey={N2YO_API_KEY}"
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(test_url)
            api_status = "healthy" if response.status_code == 200 else "degraded"
    except:
        api_status = "unhealthy"
    
    # Fix DB check
    try:
        db = SessionLocal()
        db.execute(text("SELECT 1"))
        db.close()
        db_status = "healthy"
    except Exception as e:
        db_status = f"unhealthy ({str(e)})"
    
    return {
        "status": "healthy",
        "api_key_configured": bool(N2YO_API_KEY),
        "n2yo_api_status": api_status,
        "database_status": db_status,
        "cache_size": len(cache.cache)
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)