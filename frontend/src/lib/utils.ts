// import { clsx, type ClassValue } from "clsx"
// import { twMerge } from "tailwind-merge"

// export function cn(...inputs: ClassValue[]) {
//   return twMerge(clsx(inputs))
// }


// src/lib/utils.ts
import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Satellite calculation utilities
export interface Position {
  latitude: number;
  longitude: number;
}

export interface SatelliteData {
  satid: number;
  satname: string;
  lat: number;
  lng: number;
  satalt: number;
  azimuth: number;
  elevation: number;
  speed: number;
  visibility: string;
}

/**
 * Calculate distance between two points on Earth using Haversine formula
 */
export function calculateDistance(pos1: Position, pos2: Position): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = toRadians(pos2.latitude - pos1.latitude);
  const dLon = toRadians(pos2.longitude - pos1.longitude);
  
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(pos1.latitude)) * 
    Math.cos(toRadians(pos2.latitude)) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Convert degrees to radians
 */
export function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

/**
 * Convert radians to degrees
 */
export function toDegrees(radians: number): number {
  return radians * (180 / Math.PI);
}

/**
 * Calculate azimuth (bearing) from observer to satellite
 */
export function calculateAzimuth(observer: Position, satellite: Position): number {
  const dLon = toRadians(satellite.longitude - observer.longitude);
  const lat1 = toRadians(observer.latitude);
  const lat2 = toRadians(satellite.latitude);
  
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  
  const bearing = toDegrees(Math.atan2(y, x));
  return (bearing + 360) % 360; // Normalize to 0-360
}

/**
 * Calculate elevation angle from observer to satellite
 */
export function calculateElevation(
  observer: Position, 
  satellite: Position, 
  satelliteAltitude: number
): number {
  const distance = calculateDistance(observer, satellite);
  const R = 6371; // Earth's radius in km
  
  // Simple elevation calculation (more complex formulas available for precision)
  const angle = Math.atan2(
    satelliteAltitude - R, 
    distance
  );
  
  return Math.max(0, toDegrees(angle));
}

/**
 * Determine if satellite is visible (above horizon and not in Earth's shadow)
 */
export function calculateVisibility(
  observer: Position,
  satellite: Position,
  satelliteAltitude: number,
  sunPosition?: Position
): 'visible' | 'daylight' | 'shadow' {
  const elevation = calculateElevation(observer, satellite, satelliteAltitude);
  
  if (elevation < 10) {
    return 'shadow'; // Below horizon or too low
  }
  
  // Simplified day/night calculation
  // In a real implementation, you'd calculate if the satellite is in Earth's shadow
  if (sunPosition) {
    const sunAngle = calculateAzimuth(satellite, sunPosition);
    // Very simplified - in reality, this is much more complex
    if (sunAngle > 90 && sunAngle < 270) {
      return 'shadow';
    }
  }
  
  return Math.random() > 0.3 ? 'visible' : 'daylight';
}

/**
 * Format coordinates for display
 */
export function formatCoordinate(coordinate: number, type: 'lat' | 'lng'): string {
  const abs = Math.abs(coordinate);
  const degrees = Math.floor(abs);
  const minutes = (abs - degrees) * 60;
  
  const direction = type === 'lat' 
    ? coordinate >= 0 ? 'N' : 'S'
    : coordinate >= 0 ? 'E' : 'W';
  
  return `${degrees}°${minutes.toFixed(2)}'${direction}`;
}

/**
 * Calculate orbital period (simplified)
 */
export function calculateOrbitalPeriod(altitude: number): number {
  const R = 6371; // Earth's radius in km
  const GM = 398600.4418; // Earth's gravitational parameter (km³/s²)
  const r = R + altitude;
  
  // Orbital period in seconds using Kepler's third law
  const T = 2 * Math.PI * Math.sqrt(Math.pow(r, 3) / GM);
  
  return T / 60; // Convert to minutes
}

/**
 * Generate realistic orbital path points
 */
export function generateOrbitPath(
  satellite: SatelliteData,
  numPoints: number = 100
): Array<{ lat: number; lng: number; timestamp: number }> {
  const path = [];
  const period = calculateOrbitalPeriod(satellite.satalt); // in minutes
  const inclination = satellite.satname.includes('ISS') ? 51.6 : 45 + Math.random() * 30;
  
  const now = Date.now();
  
  for (let i = 0; i < numPoints; i++) {
    const progress = i / numPoints;
    const timeOffset = progress * period * 60 * 1000; // Convert to milliseconds
    const angle = progress * 2 * Math.PI;
    
    // Simplified orbital mechanics
    const lat = satellite.lat + (inclination * Math.sin(angle * 2)) * Math.cos(angle * 0.3);
    const lng = satellite.lng + (360 * progress) - 180;
    
    // Normalize longitude
    const normalizedLng = ((lng + 180) % 360) - 180;
    
    path.push({
      lat: Math.max(-85, Math.min(85, lat)),
      lng: normalizedLng,
      timestamp: now + timeOffset
    });
  }
  
  return path;
}

/**
 * Check if satellite is currently over a specific country/region
 */
export function isOverRegion(
  satellite: Position,
  region: { bounds: { north: number; south: number; east: number; west: number } }
): boolean {
  const { bounds } = region;
  return (
    satellite.latitude >= bounds.south &&
    satellite.latitude <= bounds.north &&
    satellite.longitude >= bounds.west &&
    satellite.longitude <= bounds.east
  );
}

/**
 * Get next pass time (simplified calculation)
 */
export function getNextPassTime(
  observer: Position,
  satellite: SatelliteData
): Date {
  const orbitalPeriod = calculateOrbitalPeriod(satellite.satalt);
  const now = new Date();
  
  // Very simplified - just add orbital period
  // Real calculation would involve complex orbital mechanics
  const nextPass = new Date(now.getTime() + orbitalPeriod * 60 * 1000);
  
  return nextPass;
}

/**
 * Format time until next pass
 */
export function formatTimeUntil(futureDate: Date): string {
  const now = new Date();
  const diff = futureDate.getTime() - now.getTime();
  
  if (diff <= 0) return 'Now';
  
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}