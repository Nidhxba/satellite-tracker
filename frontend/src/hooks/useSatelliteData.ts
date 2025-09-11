// src/hooks/useSatelliteData.ts
import { useState, useCallback } from "react";

export interface SatellitePosition {
  satid: number;
  satname: string;
  lat: number;
  lng: number;
  altitude?: number;
  azimuth?: number;
  elevation?: number;
  ra?: number;
  dec?: number;
}

interface SatelliteAPIResponse {
  positions: Array<{
    satlatitude: number;
    satlongitude: number;
    sataltitude: number;
    azimuth: number;
    elevation: number;
    ra: number;
    dec: number;
    timestamp: number;
  }>;
  info: {
    satid: number;
    satname: string;
  };
}

export const useSatelliteData = () => {
  const [satellites, setSatellites] = useState<SatellitePosition[]>([]);
  const [satellitePredictions, setSatellitePredictions] = useState<SatellitePosition[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  // Configuration
  const API_BASE_URL = process.env.NODE_ENV === 'development' 
    ? 'http://localhost:8000' 
    : ''; // Use same origin in production

  const fetchSatellitePositions = useCallback(async (
    satid: number,
    lat: number,
    lng: number,
    alt: number = 0,
    seconds: number = 1
  ) => {
    // Don't set loading for individual satellite requests to avoid UI flickering
    // when fetching multiple satellites
    const wasAlreadyLoading = isLoading;
    if (!wasAlreadyLoading) {
      setIsLoading(true);
    }
    
    // Clear previous errors when starting a new request
    setError(null);
    
    try {
      console.log(`Fetching satellite ${satid} from position: ${lat}, ${lng}`);
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout
      
      const response = await fetch(
        `${API_BASE_URL}/api/satellites/predictions?satid=${satid}&lat=${lat}&lng=${lng}&alt=${alt}&seconds=${seconds}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
          signal: controller.signal,
        }
      );

      clearTimeout(timeoutId);

      if (!response.ok) {
        if (response.status === 429) {
          throw new Error('Rate limited. Please wait a moment and try again.');
        } else if (response.status >= 500) {
          throw new Error('Server error. Using fallback data.');
        } else {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
      }

      const data: SatelliteAPIResponse = await response.json();
      console.log('API Response for satellite', satid, ':', data);

      const { positions, info } = data;

      if (positions && positions.length > 0) {
        const newSatellite: SatellitePosition = {
          satid: info.satid,
          satname: info.satname,
          lat: positions[0].satlatitude, // Use the first (most recent) position
          lng: positions[0].satlongitude,
          altitude: positions[0].sataltitude,
          azimuth: positions[0].azimuth,
          elevation: positions[0].elevation,
          ra: positions[0].ra,
          dec: positions[0].dec,
        };
        
        // Update satellites array - replace if exists, add if new
        setSatellites(prevSatellites => {
          const existingIndex = prevSatellites.findIndex(sat => sat.satid === satid);
          if (existingIndex >= 0) {
            // Only update if position has changed significantly to prevent unnecessary re-renders
            const existing = prevSatellites[existingIndex];
            const hasSignificantChange = 
              Math.abs(existing.lat - newSatellite.lat) > 0.01 ||
              Math.abs(existing.lng - newSatellite.lng) > 0.01;
            
            if (hasSignificantChange) {
              const updated = [...prevSatellites];
              updated[existingIndex] = newSatellite;
              return updated;
            }
            return prevSatellites; // No significant change, don't trigger re-render
          } else {
            // Add new satellite
            return [...prevSatellites, newSatellite];
          }
        });
        
        setLastUpdate(new Date());
        console.log('Updated satellite:', newSatellite);
      } else {
        throw new Error("No satellite position data found");
      }
    } catch (err: unknown) {
      console.error("API fetch failed for satellite", satid, ":", err);
      
      let errorMessage = "Unknown error occurred";
      if (err instanceof Error) {
        if (err.name === 'AbortError') {
          errorMessage = `Request timeout for satellite ${satid}`;
        } else {
          errorMessage = `Failed to fetch satellite ${satid}: ${err.message}`;
        }
      }
      
      // Only set error if it's not a timeout/network issue (backend handles fallbacks)
      if (!errorMessage.includes('timeout') && !errorMessage.includes('Server error')) {
        setError(errorMessage);
      }
      
      // Enhanced fallback data for development - more realistic movement
      const now = Date.now();
      const timeOffset = (now / 1000) % 5400; // 90 minute orbit
      const orbitProgress = timeOffset / 5400; // Progress through orbit (0-1)
      
      const fallbackSatellite: SatellitePosition = {
        satid: satid,
        satname: `SATELLITE-${satid}`,
        lat: Math.sin(orbitProgress * Math.PI * 2) * 51.6, // ISS-like inclination
        lng: (orbitProgress * 360 - 180) + (Math.random() - 0.5) * 10, // Eastward movement with some randomness
        altitude: 400 + Math.random() * 200, // Random altitude between 400-600km
        azimuth: Math.random() * 360,
        elevation: (Math.random() - 0.5) * 180,
        ra: Math.random() * 360,
        dec: (Math.random() - 0.5) * 180,
      };
      
      console.log('Using fallback data for satellite', satid, ':', fallbackSatellite);
      
      // Add fallback data
      setSatellites(prevSatellites => {
        const existingIndex = prevSatellites.findIndex(sat => sat.satid === satid);
        if (existingIndex >= 0) {
          const updated = [...prevSatellites];
          updated[existingIndex] = fallbackSatellite;
          return updated;
        } else {
          return [...prevSatellites, fallbackSatellite];
        }
      });
      
      setLastUpdate(new Date());
    } finally {
      if (!wasAlreadyLoading) {
        setIsLoading(false);
      }
    }
  }, [API_BASE_URL]); // Removed isLoading dependency to prevent callback recreation

  // Fetch satellite predictions for orbital path
  const fetchSatellitePredictions = useCallback(async (
    satid: number,
    lat: number,
    lng: number,
    alt: number = 0,
    seconds: number = 300 // 5 minutes of predictions
  ) => {
    try {
      console.log(`Fetching predictions for satellite ${satid}`);
      
      const response = await fetch(
        `${API_BASE_URL}/api/satellites/predictions?satid=${satid}&lat=${lat}&lng=${lng}&alt=${alt}&seconds=${seconds}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data: SatelliteAPIResponse = await response.json();
      console.log('Prediction API Response for satellite', satid, ':', data);

      const { positions, info } = data;

      if (positions && positions.length > 0) {
        const predictions: SatellitePosition[] = positions.map(pos => ({
          satid: info.satid,
          satname: info.satname,
          lat: pos.satlatitude,
          lng: pos.satlongitude,
          altitude: pos.sataltitude,
          azimuth: pos.azimuth,
          elevation: pos.elevation,
          ra: pos.ra,
          dec: pos.dec,
        }));
        
        setSatellitePredictions(predictions);
        console.log('Updated satellite predictions:', predictions.length, 'points');
        return predictions;
      }
    } catch (err: unknown) {
      console.error("Failed to fetch satellite predictions:", err);
      // Generate fallback predictions
      const fallbackPredictions: SatellitePosition[] = [];
      const numPoints = Math.floor(seconds / 10);
      
      for (let i = 0; i < numPoints; i++) {
        const timeOffset = i * 10;
        const orbitProgress = ((Date.now() / 1000 + timeOffset) % 5400) / 5400;
        
        fallbackPredictions.push({
          satid: satid,
          satname: `SATELLITE-${satid}`,
          lat: Math.sin(orbitProgress * Math.PI * 2) * 51.6,
          lng: (orbitProgress * 360 - 180) + (Math.random() - 0.5) * 5,
          altitude: 400 + Math.random() * 200,
          azimuth: Math.random() * 360,
          elevation: (Math.random() - 0.5) * 180,
          ra: Math.random() * 360,
          dec: (Math.random() - 0.5) * 180,
        });
      }
      
      setSatellitePredictions(fallbackPredictions);
      return fallbackPredictions;
    }
  }, [API_BASE_URL]);
  const fetchMultipleSatellites = useCallback(async (
    satelliteIds: number[],
    lat: number,
    lng: number,
    alt: number = 0,
    delayMs: number = 500
  ) => {
    setIsLoading(true);
    setError(null);
    
    try {
      console.log(`Fetching ${satelliteIds.length} satellites with ${delayMs}ms delay between requests`);
      
      for (let i = 0; i < satelliteIds.length; i++) {
        const satid = satelliteIds[i];
        
        // Add delay between requests to avoid rate limiting
        if (i > 0) {
          await new Promise(resolve => setTimeout(resolve, delayMs));
        }
        
        await fetchSatellitePositions(satid, lat, lng, alt, 1);
      }
      
      console.log(`Successfully fetched ${satelliteIds.length} satellites`);
    } catch (err: unknown) {
      console.error("Failed to fetch multiple satellites:", err);
      setError(`Failed to fetch multiple satellites: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setIsLoading(false);
    }
  }, [fetchSatellitePositions]);

  // Clear all satellite data
  const clearSatellites = useCallback(() => {
    setSatellites([]);
    setError(null);
    setLastUpdate(null);
  }, []);

  // Get satellite by ID
  const getSatelliteById = useCallback((satid: number) => {
    return satellites.find(sat => sat.satid === satid) || null;
  }, [satellites]);

  // Remove satellite by ID
  const removeSatellite = useCallback((satid: number) => {
    setSatellites(prev => prev.filter(sat => sat.satid !== satid));
  }, []);

  // Update satellite position manually (for real-time updates)
  const updateSatellitePosition = useCallback((satid: number, lat: number, lng: number) => {
    setSatellites(prev => {
      const index = prev.findIndex(sat => sat.satid === satid);
      if (index >= 0) {
        const updated = [...prev];
        updated[index] = { ...updated[index], lat, lng };
        return updated;
      }
      return prev;
    });
    setLastUpdate(new Date());
  }, []);

  // Refresh all existing satellites
  const refreshAllSatellites = useCallback(async (lat: number, lng: number, alt: number = 0) => {
    if (satellites.length === 0) return;
    
    const satelliteIds = satellites.map(sat => sat.satid);
    await fetchMultipleSatellites(satelliteIds, lat, lng, alt);
  }, [satellites, fetchMultipleSatellites]);

  // Fetch visual passes for satellite
  const fetchVisualPasses = useCallback(async (
    satid: number,
    lat: number,
    lng: number,
    alt: number = 0,
    days: number = 10,
    minVisibility: number = 300
  ) => {
    try {
      console.log(`Fetching visual passes for satellite ${satid}`);
      
      const response = await fetch(
        `${API_BASE_URL}/api/satellites/visual-passes?satid=${satid}&lat=${lat}&lng=${lng}&alt=${alt}&days=${days}&min_visibility=${minVisibility}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      console.log('Visual passes API Response for satellite', satid, ':', data);

      return data;
    } catch (err: unknown) {
      console.error("Failed to fetch visual passes:", err);
      return null;
    }
  }, [API_BASE_URL]);

  return {
    satellites,
    satellitePredictions,
    setSatellites,
    fetchSatellitePositions,
    fetchSatellitePredictions,
    fetchVisualPasses,
    fetchMultipleSatellites,
    clearSatellites,
    getSatelliteById,
    removeSatellite,
    updateSatellitePosition,
    refreshAllSatellites,
    isLoading,
    error,
    lastUpdate,
  };
};