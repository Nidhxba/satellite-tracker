// import React, { useEffect, useRef, useState, useCallback } from 'react';
// import mapboxgl from 'mapbox-gl';
// import 'mapbox-gl/dist/mapbox-gl.css';
// import { Button } from '@/components/ui/button';
// import { Layers, Satellite, Map as MapIcon } from 'lucide-react';

// // Get Mapbox token from environment variables
// mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN || '';

// interface SatelliteData {
//   satid: number;
//   satname: string;
//   satalt?: number;
//   satlat: number;
//   satlng: number;
//   azimuth?: number;
//   elevation?: number;
//   ra?: number;
//   dec?: number;
//   speed?: number;
//   visibility?: string;
// }

// interface Position {
//   latitude: number;
//   longitude: number;
// }

// interface MapboxMapProps {
//   satellites: SatelliteData[];
//   selectedSatellite: SatelliteData | null;
//   userLocation: Position;
//   onSatelliteSelect?: (satellite: SatelliteData) => void;
// }

// const MapboxMap: React.FC<MapboxMapProps> = ({
//   satellites,
//   selectedSatellite,
//   userLocation,
//   onSatelliteSelect
// }) => {
//   const mapContainer = useRef<HTMLDivElement>(null);
//   const map = useRef<mapboxgl.Map | null>(null);
//   const [mapLoaded, setMapLoaded] = useState(false);
//   const [currentMapStyle, setCurrentMapStyle] = useState('dark');
//   const selectedSatelliteRef = useRef<SatelliteData | null>(null);
//   const userMarkerRef = useRef<mapboxgl.Marker | null>(null);
//   const satelliteMarkersRef = useRef<Map<number, mapboxgl.Marker>>(new Map<number, mapboxgl.Marker>());
//   const selectedSatelliteMarkerRef = useRef<mapboxgl.Marker | null>(null);
//   const [liveTrackingPath, setLiveTrackingPath] = useState<[number, number][]>([]);

//   // Map styles
//   const mapStyles = {
//     dark: 'mapbox://styles/mapbox/dark-v11',
//     satellite: 'mapbox://styles/mapbox/satellite-streets-v12',
//     street: 'mapbox://styles/mapbox/streets-v12',
//     outdoors: 'mapbox://styles/mapbox/outdoors-v12'
//   };

//   // Update ref when selectedSatellite changes
//   useEffect(() => {
//     selectedSatelliteRef.current = selectedSatellite;
//   }, [selectedSatellite]);

//   // Initialize map
//   useEffect(() => {
//     if (!mapContainer.current || map.current) return;

//     // Check if Mapbox token is available
//     if (!mapboxgl.accessToken) {
//       console.error('Mapbox access token not found. Please add VITE_MAPBOX_ACCESS_TOKEN to your .env file');
//       return;
//     }

//     map.current = new mapboxgl.Map({
//       container: mapContainer.current,
//       style: mapStyles[currentMapStyle as keyof typeof mapStyles],
//       center: [userLocation.longitude, userLocation.latitude],
//       zoom: 2,
//       projection: 'globe' as any
//     });

//     // Add navigation controls
//     map.current.addControl(new mapboxgl.NavigationControl(), 'top-right');

//     map.current.on('load', () => {
//       if (!map.current) return;
      
//       setMapLoaded(true);
      
//       // Add atmosphere and stars for globe view
//       if (currentMapStyle === 'dark' || currentMapStyle === 'satellite') {
//         map.current.setFog({
//           color: 'rgb(186, 210, 235)',
//           'high-color': 'rgb(36, 92, 223)',
//           'horizon-blend': 0.02,
//           'space-color': 'rgb(11, 11, 25)',
//           'star-intensity': 0.6
//         });
//       }

//       // Add live tracking path source for selected satellite
//       map.current.addSource('live-tracking-path', {
//         type: 'geojson',
//         data: {
//           type: 'Feature',
//           properties: {},
//           geometry: {
//             type: 'LineString',
//             coordinates: []
//           }
//         }
//       });

//       // Add live tracking path layer
//       map.current.addLayer({
//         id: 'live-tracking-path',
//         type: 'line',
//         source: 'live-tracking-path',
//         layout: {
//           'line-join': 'round',
//           'line-cap': 'round'
//         },
//         paint: {
//           'line-color': '#10b981',
//           'line-width': 3,
//           'line-opacity': 0.9
//         }
//       });

//       console.log('Map loaded successfully with style:', currentMapStyle);
//     });

//     return () => {
//       if (map.current) {
//         map.current.remove();
//         map.current = null;
//       }
//     };
//   }, [userLocation, currentMapStyle]);

//   // Change map style
//   const changeMapStyle = useCallback((styleKey: string) => {
//     if (map.current && mapLoaded && styleKey !== currentMapStyle) {
//       console.log('Changing map style to:', styleKey);
//       map.current.setStyle(mapStyles[styleKey as keyof typeof mapStyles]);
//       setCurrentMapStyle(styleKey);
      
//       // Re-add sources and layers after style change
//       map.current.on('styledata', () => {
//         if (!map.current) return;
        
//         // Re-add live tracking path
//         if (!map.current.getSource('live-tracking-path')) {
//           map.current.addSource('live-tracking-path', {
//             type: 'geojson',
//             data: {
//               type: 'Feature',
//               properties: {},
//               geometry: {
//                 type: 'LineString',
//                 coordinates: liveTrackingPath
//               }
//             }
//           });

//           map.current.addLayer({
//             id: 'live-tracking-path',
//             type: 'line',
//             source: 'live-tracking-path',
//             layout: {
//               'line-join': 'round',
//               'line-cap': 'round'
//             },
//             paint: {
//               'line-color': '#10b981',
//               'line-width': 3,
//               'line-opacity': 0.9
//             }
//           });
//         }
        
//         // Re-add atmosphere for space-like styles
//         if (styleKey === 'dark' || styleKey === 'satellite') {
//           map.current.setFog({
//             color: 'rgb(186, 210, 235)',
//             'high-color': 'rgb(36, 92, 223)',
//             'horizon-blend': 0.02,
//             'space-color': 'rgb(11, 11, 25)',
//             'star-intensity': 0.6
//           });
//         }
//       });
//     }
//   }, [mapLoaded, currentMapStyle, liveTrackingPath, mapStyles]);

//   // Create satellite icon SVG
//   const createSatelliteIcon = useCallback((isSelected: boolean = false) => {
//     const size = isSelected ? 32 : 24;
//     const color = isSelected ? '#3b82f6' : '#8b5cf6';
//     const opacity = isSelected ? '1' : '0.7';
    
//     return `
//       <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
//         <defs>
//           <filter id="glow">
//             <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
//             <feMerge> 
//               <feMergeNode in="coloredBlur"/>
//               <feMergeNode in="SourceGraphic"/>
//             </feMerge>
//           </filter>
//         </defs>
//         <g opacity="${opacity}" filter="url(#glow)">
//           <!-- Satellite body -->
//           <rect x="8" y="7" width="8" height="10" rx="1" fill="${color}" stroke="${color}" stroke-width="0.5"/>
//           <!-- Solar panels -->
//           <rect x="4" y="9" width="3" height="6" rx="0.5" fill="${color}" opacity="0.6"/>
//           <rect x="17" y="9" width="3" height="6" rx="0.5" fill="${color}" opacity="0.6"/>
//           <!-- Antenna -->
//           <line x1="12" y1="7" x2="12" y2="4" stroke="${color}" stroke-width="1"/>
//           <circle cx="12" cy="4" r="1" fill="${color}"/>
//           <!-- Signal waves -->
//           <circle cx="12" cy="12" r="6" fill="none" stroke="${color}" stroke-width="0.5" opacity="0.3"/>
//           <circle cx="12" cy="12" r="9" fill="none" stroke="${color}" stroke-width="0.3" opacity="0.2"/>
//         </g>
//       </svg>
//     `;
//   }, []);

//   // Add user location marker
//   const addUserLocationMarker = useCallback(() => {
//     if (!map.current || !mapLoaded) return;

//     // Remove existing user marker
//     if (userMarkerRef.current) {
//       userMarkerRef.current.remove();
//     }

//     const el = document.createElement('div');
//     el.innerHTML = `
//       <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
//         <circle cx="12" cy="12" r="8" fill="#10b981" opacity="0.3"/>
//         <circle cx="12" cy="12" r="4" fill="#10b981"/>
//         <circle cx="12" cy="12" r="2" fill="white"/>
//       </svg>
//     `;

//     userMarkerRef.current = new mapboxgl.Marker(el)
//       .setLngLat([userLocation.longitude, userLocation.latitude])
//       .setPopup(new mapboxgl.Popup({ offset: 25 }).setHTML('<p>Your Location</p>'))
//       .addTo(map.current);
//   }, [userLocation, mapLoaded]);

//   // Add satellite markers (show all satellites but highlight selected)
//   const addSatelliteMarkers = useCallback(() => {
//     if (!map.current || !mapLoaded) return;

//     // Clear existing markers
//     satelliteMarkersRef.current.forEach(marker => marker.remove());
//     satelliteMarkersRef.current.clear();
    
//     if (selectedSatelliteMarkerRef.current) {
//       selectedSatelliteMarkerRef.current.remove();
//       selectedSatelliteMarkerRef.current = null;
//     }

//     satellites.forEach(satellite => {
//       const isSelected = selectedSatellite?.satid === satellite.satid;
      
//       const el = document.createElement('div');
//       el.innerHTML = createSatelliteIcon(isSelected);
//       el.style.cursor = 'pointer';
      
//       // Create popup with live data
//       const popupContent = `
//         <div class="satellite-popup">
//           <h3 style="margin: 0 0 8px 0; color: #3b82f6; font-weight: bold;">${satellite.satname}</h3>
//           <p style="margin: 2px 0; font-size: 12px;"><strong>ID:</strong> ${satellite.satid}</p>
//           <p style="margin: 2px 0; font-size: 12px;"><strong>Lat:</strong> ${satellite.satlat.toFixed(4)}°</p>
//           <p style="margin: 2px 0; font-size: 12px;"><strong>Lng:</strong> ${satellite.satlng.toFixed(4)}°</p>
//           ${satellite.satalt ? `<p style="margin: 2px 0; font-size: 12px;"><strong>Alt:</strong> ${satellite.satalt.toFixed(1)} km</p>` : ''}
//           ${isSelected ? '<p style="margin: 4px 0; font-size: 11px; color: #10b981;"><strong>🔴 Live Tracking</strong></p>' : ''}
//         </div>
//       `;
      
//       const marker = new mapboxgl.Marker(el)
//         .setLngLat([satellite.satlng, satellite.satlat])
//         .setPopup(new mapboxgl.Popup({ offset: 25 }).setHTML(popupContent))
//         .addTo(map.current);

//       // Add click handler
//       el.addEventListener('click', () => {
//         if (onSatelliteSelect) {
//           onSatelliteSelect(satellite);
//         }
//       });

//       if (isSelected) {
//         selectedSatelliteMarkerRef.current = marker;
//       } else {
//         satelliteMarkersRef.current.set(satellite.satid, marker);
//       }
//     });
//   }, [satellites, selectedSatellite, mapLoaded, createSatelliteIcon, onSatelliteSelect]);

//   // Update live tracking path for selected satellite
//   const updateLiveTrackingPath = useCallback(() => {
//     if (!map.current || !mapLoaded || !selectedSatellite) return;

//     // Add current position to live tracking path
//     const newPoint: [number, number] = [selectedSatellite.satlng, selectedSatellite.satlat];
    
//     setLiveTrackingPath(prevPath => {
//       // Check if this is a significantly different position
//       const lastPoint = prevPath[prevPath.length - 1];
//       if (lastPoint && Math.abs(lastPoint[0] - newPoint[0]) < 0.001 && Math.abs(lastPoint[1] - newPoint[1]) < 0.001) {
//         return prevPath; // Skip if position hasn't changed significantly
//       }
      
//       const updatedPath = [...prevPath, newPoint];
//       // Keep only last 50 points for live tracking (about 8-10 minutes of movement)
//       const trimmedPath = updatedPath.slice(-50);
      
//       // Update the map source
//       const source = map.current?.getSource('live-tracking-path') as mapboxgl.GeoJSONSource;
//       if (source) {
//         source.setData({
//           type: 'Feature',
//           properties: {},
//           geometry: {
//             type: 'LineString',
//             coordinates: trimmedPath
//           }
//         });
//       }
      
//       return trimmedPath;
//     });

//     // Update the selected satellite marker position with smooth animation
//     if (selectedSatelliteMarkerRef.current) {
//       selectedSatelliteMarkerRef.current.setLngLat([selectedSatellite.satlng, selectedSatellite.satlat]);
      
//       // Update popup content with live data
//       const popupContent = `
//         <div class="satellite-popup">
//           <h3 style="margin: 0 0 8px 0; color: #10b981; font-weight: bold;">${selectedSatellite.satname}</h3>
//           <p style="margin: 2px 0; font-size: 12px;"><strong>ID:</strong> ${selectedSatellite.satid}</p>
//           <p style="margin: 2px 0; font-size: 12px;"><strong>Lat:</strong> ${selectedSatellite.satlat.toFixed(4)}°</p>
//           <p style="margin: 2px 0; font-size: 12px;"><strong>Lng:</strong> ${selectedSatellite.satlng.toFixed(4)}°</p>
//           ${selectedSatellite.satalt ? `<p style="margin: 2px 0; font-size: 12px;"><strong>Alt:</strong> ${selectedSatellite.satalt.toFixed(1)} km</p>` : ''}
//           <p style="margin: 4px 0; font-size: 11px; color: #10b981;"><strong>🔴 Live Tracking</strong></p>
//           <p style="margin: 2px 0; font-size: 10px; color: #666;">Updated: ${new Date().toLocaleTimeString()}</p>
//         </div>
//       `;
//       selectedSatelliteMarkerRef.current.getPopup().setHTML(popupContent);
//     }

//     console.log(`Live tracking update for ${selectedSatellite.satname}: ${selectedSatellite.satlat.toFixed(4)}, ${selectedSatellite.satlng.toFixed(4)}`);
//   }, [selectedSatellite, mapLoaded]);

//   // Clear live tracking path when satellite changes
//   useEffect(() => {
//     if (selectedSatellite) {
//       console.log(`Starting live tracking for: ${selectedSatellite.satname}`);
//       setLiveTrackingPath([]);
      
//       // Clear the live tracking path on map
//       if (map.current && mapLoaded) {
//         const liveTrackingSource = map.current.getSource('live-tracking-path') as mapboxgl.GeoJSONSource;
//         if (liveTrackingSource) {
//           liveTrackingSource.setData({
//             type: 'Feature',
//             properties: {},
//             geometry: { type: 'LineString', coordinates: [] }
//           });
//         }
//       }
//     }
//   }, [selectedSatellite?.satid, mapLoaded]);

//   // Add markers when satellites change
//   useEffect(() => {
//     addSatelliteMarkers();
//   }, [addSatelliteMarkers]);

//   // Add user marker when location changes
//   useEffect(() => {
//     addUserLocationMarker();
//   }, [addUserLocationMarker]);

//   // Update live tracking when selected satellite position changes
//   useEffect(() => {
//     if (selectedSatellite && mapLoaded) {
//       updateLiveTrackingPath();
//     }
//   }, [selectedSatellite?.satlat, selectedSatellite?.satlng, updateLiveTrackingPath]);

//   // Auto-follow selected satellite with smooth camera movement
//   useEffect(() => {
//     if (selectedSatellite && map.current && mapLoaded) {
//       map.current.easeTo({
//         center: [selectedSatellite.satlng, selectedSatellite.satlat],
//         zoom: 5, // Closer zoom for better tracking
//         duration: 2000,
//         essential: true
//       });
//     }
//   }, [selectedSatellite?.satid, mapLoaded]); // Only trigger when satellite changes, not on every position update

//   if (!mapboxgl.accessToken) {
//     return (
//       <div className="flex items-center justify-center h-96 bg-gray-900 text-white">
//         <div className="text-center">
//           <h3 className="text-lg font-semibold mb-2">Mapbox Token Required</h3>
//           <p className="text-sm text-gray-400">
//             Please add your Mapbox access token to the .env file as VITE_MAPBOX_ACCESS_TOKEN
//           </p>
//         </div>
//       </div>
//     );
//   }

//   return (
// <div className="relative w-full h-full">
//   <div ref={mapContainer} className="w-full h-full" />
      
//       {/* Map Layer Controls */}
//       <div className="absolute top-4 right-4 flex flex-col gap-2">
//         <div className="bg-black bg-opacity-70 rounded-lg p-2 text-white text-xs">
//           <div className="flex items-center gap-2 mb-2">
//             <Layers className="w-4 h-4" />
//             <span className="font-semibold">Map Style</span>
//           </div>
//           <div className="grid grid-cols-2 gap-1">
//             <Button
//               size="sm"
//               variant={currentMapStyle === 'satellite' ? 'default' : 'secondary'}
//               onClick={() => changeMapStyle('satellite')}
//               className="h-6 text-xs"
//             >
//               <Satellite className="w-3 h-3 mr-1" />
//               Satellite
//             </Button>
//             <Button
//               size="sm"
//               variant={currentMapStyle === 'dark' ? 'default' : 'secondary'}
//               onClick={() => changeMapStyle('dark')}
//               className="h-6 text-xs"
//             >
//               Dark
//             </Button>
//             <Button
//               size="sm"
//               variant={currentMapStyle === 'street' ? 'default' : 'secondary'}
//               onClick={() => changeMapStyle('street')}
//               className="h-6 text-xs"
//             >
//               <MapIcon className="w-3 h-3 mr-1" />
//               Street
//             </Button>
//             <Button
//               size="sm"
//               variant={currentMapStyle === 'outdoors' ? 'default' : 'secondary'}
//               onClick={() => changeMapStyle('outdoors')}
//               className="h-6 text-xs"
//             >
//               Outdoors
//             </Button>
//           </div>
//         </div>
//       </div>

//       {/* Live Tracking Status */}
//       <div className="absolute top-4 left-4 bg-black bg-opacity-70 rounded-lg p-3 text-white text-sm">
//         <div className="flex items-center gap-2 mb-2">
//           <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
//           <span className="font-semibold">Live Tracking</span>
//         </div>
//         <div>🛰️ Total Satellites: {satellites.length}</div>
//         {selectedSatellite ? (
//           <>
//             <div className="text-green-400 mt-1">📍 Tracking: {selectedSatellite.satname}</div>
//             <div className="text-xs text-gray-300 mt-1">
//               Path points: {liveTrackingPath.length}
//             </div>
//             <div className="text-xs text-gray-300">
//               Lat: {selectedSatellite.satlat.toFixed(4)}°
//             </div>
//             <div className="text-xs text-gray-300">
//               Lng: {selectedSatellite.satlng.toFixed(4)}°
//             </div>
//           </>
//         ) : (
//           <div className="text-gray-400 text-xs mt-1">Select a satellite to start live tracking</div>
//         )}
//       </div>
//     </div>
//   );
// };

// export default MapboxMap;




import React, { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN;

interface SatellitePosition {
  satid: number;
  satname: string;
  lat: number;
  lng: number;
  altitude?: number;
  azimuth?: number;
  elevation?: number;
}

interface SatelliteData {
  satid: number;
  satname: string;
  satalt?: number;
  satlat: number;
  satlng: number;
  speed?: number;
}

interface Position {
  latitude: number;
  longitude: number;
}

interface MapboxMapProps {
  satellites: SatelliteData[];
  selectedSatellite: SatelliteData | null;
  userLocation: Position;
  satellitePredictions: SatellitePosition[];
  showPredictions: boolean;
}

const MapboxMap: React.FC<MapboxMapProps> = ({
  satellites,
  selectedSatellite,
  userLocation,
  satellitePredictions,
  showPredictions
}) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<{ [key: number]: mapboxgl.Marker }>({});
  const [mapLoaded, setMapLoaded] = useState(false);

  /* =============================
     MAP INITIALIZATION
  ============================== */
  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    if (!mapboxgl.accessToken) {
      console.error("Mapbox token missing. Set VITE_MAPBOX_TOKEN in .env");
      return;
    }

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: [userLocation.longitude, userLocation.latitude],
      zoom: 2,
      projection: 'globe'
    });

    map.current.on('load', () => {
      if (!map.current) return;

      // Globe atmosphere
      map.current.setFog({
        color: 'rgb(186,210,235)',
        'high-color': 'rgb(36,92,223)',
        'horizon-blend': 0.02,
        'space-color': 'rgb(11,11,25)',
        'star-intensity': 0.6
      });

      // ORBITAL PATH SOURCE
      map.current.addSource('orbital-path', {
        type: 'geojson',
        data: {
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: [] },
          properties: {}
        }
      });

      map.current.addLayer({
        id: 'orbital-path',
        type: 'line',
        source: 'orbital-path',
        paint: {
          'line-color': '#3b82f6',
          'line-width': 3,
          'line-opacity': 0.8,
          'line-dasharray': [2, 1]
        }
      });

      // PREDICTION POINTS SOURCE
      map.current.addSource('prediction-points', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: []
        }
      });

      map.current.addLayer({
        id: 'prediction-points',
        type: 'circle',
        source: 'prediction-points',
        paint: {
          'circle-radius': 4,
          'circle-color': '#3b82f6',
          'circle-stroke-width': 1,
          'circle-stroke-color': '#ffffff'
        }
      });

      setMapLoaded(true);
    });

    return () => {
      if (map.current) {
        map.current.remove();
        map.current = null;
      }
    };
  }, []);

  /* =============================
     SATELLITE MARKERS
  ============================== */
  useEffect(() => {
    if (!map.current || !mapLoaded) return;

    // Clear old markers
    Object.values(markersRef.current).forEach(marker => marker.remove());
    markersRef.current = {};

    satellites.forEach(sat => {
      const isSelected = selectedSatellite?.satid === sat.satid;

      const el = document.createElement('div');
      el.style.width = isSelected ? '14px' : '10px';
      el.style.height = isSelected ? '14px' : '10px';
      el.style.borderRadius = '50%';
      el.style.background = isSelected ? '#3b82f6' : '#ef4444';
      el.style.border = '2px solid white';

      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([sat.satlng, sat.satlat])
        .setPopup(
          new mapboxgl.Popup().setHTML(`
            <div style="font-size:13px">
              <strong>${sat.satname}</strong><br/>
              Lat: ${sat.satlat.toFixed(4)}°<br/>
              Lng: ${sat.satlng.toFixed(4)}°<br/>
              ${sat.satalt ? `Alt: ${sat.satalt.toFixed(1)} km<br/>` : ''}
              ${sat.speed ? `Speed: ${sat.speed.toFixed(2)} km/s` : ''}
            </div>
          `)
        )
        .addTo(map.current!);

      markersRef.current[sat.satid] = marker;
    });

  }, [satellites, selectedSatellite, mapLoaded]);

  /* =============================
     UPDATE ORBITAL PATH
  ============================== */
  useEffect(() => {
    if (!map.current || !mapLoaded) return;

    const pathSource = map.current.getSource('orbital-path') as mapboxgl.GeoJSONSource;
    const pointsSource = map.current.getSource('prediction-points') as mapboxgl.GeoJSONSource;

    if (!pathSource || !pointsSource) return;

    if (!showPredictions || !selectedSatellite) {
      pathSource.setData({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: [] },
        properties: {}
      });

      pointsSource.setData({
        type: 'FeatureCollection',
        features: []
      });

      return;
    }

    const filtered = satellitePredictions.filter(
      p => p.satid === selectedSatellite.satid
    );

    pathSource.setData({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: filtered.map(p => [p.lng, p.lat])
      },
      properties: {}
    });

    pointsSource.setData({
      type: 'FeatureCollection',
      features: filtered.map(p => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [p.lng, p.lat]
        },
        properties: {
          satname: p.satname,
          altitude: p.altitude || 0,
          elevation: p.elevation || 0,
          azimuth: p.azimuth || 0
        }
      }))
    });

  }, [satellitePredictions, selectedSatellite, showPredictions, mapLoaded]);

  /* =============================
     SAFE EVENT BINDING
  ============================== */
  useEffect(() => {
    if (!map.current || !mapLoaded) return;
    if (!map.current.getLayer('prediction-points')) return;

    const handleClick = (e: mapboxgl.MapLayerMouseEvent) => {
      if (!e.features?.length || !map.current) return;

      const feature = e.features[0];
      const coords = feature.geometry.coordinates as number[];
      const props: any = feature.properties;

      new mapboxgl.Popup()
        .setLngLat(coords)
        .setHTML(`
          <div style="font-size:13px">
            <strong>${props?.satname}</strong><br/>
            Altitude: ${Number(props?.altitude).toFixed(1)} km<br/>
            Elevation: ${Number(props?.elevation).toFixed(1)}°<br/>
            Azimuth: ${Number(props?.azimuth).toFixed(1)}°
          </div>
        `)
        .addTo(map.current);
    };

    const handleEnter = () => {
      map.current!.getCanvas().style.cursor = 'pointer';
    };

    const handleLeave = () => {
      map.current!.getCanvas().style.cursor = '';
    };

    map.current.on('click', 'prediction-points', handleClick);
    map.current.on('mouseenter', 'prediction-points', handleEnter);
    map.current.on('mouseleave', 'prediction-points', handleLeave);

    return () => {
      if (!map.current) return;
      map.current.off('click', 'prediction-points', handleClick);
      map.current.off('mouseenter', 'prediction-points', handleEnter);
      map.current.off('mouseleave', 'prediction-points', handleLeave);
    };

  }, [mapLoaded]);

  /* =============================
     FOCUS SELECTED SATELLITE
  ============================== */
  useEffect(() => {
    if (!map.current || !mapLoaded || !selectedSatellite) return;

    map.current.flyTo({
      center: [selectedSatellite.satlng, selectedSatellite.satlat],
      zoom: 4,
      duration: 2000,
      essential: true
    });

  }, [selectedSatellite, mapLoaded]);

  return (
    <div className="relative w-full h-full">
      <div
        ref={mapContainer}
        className="w-full h-full rounded-lg"
        style={{ minHeight: '400px' }}
      />
    </div>
  );
};

export default MapboxMap;
