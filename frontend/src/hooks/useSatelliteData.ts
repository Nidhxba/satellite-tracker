// // src/hooks/useSatelliteData.ts
// import { useState, useCallback } from "react";
// import { useAuth } from "@/contexts/AuthContext";

// export interface SatellitePosition {
//   satid: number;
//   satname: string;
//   lat: number;
//   lng: number;
//   altitude?: number;
//   azimuth?: number;
//   elevation?: number;
//   ra?: number;
//   dec?: number;
// }

// interface SatelliteAPIResponse {
//   positions: Array<{
//     satlatitude: number;
//     satlongitude: number;
//     sataltitude: number;
//     azimuth: number;
//     elevation: number;
//     ra: number;
//     dec: number;
//     timestamp: number;
//   }>;
//   info: {
//     satid: number;
//     satname: string;
//   };
// }

// export const useSatelliteData = () => {
//   const { token } = useAuth();
//   const [satellites, setSatellites] = useState<SatellitePosition[]>([]);
//   const [satellitePredictions, setSatellitePredictions] = useState<SatellitePosition[]>([]);
//   const [isLoading, setIsLoading] = useState(false);
//   const [error, setError] = useState<string | null>(null);
//   const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

//   // Configuration
//   const API_BASE_URL = process.env.NODE_ENV === 'development'
//     ? 'http://localhost:8000'
//     : ''; // Use same origin in production

//   const fetchSatellitePositions = useCallback(async (
//     satid: number,
//     lat: number,
//     lng: number,
//     alt: number = 0,
//     seconds: number = 1
//   ) => {
//     // Don't set loading for individual satellite requests to avoid UI flickering
//     // when fetching multiple satellites
//     const wasAlreadyLoading = isLoading;
//     if (!wasAlreadyLoading) {
//       setIsLoading(true);
//     }
    
//     // Clear previous errors when starting a new request
//     setError(null);
    
//     try {
//       console.log(`Fetching satellite ${satid} from position: ${lat}, ${lng}`);
      
//       const controller = new AbortController();
//       const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout
      
//       const response = await fetch(
//         `${API_BASE_URL}/api/satellites/predictions?satid=${satid}&lat=${lat}&lng=${lng}&alt=${alt}&seconds=${seconds}`,
//         {
//           method: 'GET',
//           headers: {
//             'Content-Type': 'application/json',
//             'Authorization': `Bearer ${token}`,
//           },
//           signal: controller.signal,
//         }
//       );

//       clearTimeout(timeoutId);

//       if (!response.ok) {
//         if (response.status === 429) {
//           throw new Error('Rate limited. Please wait a moment and try again.');
//         } else if (response.status >= 500) {
//           throw new Error('Server error. Using fallback data.');
//         } else {
//           throw new Error(`HTTP error! status: ${response.status}`);
//         }
//       }

//       const data: SatelliteAPIResponse = await response.json();
//       console.log('API Response for satellite', satid, ':', data);

//       const { positions, info } = data;

//       if (positions && positions.length > 0) {
//         const newSatellite: SatellitePosition = {
//           satid: info.satid,
//           satname: info.satname,
//           lat: positions[0].satlatitude, // Use the first (most recent) position
//           lng: positions[0].satlongitude,
//           altitude: positions[0].sataltitude,
//           azimuth: positions[0].azimuth,
//           elevation: positions[0].elevation,
//           ra: positions[0].ra,
//           dec: positions[0].dec,
//         };
        
//         // Update satellites array - replace if exists, add if new
//         setSatellites(prevSatellites => {
//           const existingIndex = prevSatellites.findIndex(sat => sat.satid === satid);
//           if (existingIndex >= 0) {
//             // Only update if position has changed significantly to prevent unnecessary re-renders
//             const existing = prevSatellites[existingIndex];
//             const hasSignificantChange = 
//               Math.abs(existing.lat - newSatellite.lat) > 0.01 ||
//               Math.abs(existing.lng - newSatellite.lng) > 0.01;
            
//             if (hasSignificantChange) {
//               const updated = [...prevSatellites];
//               updated[existingIndex] = newSatellite;
//               return updated;
//             }
//             return prevSatellites; // No significant change, don't trigger re-render
//           } else {
//             // Add new satellite
//             return [...prevSatellites, newSatellite];
//           }
//         });
        
//         setLastUpdate(new Date());
//         console.log('Updated satellite:', newSatellite);
//       } else {
//         throw new Error("No satellite position data found");
//       }
//     } catch (err: unknown) {
//       console.error("API fetch failed for satellite", satid, ":", err);
      
//       let errorMessage = "Unknown error occurred";
//       if (err instanceof Error) {
//         if (err.name === 'AbortError') {
//           errorMessage = `Request timeout for satellite ${satid}`;
//         } else {
//           errorMessage = `Failed to fetch satellite ${satid}: ${err.message}`;
//         }
//       }
      
//       // Only set error if it's not a timeout/network issue (backend handles fallbacks)
//       if (!errorMessage.includes('timeout') && !errorMessage.includes('Server error')) {
//         setError(errorMessage);
//       }
      
//       // Enhanced fallback data for development - more realistic movement
//       const now = Date.now();
//       const timeOffset = (now / 1000) % 5400; // 90 minute orbit
//       const orbitProgress = timeOffset / 5400; // Progress through orbit (0-1)
      
//       const fallbackSatellite: SatellitePosition = {
//         satid: satid,
//         satname: `SATELLITE-${satid}`,
//         lat: Math.sin(orbitProgress * Math.PI * 2) * 51.6, // ISS-like inclination
//         lng: (orbitProgress * 360 - 180) + (Math.random() - 0.5) * 10, // Eastward movement with some randomness
//         altitude: 400 + Math.random() * 200, // Random altitude between 400-600km
//         azimuth: Math.random() * 360,
//         elevation: (Math.random() - 0.5) * 180,
//         ra: Math.random() * 360,
//         dec: (Math.random() - 0.5) * 180,
//       };
      
//       console.log('Using fallback data for satellite', satid, ':', fallbackSatellite);
      
//       // Add fallback data
//       setSatellites(prevSatellites => {
//         const existingIndex = prevSatellites.findIndex(sat => sat.satid === satid);
//         if (existingIndex >= 0) {
//           const updated = [...prevSatellites];
//           updated[existingIndex] = fallbackSatellite;
//           return updated;
//         } else {
//           return [...prevSatellites, fallbackSatellite];
//         }
//       });
      
//       setLastUpdate(new Date());
//     } finally {
//       if (!wasAlreadyLoading) {
//         setIsLoading(false);
//       }
//     }
//   }, [API_BASE_URL, token]); // Include token dependency

//   // Fetch satellite predictions for orbital path
//   const fetchSatellitePredictions = useCallback(async (
//     satid: number,
//     lat: number,
//     lng: number,
//     alt: number = 0,
//     seconds: number = 300 // 5 minutes of predictions
//   ) => {
//     try {
//       console.log(`Fetching predictions for satellite ${satid}`);

//       const response = await fetch(
//         `${API_BASE_URL}/api/satellites/predictions?satid=${satid}&lat=${lat}&lng=${lng}&alt=${alt}&seconds=${seconds}`,
//         {
//           method: 'GET',
//           headers: {
//             'Content-Type': 'application/json',
//             'Authorization': `Bearer ${token}`,
//           },
//         }
//       );

//       if (!response.ok) {
//         throw new Error(`HTTP error! status: ${response.status}`);
//       }

//       const data: SatelliteAPIResponse = await response.json();
//       console.log('Prediction API Response for satellite', satid, ':', data);

//       const { positions, info } = data;

//       if (positions && positions.length > 0) {
//         const predictions: SatellitePosition[] = positions.map(pos => ({
//           satid: info.satid,
//           satname: info.satname,
//           lat: pos.satlatitude,
//           lng: pos.satlongitude,
//           altitude: pos.sataltitude,
//           azimuth: pos.azimuth,
//           elevation: pos.elevation,
//           ra: pos.ra,
//           dec: pos.dec,
//         }));
        
//         setSatellitePredictions(predictions);
//         console.log('Updated satellite predictions:', predictions.length, 'points');
//         return predictions;
//       }
//     } catch (err: unknown) {
//       console.error("Failed to fetch satellite predictions:", err);
//       // Generate fallback predictions
//       const fallbackPredictions: SatellitePosition[] = [];
//       const numPoints = Math.floor(seconds / 10);
      
//       for (let i = 0; i < numPoints; i++) {
//         const timeOffset = i * 10;
//         const orbitProgress = ((Date.now() / 1000 + timeOffset) % 5400) / 5400;
        
//         fallbackPredictions.push({
//           satid: satid,
//           satname: `SATELLITE-${satid}`,
//           lat: Math.sin(orbitProgress * Math.PI * 2) * 51.6,
//           lng: (orbitProgress * 360 - 180) + (Math.random() - 0.5) * 5,
//           altitude: 400 + Math.random() * 200,
//           azimuth: Math.random() * 360,
//           elevation: (Math.random() - 0.5) * 180,
//           ra: Math.random() * 360,
//           dec: (Math.random() - 0.5) * 180,
//         });
//       }
      
//       setSatellitePredictions(fallbackPredictions);
//       return fallbackPredictions;
//     }
//   }, [API_BASE_URL, token]);
//   const fetchMultipleSatellites = useCallback(async (
//     satelliteIds: number[],
//     lat: number,
//     lng: number,
//     alt: number = 0,
//     delayMs: number = 500
//   ) => {
//     setIsLoading(true);
//     setError(null);
    
//     try {
//       console.log(`Fetching ${satelliteIds.length} satellites with ${delayMs}ms delay between requests`);
      
//       for (let i = 0; i < satelliteIds.length; i++) {
//         const satid = satelliteIds[i];
        
//         // Add delay between requests to avoid rate limiting
//         if (i > 0) {
//           await new Promise(resolve => setTimeout(resolve, delayMs));
//         }
        
//         await fetchSatellitePositions(satid, lat, lng, alt, 1);
//       }
      
//       console.log(`Successfully fetched ${satelliteIds.length} satellites`);
//     } catch (err: unknown) {
//       console.error("Failed to fetch multiple satellites:", err);
//       setError(`Failed to fetch multiple satellites: ${err instanceof Error ? err.message : 'Unknown error'}`);
//     } finally {
//       setIsLoading(false);
//     }
//   }, [fetchSatellitePositions]);

//   // Clear all satellite data
//   const clearSatellites = useCallback(() => {
//     setSatellites([]);
//     setError(null);
//     setLastUpdate(null);
//   }, []);

//   // Get satellite by ID
//   const getSatelliteById = useCallback((satid: number) => {
//     return satellites.find(sat => sat.satid === satid) || null;
//   }, [satellites]);

//   // Remove satellite by ID
//   const removeSatellite = useCallback((satid: number) => {
//     setSatellites(prev => prev.filter(sat => sat.satid !== satid));
//   }, []);

//   // Update satellite position manually (for real-time updates)
//   const updateSatellitePosition = useCallback((satid: number, lat: number, lng: number) => {
//     setSatellites(prev => {
//       const index = prev.findIndex(sat => sat.satid === satid);
//       if (index >= 0) {
//         const updated = [...prev];
//         updated[index] = { ...updated[index], lat, lng };
//         return updated;
//       }
//       return prev;
//     });
//     setLastUpdate(new Date());
//   }, []);

//   // Refresh all existing satellites
//   const refreshAllSatellites = useCallback(async (lat: number, lng: number, alt: number = 0) => {
//     if (satellites.length === 0) return;
    
//     const satelliteIds = satellites.map(sat => sat.satid);
//     await fetchMultipleSatellites(satelliteIds, lat, lng, alt);
//   }, [satellites, fetchMultipleSatellites]);

//   // Fetch visual passes for satellite
//   const fetchVisualPasses = useCallback(async (
//     satid: number,
//     lat: number,
//     lng: number,
//     alt: number = 0,
//     days: number = 10,
//     minVisibility: number = 300
//   ) => {
//     try {
//       console.log(`Fetching visual passes for satellite ${satid}`);

//       const response = await fetch(
//         `${API_BASE_URL}/api/satellites/visual-passes?satid=${satid}&lat=${lat}&lng=${lng}&alt=${alt}&days=${days}&min_visibility=${minVisibility}`,
//         {
//           method: 'GET',
//           headers: {
//             'Content-Type': 'application/json',
//             'Authorization': `Bearer ${token}`,
//           },
//         }
//       );

//       if (!response.ok) {
//         throw new Error(`HTTP error! status: ${response.status}`);
//       }

//       const data = await response.json();
//       console.log('Visual passes API Response for satellite', satid, ':', data);

//       return data;
//     } catch (err: unknown) {
//       console.error("Failed to fetch visual passes:", err);
//       return null;
//     }
//   }, [API_BASE_URL, token]);

//   return {
//     satellites,
//     satellitePredictions,
//     setSatellites,
//     fetchSatellitePositions,
//     fetchSatellitePredictions,
//     fetchVisualPasses,
//     fetchMultipleSatellites,
//     clearSatellites,
//     getSatelliteById,
//     removeSatellite,
//     updateSatellitePosition,
//     refreshAllSatellites,
//     isLoading,
//     error,
//     lastUpdate,
//   };
// };





// src/hooks/useSatelliteData.ts
import { useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";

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
  const { token, isAuthenticated } = useAuth(); // Make sure to get isAuthenticated too
  const [satellites, setSatellites] = useState<SatellitePosition[]>([]);
  const [satellitePredictions, setSatellitePredictions] = useState<SatellitePosition[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  // Configuration
  const API_BASE_URL = process.env.NODE_ENV === 'development'
    ? 'http://localhost:8000'
    : ''; // Use same origin in production

  // Helper function to create authenticated headers
  const getAuthHeaders = () => {
    if (!token) {
      throw new Error('No authentication token available');
    }
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    };
  };

  // Helper function to handle API responses
  const handleApiResponse = async (response: Response) => {
    if (!response.ok) {
      if (response.status === 401) {
        throw new Error('Authentication failed. Please log in again.');
      } else if (response.status === 429) {
        throw new Error('Rate limited. Please wait a moment and try again.');
      } else if (response.status >= 500) {
        throw new Error('Server error. Using fallback data.');
      } else {
        const errorText = await response.text().catch(() => 'Unknown error');
        throw new Error(`HTTP error! status: ${response.status}, message: ${errorText}`);
      }
    }
    return response.json();
  };

  const fetchSatellitePositions = useCallback(async (
    satid: number,
    lat: number,
    lng: number,
    alt: number = 0,
    seconds: number = 1
  ) => {
    // Check authentication first
    if (!isAuthenticated || !token) {
      setError('Please log in to access satellite data');
      return;
    }

    const wasAlreadyLoading = isLoading;
    if (!wasAlreadyLoading) {
      setIsLoading(true);
    }
    
    setError(null);
    
    try {
      console.log(`Fetching satellite ${satid} from position: ${lat}, ${lng}`);
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      
      const response = await fetch(
        `${API_BASE_URL}/api/satellites/positions?satid=${satid}&lat=${lat}&lng=${lng}&alt=${alt}&seconds=${seconds}`,
        {
          method: 'GET',
          headers: getAuthHeaders(),
          signal: controller.signal,
        }
      );

      clearTimeout(timeoutId);

      const data: SatelliteAPIResponse = await handleApiResponse(response);
      console.log('API Response for satellite', satid, ':', data);

      const { positions, info } = data;

      if (positions && positions.length > 0) {
        const newSatellite: SatellitePosition = {
          satid: info.satid,
          satname: info.satname,
          lat: positions[0].satlatitude,
          lng: positions[0].satlongitude,
          altitude: positions[0].sataltitude,
          azimuth: positions[0].azimuth,
          elevation: positions[0].elevation,
          ra: positions[0].ra,
          dec: positions[0].dec,
        };
        
        setSatellites(prevSatellites => {
          const existingIndex = prevSatellites.findIndex(sat => sat.satid === satid);
          if (existingIndex >= 0) {
            const existing = prevSatellites[existingIndex];
            const hasSignificantChange = 
              Math.abs(existing.lat - newSatellite.lat) > 0.01 ||
              Math.abs(existing.lng - newSatellite.lng) > 0.01;
            
            if (hasSignificantChange) {
              const updated = [...prevSatellites];
              updated[existingIndex] = newSatellite;
              return updated;
            }
            return prevSatellites;
          } else {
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
          errorMessage = err.message;
        }
      }
      
      // Set error for authentication issues
      if (errorMessage.includes('Authentication failed')) {
        setError(errorMessage);
        return; // Don't use fallback for auth errors
      }
      
      // Only set error if it's not a timeout/network issue
      if (!errorMessage.includes('timeout') && !errorMessage.includes('Server error')) {
        setError(errorMessage);
      }
      
      // Enhanced fallback data
      const now = Date.now();
      const timeOffset = (now / 1000) % 5400;
      const orbitProgress = timeOffset / 5400;
      
      const fallbackSatellite: SatellitePosition = {
        satid: satid,
        satname: `SATELLITE-${satid}`,
        lat: Math.sin(orbitProgress * Math.PI * 2) * 51.6,
        lng: (orbitProgress * 360 - 180) + (Math.random() - 0.5) * 10,
        altitude: 400 + Math.random() * 200,
        azimuth: Math.random() * 360,
        elevation: (Math.random() - 0.5) * 180,
        ra: Math.random() * 360,
        dec: (Math.random() - 0.5) * 180,
      };
      
      console.log('Using fallback data for satellite', satid, ':', fallbackSatellite);
      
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
  }, [API_BASE_URL, token, isAuthenticated, isLoading]);

  const fetchSatellitePredictions = useCallback(async (
    satid: number,
    lat: number,
    lng: number,
    alt: number = 0,
    seconds: number = 300
  ) => {
    if (!isAuthenticated || !token) {
      setError('Please log in to access satellite predictions');
      return [];
    }

    try {
      console.log(`Fetching predictions for satellite ${satid}`);

      const response = await fetch(
        `${API_BASE_URL}/api/satellites/predictions?satid=${satid}&lat=${lat}&lng=${lng}&alt=${alt}&seconds=${seconds}`,
        {
          method: 'GET',
          headers: getAuthHeaders(),
        }
      );

      const data: SatelliteAPIResponse = await handleApiResponse(response);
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
      return [];
    } catch (err: unknown) {
      console.error("Failed to fetch satellite predictions:", err);
      
      if (err instanceof Error && err.message.includes('Authentication failed')) {
        setError(err.message);
        return [];
      }
      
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
  }, [API_BASE_URL, token, isAuthenticated]);

  const fetchMultipleSatellites = useCallback(async (
    satelliteIds: number[],
    lat: number,
    lng: number,
    alt: number = 0,
    delayMs: number = 2000 // Increased delay to 2 seconds
  ) => {
    if (!isAuthenticated || !token) {
      setError('Please log in to access satellite data');
      return;
    }

    setIsLoading(true);
    setError(null);
    
    try {
      console.log(`Fetching ${satelliteIds.length} satellites with ${delayMs}ms delay between requests`);
      
      // Process satellites one by one to avoid resource exhaustion
      for (let i = 0; i < satelliteIds.length; i++) {
        const satid = satelliteIds[i];
        
        console.log(`Fetching satellite ${i + 1}/${satelliteIds.length}: ${satid}`);
        
        // Add delay before each request (including the first one)
        if (i > 0) {
          console.log(`Waiting ${delayMs}ms before next request...`);
          await new Promise(resolve => setTimeout(resolve, delayMs));
        }
        
        try {
          await fetchSatellitePositions(satid, lat, lng, alt, 1);
        } catch (err) {
          console.error(`Failed to fetch satellite ${satid}:`, err);
          // Continue with other satellites even if one fails
        }
      }
      
      console.log(`Completed fetching ${satelliteIds.length} satellites`);
    } catch (err: unknown) {
      console.error("Failed to fetch multiple satellites:", err);
      setError(`Failed to fetch multiple satellites: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setIsLoading(false);
    }
  }, [fetchSatellitePositions, isAuthenticated, token]);

  const fetchVisualPasses = useCallback(async (
    satid: number,
    lat: number,
    lng: number,
    alt: number = 0,
    days: number = 10,
    minVisibility: number = 300
  ) => {
    if (!isAuthenticated || !token) {
      console.log('No authentication available for visual passes');
      return null;
    }

    try {
      console.log(`Fetching visual passes for satellite ${satid}`);

      const response = await fetch(
        `${API_BASE_URL}/api/satellites/visual-passes?satid=${satid}&lat=${lat}&lng=${lng}&alt=${alt}&days=${days}&min_visibility=${minVisibility}`,
        {
          method: 'GET',
          headers: getAuthHeaders(),
        }
      );

      const data = await handleApiResponse(response);
      console.log('Visual passes API Response for satellite', satid, ':', data);

      return data;
    } catch (err: unknown) {
      console.error("Failed to fetch visual passes:", err);
      if (err instanceof Error && err.message.includes('Authentication failed')) {
        setError(err.message);
      }
      return null;
    }
  }, [API_BASE_URL, token, isAuthenticated]);

  // Clear all satellite data
  const clearSatellites = useCallback(() => {
    setSatellites([]);
    setSatellitePredictions([]);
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

  // Update satellite position manually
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
    isAuthenticated, // Expose authentication status
  };
};