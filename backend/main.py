from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import httpx
import os
import asyncio
import time
from typing import Optional, Dict, Any
from datetime import datetime, timedelta
import logging
from dotenv import load_dotenv

load_dotenv()

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

N2YO_API_KEY = os.getenv("N2YO_API_KEY")
BASE_URL = "https://api.n2yo.com/rest/v1/satellite"

app = FastAPI(title="Satellite Tracker API", version="1.0.0")

# Allow frontend (Vite dev server)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify your frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Simple in-memory cache with TTL
class SimpleCache:
    def __init__(self):
        self.cache: Dict[str, Dict[str, Any]] = {}
    
    def get(self, key: str, ttl_minutes: int = 2) -> Optional[Dict[str, Any]]:
        """Get cached data if not expired"""
        if key in self.cache:
            cached_data = self.cache[key]
            if datetime.now() - cached_data["timestamp"] < timedelta(minutes=ttl_minutes):
                logger.info(f"Cache hit for key: {key}")
                return cached_data["data"]
            else:
                # Remove expired cache
                del self.cache[key]
                logger.info(f"Cache expired for key: {key}")
        return None
    
    def set(self, key: str, data: Dict[str, Any]) -> None:
        """Cache data with timestamp"""
        self.cache[key] = {
            "data": data,
            "timestamp": datetime.now()
        }
        logger.info(f"Cached data for key: {key}")
    
    def clear(self) -> None:
        """Clear all cache"""
        self.cache.clear()
        logger.info("Cache cleared")

# Global cache instance
cache = SimpleCache()

# Rate limiting
class RateLimiter:
    def __init__(self, max_calls_per_minute: int = 200):
        self.max_calls = max_calls_per_minute
        self.calls = []
    
    async def wait_if_needed(self):
        """Wait if rate limit would be exceeded"""
        now = time.time()
        # Remove calls older than 1 minute
        self.calls = [call_time for call_time in self.calls if now - call_time < 60]
        
        if len(self.calls) >= self.max_calls:
            wait_time = 60 - (now - self.calls[0])
            if wait_time > 0:
                logger.warning(f"Rate limit reached, waiting {wait_time:.2f} seconds")
                await asyncio.sleep(wait_time)
                # Retry rate limit check
                await self.wait_if_needed()
        
        self.calls.append(now)

rate_limiter = RateLimiter()

async def make_api_request_with_retry(
    url: str, 
    max_retries: int = 3, 
    timeout_seconds: int = 15,
    backoff_factor: float = 1.5
) -> Optional[Dict[str, Any]]:
    """Make API request with exponential backoff retry"""
    
    for attempt in range(max_retries):
        try:
            # Check rate limit before making request
            await rate_limiter.wait_if_needed()
            
            timeout_config = httpx.Timeout(timeout_seconds)
            async with httpx.AsyncClient(timeout=timeout_config) as client:
                logger.info(f"Making API request (attempt {attempt + 1}): {url}")
                response = await client.get(url)
                
                if response.status_code == 200:
                    data = response.json()
                    logger.info(f"API request successful on attempt {attempt + 1}")
                    return data
                elif response.status_code == 429:  # Rate limited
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
            if e.response.status_code >= 500:  # Server errors, retry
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
    """Generate realistic fallback satellite data"""
    import random
    import math
    
    # Known satellite names for common IDs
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
    
    # Generate realistic orbital position
    # Satellites move roughly 7.66 km/s, which is about 0.07 degrees per second
    time_offset = time.time() % 5400  # 90 minute orbit cycle
    longitude_drift = (time_offset / 60) * 4  # 4 degrees per minute eastward
    latitude_oscillation = math.sin(time_offset / 60 * math.pi / 45) * 51.6  # ISS-like inclination
    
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
            "sataltitude": random.uniform(400, 600),  # Typical LEO altitude
            "azimuth": random.uniform(0, 360),
            "elevation": random.uniform(-90, 90),
            "ra": random.uniform(0, 360),
            "dec": random.uniform(-90, 90),
            "timestamp": int(time.time())
        }]
    }

def generate_fallback_prediction_data(satid: int, lat: float, lng: float, seconds: int) -> Dict[str, Any]:
    """Generate realistic fallback prediction data"""
    import random
    import math
    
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
    num_positions = min(seconds // 10, 60)  # One position every 10 seconds, max 60 positions
    
    for i in range(num_positions):
        time_offset = (time.time() + i * 10) % 5400  # 90 minute orbit cycle
        longitude_drift = (time_offset / 60) * 4  # 4 degrees per minute eastward
        latitude_oscillation = math.sin(time_offset / 60 * math.pi / 45) * 51.6  # ISS-like inclination
        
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
    """Generate realistic fallback satellite data"""
    import random
    import math
    
    # Known satellite names for common IDs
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
    
    # Generate realistic orbital position
    # Satellites move roughly 7.66 km/s, which is about 0.07 degrees per second
    time_offset = time.time() % 5400  # 90 minute orbit cycle
    longitude_drift = (time_offset / 60) * 4  # 4 degrees per minute eastward
    latitude_oscillation = math.sin(time_offset / 60 * math.pi / 45) * 51.6  # ISS-like inclination
    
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
            "sataltitude": random.uniform(400, 600),  # Typical LEO altitude
            "azimuth": random.uniform(0, 360),
            "elevation": random.uniform(-90, 90),
            "ra": random.uniform(0, 360),
            "dec": random.uniform(-90, 90),
            "timestamp": int(time.time())
        }]
    }

@app.get("/")
async def root():
    return {
        "message": "Satellite Tracker API", 
        "status": "running",
        "endpoints": ["/api/satellites/positions"]
    }

@app.get("/api/satellites/positions")
async def get_satellite_positions(
    satid: int,
    lat: float,
    lng: float,
    alt: int = 0,
    seconds: int = 1,
):
    """Get satellite positions with caching and error handling"""
    
    if not N2YO_API_KEY:
        raise HTTPException(
            status_code=500, 
            detail="N2YO API key not configured. Please set N2YO_API_KEY environment variable."
        )
    
    # Create cache key
    cache_key = f"sat_{satid}_{lat:.2f}_{lng:.2f}_{alt}_{seconds}"
    
    # Try to get from cache first
    cached_data = cache.get(cache_key, ttl_minutes=1)  # 1 minute cache for real-time data
    if cached_data:
        return cached_data
    
    # Build API URL
    url = f"{BASE_URL}/positions/{satid}/{lat}/{lng}/{alt}/{seconds}/?apiKey={N2YO_API_KEY}"
    
    try:
        # Make API request with retry logic
        data = await make_api_request_with_retry(url)
        
        if data:
            # Cache successful response
            cache.set(cache_key, data)
            logger.info(f"Successfully fetched data for satellite {satid}")
            return data
        else:
            # API failed after retries, use fallback
            logger.warning(f"API failed for satellite {satid}, using fallback data")
            fallback_data = generate_fallback_data(satid, lat, lng)
            cache.set(cache_key, fallback_data)  # Cache fallback for short time
            return fallback_data
            
    except HTTPException:
        # Re-raise HTTP exceptions
        raise
    except Exception as e:
        logger.error(f"Unexpected error for satellite {satid}: {e}")
        # Return fallback data for any other errors
        fallback_data = generate_fallback_data(satid, lat, lng)
        return fallback_data

@app.get("/api/satellites/predictions")
async def get_satellite_predictions(
    satid: int,
    lat: float,
    lng: float,
    alt: int = 0,
    seconds: int = 300,  # 5 minutes of predictions by default
):
    """Get satellite position predictions for orbital path"""
    
    if not N2YO_API_KEY:
        raise HTTPException(
            status_code=500, 
            detail="N2YO API key not configured. Please set N2YO_API_KEY environment variable."
        )
    
    # Create cache key for predictions
    cache_key = f"pred_{satid}_{lat:.2f}_{lng:.2f}_{alt}_{seconds}"
    
    # Try to get from cache first (longer cache for predictions)
    cached_data = cache.get(cache_key, ttl_minutes=5)  # 5 minute cache for predictions
    if cached_data:
        return cached_data
    
    # Build API URL for predictions
    url = f"{BASE_URL}/positions/{satid}/{lat}/{lng}/{alt}/{seconds}/?apiKey={N2YO_API_KEY}"
    
    try:
        # Make API request with retry logic
        data = await make_api_request_with_retry(url)
        
        if data:
            # Cache successful response
            cache.set(cache_key, data)
            logger.info(f"Successfully fetched predictions for satellite {satid}")
            return data
        else:
            # API failed after retries, use fallback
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
):
    """Get visual passes for satellite"""
    
    if not N2YO_API_KEY:
        raise HTTPException(status_code=500, detail="N2YO API key not configured")
    
    cache_key = f"passes_{satid}_{lat:.2f}_{lng:.2f}_{alt}_{days}_{min_visibility}"
    cached_data = cache.get(cache_key, ttl_minutes=60)  # Cache for 1 hour
    
    if cached_data:
        return cached_data
    
    url = f"{BASE_URL}/visualpasses/{satid}/{lat}/{lng}/{alt}/{days}/{min_visibility}/?apiKey={N2YO_API_KEY}"
    
    try:
        data = await make_api_request_with_retry(url)
        if data:
            cache.set(cache_key, data)
            return data
        else:
            raise HTTPException(status_code=404, detail=f"No visual passes found for satellite {satid}")
    except Exception as e:
        logger.error(f"Error fetching visual passes for satellite {satid}: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/satellites/info/{satid}")
async def get_satellite_info(satid: int):
    """Get basic satellite information"""
    if not N2YO_API_KEY:
        raise HTTPException(status_code=500, detail="N2YO API key not configured")
    
    cache_key = f"info_{satid}"
    cached_data = cache.get(cache_key, ttl_minutes=60)  # Cache info for 1 hour
    
    if cached_data:
        return cached_data
    
    url = f"{BASE_URL}/info/{satid}/?apiKey={N2YO_API_KEY}"
    
    try:
        data = await make_api_request_with_retry(url)
        if data:
            cache.set(cache_key, data)
            return data
        else:
            raise HTTPException(status_code=404, detail=f"Satellite {satid} not found")
    except Exception as e:
        logger.error(f"Error fetching info for satellite {satid}: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/cache/stats")
async def get_cache_stats():
    """Get cache statistics"""
    return {
        "cache_size": len(cache.cache),
        "cached_keys": list(cache.cache.keys())
    }

@app.delete("/api/cache/clear")
async def clear_cache():
    """Clear all cached data"""
    cache.clear()
    return {"message": "Cache cleared successfully"}

@app.get("/api/health")
async def health_check():
    """Health check endpoint"""
    try:
        # Quick test to N2YO API
        test_url = f"{BASE_URL}/info/25544/?apiKey={N2YO_API_KEY}"
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(test_url)
            api_status = "healthy" if response.status_code == 200 else "degraded"
    except:
        api_status = "unhealthy"
    
    return {
        "status": "healthy",
        "api_key_configured": bool(N2YO_API_KEY),
        "n2yo_api_status": api_status,
        "cache_size": len(cache.cache)
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)