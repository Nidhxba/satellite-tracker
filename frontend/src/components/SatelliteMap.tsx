// import React, { useEffect, useRef, useState, useCallback } from "react";
// import { Button } from "@/components/ui/button";
// import { Input } from "@/components/ui/input";
// import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
// import { Badge } from "@/components/ui/badge";
// import {
//   Search,
//   Satellite,
//   Globe,
//   Radio,
//   MapPin,
//   RefreshCw,
//   Eye,
//   AlertCircle,
// } from "lucide-react";
// import MapboxMap from "./MapboxMap";
// import UserHeader from "./UserHeader";
// import { useSatelliteData } from "../hooks/useSatelliteData";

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

// const SatelliteMap = () => {
//   const mapRef = useRef<HTMLDivElement>(null);
//   const [satelliteData, setSatelliteData] = useState<SatelliteData[]>([]);
//   const [selectedSatellite, setSelectedSatellite] =
//     useState<SatelliteData | null>(null);
//   const [searchQuery, setSearchQuery] = useState("");
//   const [userLocation, setUserLocation] = useState<Position>({
//     latitude: 40.7128,
//     longitude: -74.006,
//   });

//   const {
//     satellites,
//     satellitePredictions,
//     fetchSatellitePositions,
//     fetchSatellitePredictions,
//     fetchMultipleSatellites,
//     fetchVisualPasses,
//     isLoading,
//     error,
//     lastUpdate,
//     isAuthenticated,
//   } = useSatelliteData();

//   const [visualPasses, setVisualPasses] = useState<any>(null);
//   const [loadingPredictions, setLoadingPredictions] = useState(false);
//   const [loadingPasses, setLoadingPasses] = useState(false);

//   // Popular satellites to track
//   const popularSatelliteIds = [
//     25544, // ISS (ZARYA)
//     20580, // HUBBLE SPACE TELESCOPE
//     43013, // STARLINK-1007
//     40069, // NOAA-19
//     25994, // AQUA
//     27424, // TERRA
//     28654, // JASON-2
//     39084, // JASON-3
//   ];

//   // Initialize user location
//   useEffect(() => {
//     if (navigator.geolocation) {
//       navigator.geolocation.getCurrentPosition(
//         (position) => {
//           setUserLocation({
//             latitude: position.coords.latitude,
//             longitude: position.coords.longitude,
//           });
//         },
//         (error) => {
//           console.warn("Geolocation error:", error);
//         }
//       );
//     }
//   }, []);

//   // Fetch initial satellites when authenticated and location is available
//   useEffect(() => {
//     const fetchInitialSatellitesProgressively = async () => {
//       if (!isAuthenticated) {
//         console.log("Not authenticated, skipping satellite fetch");
//         return;
//       }

//       if (!userLocation.latitude || !userLocation.longitude) {
//         console.log("No user location, skipping satellite fetch");
//         return;
//       }

//       console.log("Starting progressive satellite fetching...");

//       // Fetch satellites one by one with longer delays
//       for (let i = 0; i < popularSatelliteIds.length; i++) {
//         const satid = popularSatelliteIds[i];

//         try {
//           console.log(
//             `Fetching satellite ${i + 1}/${
//               popularSatelliteIds.length
//             }: ${satid}`
//           );

//           // Fetch individual satellite with better error handling
//           await fetchSatellitePositions(
//             satid,
//             userLocation.latitude,
//             userLocation.longitude,
//             0,
//             1
//           );

//           console.log(`Successfully fetched satellite ${satid}`);

//           // Wait 3 seconds between each request to prevent overwhelming the server
//           if (i < popularSatelliteIds.length - 1) {
//             console.log("Waiting 3 seconds before next satellite...");
//             await new Promise((resolve) => setTimeout(resolve, 3000));
//           }
//         } catch (error) {
//           console.error(`Failed to fetch satellite ${satid}:`, error);
//           // Continue with the next satellite even if this one fails

//           // Still wait before next request to maintain rate limiting
//           if (i < popularSatelliteIds.length - 1) {
//             await new Promise((resolve) => setTimeout(resolve, 2000));
//           }
//         }
//       }

//       console.log("Completed progressive satellite fetching");
//     };

//     // Only run when we have location and authentication
//     if (userLocation.latitude && userLocation.longitude && isAuthenticated) {
//       fetchInitialSatellitesProgressively();
//     }
//   }, [userLocation.latitude, userLocation.longitude, isAuthenticated]); // Minimal dependencies

//   // Convert API satellite positions to our SatelliteData format
//   useEffect(() => {
//     if (satellites.length > 0) {
//       const convertedData: SatelliteData[] = satellites.map((sat) => ({
//         satid: sat.satid,
//         satname: sat.satname,
//         satlat: sat.lat,
//         satlng: sat.lng,
//         satalt: sat.altitude || 400,
//         visibility: "unknown",
//         speed: 7.66,
//         azimuth: sat.azimuth || 0,
//         elevation: sat.elevation || 0,
//         ra: sat.ra || 0,
//         dec: sat.dec || 0,
//       }));

//       setSatelliteData(convertedData);

//       // Set first satellite as selected if none selected
//       if (!selectedSatellite && convertedData.length > 0) {
//         setSelectedSatellite(convertedData[0]);
//       }
//     }
//   }, [satellites, selectedSatellite]);

//   // Handle satellite selection - fetch predictions and visual passes
//   const handleSatelliteSelection = useCallback(
//     async (satellite: SatelliteData) => {
//       console.log(
//         `Satellite selected: ${satellite.satname} (${satellite.satid})`
//       );
//       setSelectedSatellite(satellite);

//       if (
//         !isAuthenticated ||
//         !userLocation.latitude ||
//         !userLocation.longitude
//       ) {
//         console.log("Cannot fetch satellite data - missing auth or location");
//         return;
//       }

//       try {
//         // Fetch current position first
//         await fetchSatellitePositions(
//           satellite.satid,
//           userLocation.latitude,
//           userLocation.longitude,
//           0,
//           1
//         );

//         // Fetch predictions for orbital path
//         setLoadingPredictions(true);
//         console.log(`Fetching predictions for ${satellite.satname}...`);
//         await fetchSatellitePredictions(
//           satellite.satid,
//           userLocation.latitude,
//           userLocation.longitude,
//           0,
//           1800 // 30 minutes of predictions
//         );

//         // Fetch visual passes
//         setLoadingPasses(true);
//         console.log(`Fetching visual passes for ${satellite.satname}...`);
//         const passesData = await fetchVisualPasses(
//           satellite.satid,
//           userLocation.latitude,
//           userLocation.longitude,
//           0,
//           7, // Next 7 days
//           300 // 5 minutes minimum visibility
//         );
//         setVisualPasses(passesData);
//       } catch (error) {
//         console.error("Error fetching satellite data on selection:", error);
//       } finally {
//         setLoadingPredictions(false);
//         setLoadingPasses(false);
//       }
//     },
//     [
//       isAuthenticated,
//       userLocation,
//       fetchSatellitePositions,
//       fetchSatellitePredictions,
//       fetchVisualPasses,
//     ]
//   );

//   // Auto-refresh for selected satellite
//   useEffect(() => {
//     if (
//       !selectedSatellite ||
//       !isAuthenticated ||
//       !userLocation.latitude ||
//       !userLocation.longitude
//     ) {
//       return;
//     }

//     const interval = setInterval(async () => {
//       try {
//         console.log(
//           `Auto-refreshing selected satellite: ${selectedSatellite.satname}`
//         );
//         await fetchSatellitePositions(
//           selectedSatellite.satid,
//           userLocation.latitude,
//           userLocation.longitude,
//           0,
//           1
//         );
//       } catch (error) {
//         console.error("Error auto-refreshing selected satellite:", error);
//       }
//     }, 15000); // Update every 15 seconds

//     return () => clearInterval(interval);
//   }, [
//     selectedSatellite?.satid,
//     userLocation,
//     isAuthenticated,
//     fetchSatellitePositions,
//   ]);

//   const handleRefreshSatellites = async () => {
//     if (!isAuthenticated || !userLocation.latitude || !userLocation.longitude) {
//       console.log("Cannot refresh - missing auth or location");
//       return;
//     }

//     setIsLoading(true);

//     try {
//       console.log("Refreshing satellites progressively...");

//       // Only refresh first 3 satellites for faster refresh
//       const prioritySatellites = popularSatelliteIds.slice(0, 3);

//       for (let i = 0; i < prioritySatellites.length; i++) {
//         const satid = prioritySatellites[i];

//         try {
//           await fetchSatellitePositions(
//             satid,
//             userLocation.latitude,
//             userLocation.longitude,
//             0,
//             1
//           );

//           // Shorter delay for refresh (1.5 seconds)
//           if (i < prioritySatellites.length - 1) {
//             await new Promise((resolve) => setTimeout(resolve, 1500));
//           }
//         } catch (error) {
//           console.error(`Failed to refresh satellite ${satid}:`, error);
//         }
//       }
//     } catch (error) {
//       console.error("Error during satellite refresh:", error);
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   const filteredSatellites = satelliteData.filter((sat) =>
//     sat.satname.toLowerCase().includes(searchQuery.toLowerCase())
//   );

//   const getVisibilityBadgeVariant = (visibility?: string) => {
//     switch (visibility) {
//       case "visible":
//         return "default";
//       case "daylight":
//         return "secondary";
//       default:
//         return "outline";
//     }
//   };

//   // Show authentication message if not logged in
//   if (!isAuthenticated) {
//     return (
//       <div className="min-h-screen bg-gradient-space text-foreground p-4 flex items-center justify-center">
//         <Card className="max-w-md">
//           <CardHeader>
//             <CardTitle className="flex items-center gap-2">
//               <AlertCircle className="w-5 h-5 text-yellow-500" />
//               Authentication Required
//             </CardTitle>
//           </CardHeader>
//           <CardContent>
//             <p className="text-muted-foreground">
//               Please log in to access the satellite tracking features.
//             </p>
//           </CardContent>
//         </Card>
//       </div>
//     );
//   }

//   return (
//     <div className="min-h-screen bg-gradient-space text-foreground p-4">
//       <div className="max-w-7xl mx-auto">
//         <header className="mb-8">
//           <div className="flex items-center justify-between mb-4">
//             <div className="flex items-center gap-3">
//               <Satellite className="w-8 h-8 text-primary animate-pulse-glow" />
//               <h1 className="text-3xl font-bold bg-gradient-satellite bg-clip-text text-transparent">
//                 Satellite Tracker
//               </h1>
//             </div>
//             <div className="flex items-center gap-3">
//               <Button
//                 onClick={handleRefreshSatellites}
//                 disabled={isLoading}
//                 className="flex items-center gap-2"
//               >
//                 <RefreshCw
//                   className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`}
//                 />
//                 Refresh
//               </Button>
//               <UserHeader />
//             </div>
//           </div>
//           <div className="flex items-center justify-between">
//             <p className="text-muted-foreground">
//               Real-time satellite tracking and orbital visualization
//             </p>
//             {lastUpdate && (
//               <p className="text-sm text-muted-foreground">
//                 Last updated: {lastUpdate.toLocaleTimeString()}
//               </p>
//             )}
//           </div>
//           {error && (
//             <div className="mt-2 p-3 bg-destructive/20 border border-destructive/30 rounded-lg">
//               <p className="text-sm text-destructive">{error}</p>
//             </div>
//           )}
//         </header>

//         <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
//           {/* Satellite List Panel */}
//           <Card className="lg:col-span-1 bg-card/50 backdrop-blur-sm border-border">
//             <CardHeader>
//               <CardTitle className="flex items-center gap-2">
//                 <Search className="w-4 h-4" />
//                 Satellites ({satelliteData.length})
//               </CardTitle>
//               <div className="relative">
//                 <Input
//                   placeholder="Search satellites..."
//                   value={searchQuery}
//                   onChange={(e) => setSearchQuery(e.target.value)}
//                   className="bg-background/50"
//                 />
//                 <Search className="absolute right-3 top-3 w-4 h-4 text-muted-foreground" />
//               </div>
//             </CardHeader>
//             <CardContent className="space-y-3 max-h-96 overflow-y-auto">
//               {isLoading && satelliteData.length === 0 ? (
//                 <div className="flex items-center justify-center py-8">
//                   <RefreshCw className="w-6 h-6 animate-spin text-primary" />
//                   <span className="ml-2 text-muted-foreground">
//                     Loading satellites...
//                   </span>
//                 </div>
//               ) : filteredSatellites.length === 0 ? (
//                 <div className="text-center py-8 text-muted-foreground">
//                   {searchQuery
//                     ? "No satellites found"
//                     : "No satellite data available"}
//                 </div>
//               ) : (
//                 filteredSatellites.map((sat) => (
//                   <div
//                     key={sat.satid}
//                     className={`p-3 rounded-lg cursor-pointer transition-all duration-200 border ${
//                       selectedSatellite?.satid === sat.satid
//                         ? "bg-primary/20 border-primary shadow-glow-primary"
//                         : "bg-secondary/30 border-border hover:bg-secondary/50"
//                     }`}
//                     onClick={() => handleSatelliteSelection(sat)}
//                   >
//                     <div className="flex items-center justify-between mb-2">
//                       <h3 className="font-semibold text-sm">{sat.satname}</h3>
//                       <Badge
//                         variant={getVisibilityBadgeVariant(sat.visibility)}
//                         className="text-xs"
//                       >
//                         {sat.visibility || "Unknown"}
//                       </Badge>
//                     </div>
//                     <div className="text-xs text-muted-foreground space-y-1">
//                       <div className="flex justify-between">
//                         <span>ID:</span>
//                         <span>{sat.satid}</span>
//                       </div>
//                       <div className="flex justify-between">
//                         <span>Lat:</span>
//                         <span>{sat.satlat.toFixed(2)}°</span>
//                       </div>
//                       <div className="flex justify-between">
//                         <span>Lng:</span>
//                         <span>{sat.satlng.toFixed(2)}°</span>
//                       </div>
//                       {sat.satalt && (
//                         <div className="flex justify-between">
//                           <span>Alt:</span>
//                           <span>{sat.satalt.toFixed(1)} km</span>
//                         </div>
//                       )}
//                     </div>
//                   </div>
//                 ))
//               )}
//             </CardContent>
//           </Card>

//           {/* Main Map Area */}
//           <Card className="lg:col-span-3 h-[600px] bg-card/30 backdrop-blur-sm border-border overflow-hidden">
//             <CardContent className="p-0 h-full w-full">
//               <MapboxMap
//                 satellites={satelliteData}
//                 selectedSatellite={selectedSatellite}
//                 userLocation={userLocation}
//                 satellitePredictions={satellitePredictions}
//                 showPredictions={satellitePredictions.length > 0}
//               />
//             </CardContent>
//           </Card>
//         </div>

//         {/* Selected Satellite Details */}
//         {selectedSatellite && (
//           <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
//             {/* Satellite Details */}
//             <Card className="lg:col-span-2 bg-card/50 backdrop-blur-sm border-border">
//               <CardHeader>
//                 <CardTitle className="flex items-center gap-2">
//                   <Satellite className="w-5 h-5 text-primary" />
//                   {selectedSatellite.satname}
//                   <Badge
//                     className="ml-auto"
//                     variant={getVisibilityBadgeVariant(
//                       selectedSatellite.visibility
//                     )}
//                   >
//                     {selectedSatellite.visibility || "Unknown"}
//                   </Badge>
//                   {loadingPredictions && (
//                     <RefreshCw className="w-4 h-4 animate-spin text-primary ml-2" />
//                   )}
//                 </CardTitle>
//               </CardHeader>
//               <CardContent>
//                 <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
//                   {selectedSatellite.satalt && (
//                     <div className="text-center">
//                       <div className="text-2xl font-bold text-primary">
//                         {selectedSatellite.satalt.toFixed(1)}
//                       </div>
//                       <div className="text-sm text-muted-foreground">
//                         Altitude (km)
//                       </div>
//                     </div>
//                   )}
//                   {selectedSatellite.speed && (
//                     <div className="text-center">
//                       <div className="text-2xl font-bold text-accent">
//                         {selectedSatellite.speed.toFixed(2)}
//                       </div>
//                       <div className="text-sm text-muted-foreground">
//                         Speed (km/s)
//                       </div>
//                     </div>
//                   )}
//                   {selectedSatellite.elevation !== undefined && (
//                     <div className="text-center">
//                       <div className="text-2xl font-bold text-primary-glow">
//                         {selectedSatellite.elevation.toFixed(1)}°
//                       </div>
//                       <div className="text-sm text-muted-foreground">
//                         Elevation
//                       </div>
//                     </div>
//                   )}
//                   {selectedSatellite.azimuth !== undefined && (
//                     <div className="text-center">
//                       <div className="text-2xl font-bold text-accent">
//                         {selectedSatellite.azimuth.toFixed(1)}°
//                       </div>
//                       <div className="text-sm text-muted-foreground">
//                         Azimuth
//                       </div>
//                     </div>
//                   )}
//                 </div>

//                 <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
//                   <div>
//                     <span className="text-muted-foreground">Satellite ID:</span>
//                     <span className="ml-2 font-mono">
//                       {selectedSatellite.satid}
//                     </span>
//                   </div>
//                   <div>
//                     <span className="text-muted-foreground">Latitude:</span>
//                     <span className="ml-2 font-mono">
//                       {selectedSatellite.satlat.toFixed(4)}°
//                     </span>
//                   </div>
//                   <div>
//                     <span className="text-muted-foreground">Longitude:</span>
//                     <span className="ml-2 font-mono">
//                       {selectedSatellite.satlng.toFixed(4)}°
//                     </span>
//                   </div>
//                   {selectedSatellite.ra !== undefined && (
//                     <div>
//                       <span className="text-muted-foreground">
//                         Right Ascension:
//                       </span>
//                       <span className="ml-2 font-mono">
//                         {selectedSatellite.ra.toFixed(2)}°
//                       </span>
//                     </div>
//                   )}
//                   {selectedSatellite.dec !== undefined && (
//                     <div>
//                       <span className="text-muted-foreground">
//                         Declination:
//                       </span>
//                       <span className="ml-2 font-mono">
//                         {selectedSatellite.dec.toFixed(2)}°
//                       </span>
//                     </div>
//                   )}
//                 </div>

//                 {/* Prediction Status */}
//                 <div className="mt-4 p-3 bg-secondary/20 rounded-lg">
//                   <div className="flex items-center gap-2">
//                     <Radio className="w-4 h-4 text-primary" />
//                     <span className="font-semibold">Orbital Path</span>
//                     {loadingPredictions && (
//                       <RefreshCw className="w-4 h-4 animate-spin text-primary" />
//                     )}
//                   </div>
//                   <p className="text-sm text-muted-foreground mt-1">
//                     {loadingPredictions
//                       ? "Calculating orbital predictions..."
//                       : satellitePredictions.length > 0
//                       ? `Showing ${satellitePredictions.length} prediction points (30 minutes)`
//                       : "No orbital prediction data available"}
//                   </p>
//                 </div>
//               </CardContent>
//             </Card>

//             {/* Visual Passes */}
//             <Card className="bg-card/50 backdrop-blur-sm border-border">
//               <CardHeader>
//                 <CardTitle className="flex items-center gap-2">
//                   <Eye className="w-5 h-5 text-primary" />
//                   Visual Passes
//                   {loadingPasses && (
//                     <RefreshCw className="w-4 h-4 animate-spin text-primary ml-2" />
//                   )}
//                 </CardTitle>
//               </CardHeader>
//               <CardContent>
//                 {loadingPasses ? (
//                   <div className="flex items-center justify-center py-8">
//                     <RefreshCw className="w-4 h-4 animate-spin mr-2" />
//                     <span className="text-muted-foreground">
//                       Loading passes...
//                     </span>
//                   </div>
//                 ) : visualPasses &&
//                   visualPasses.passes &&
//                   visualPasses.passes.length > 0 ? (
//                   <div className="space-y-3 max-h-64 overflow-y-auto">
//                     {visualPasses.passes
//                       .slice(0, 5)
//                       .map((pass: any, index: number) => (
//                         <div
//                           key={index}
//                           className="p-3 bg-secondary/20 rounded-lg"
//                         >
//                           <div className="flex justify-between items-center mb-2">
//                             <span className="text-sm font-semibold">
//                               Pass #{index + 1}
//                             </span>
//                             <Badge variant="outline" className="text-xs">
//                               {pass.duration
//                                 ? `${Math.round(pass.duration / 60)}min`
//                                 : "N/A"}
//                             </Badge>
//                           </div>
//                           <div className="text-xs space-y-1">
//                             {pass.startUTC && (
//                               <div>
//                                 <span className="text-muted-foreground">
//                                   Start:
//                                 </span>
//                                 <span className="ml-1">
//                                   {new Date(
//                                     pass.startUTC * 1000
//                                   ).toLocaleString()}
//                                 </span>
//                               </div>
//                             )}
//                             {pass.maxEl !== undefined && (
//                               <div>
//                                 <span className="text-muted-foreground">
//                                   Max Elevation:
//                                 </span>
//                                 <span className="ml-1">
//                                   {pass.maxEl.toFixed(1)}°
//                                 </span>
//                               </div>
//                             )}
//                             {pass.mag !== undefined && (
//                               <div>
//                                 <span className="text-muted-foreground">
//                                   Magnitude:
//                                 </span>
//                                 <span className="ml-1">
//                                   {pass.mag.toFixed(1)}
//                                 </span>
//                               </div>
//                             )}
//                           </div>
//                         </div>
//                       ))}
//                   </div>
//                 ) : (
//                   <div className="text-center py-8 text-muted-foreground">
//                     No visible passes found in the next 7 days
//                   </div>
//                 )}
//               </CardContent>
//             </Card>
//           </div>
//         )}
//       </div>
//     </div>
//   );
// };

// export default SatelliteMap;






import React, { useEffect, useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Search,
  Satellite,
  Globe,
  Radio,
  MapPin,
  RefreshCw,
  Eye,
  AlertCircle,
} from "lucide-react";
import MapboxMap from "./MapboxMap";
import UserHeader from "./UserHeader";
import { useSatelliteData } from "../hooks/useSatelliteData";

interface SatelliteData {
  satid: number;
  satname: string;
  satalt?: number;
  satlat: number;
  satlng: number;
  azimuth?: number;
  elevation?: number;
  ra?: number;
  dec?: number;
  speed?: number;
  visibility?: string;
}

interface Position {
  latitude: number;
  longitude: number;
}

const SatelliteMap = () => {
  const mapRef = useRef<HTMLDivElement>(null);
  const [satelliteData, setSatelliteData] = useState<SatelliteData[]>([]);
  const [selectedSatellite, setSelectedSatellite] =
    useState<SatelliteData | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [userLocation, setUserLocation] = useState<Position>({
    latitude: 40.7128,
    longitude: -74.006,
  });

  const {
    satellites,
    satellitePredictions,
    fetchSatellitePositions,
    fetchSatellitePredictions,
    fetchMultipleSatellites,
    fetchVisualPasses,
    isLoading,
    error,
    lastUpdate,
    isAuthenticated,
  } = useSatelliteData();

  const [visualPasses, setVisualPasses] = useState<any>(null);
  const [loadingPredictions, setLoadingPredictions] = useState(false);
  const [loadingPasses, setLoadingPasses] = useState(false);
  const [refreshing, setRefreshing] = useState(false); // Fix: Add local refreshing state

  // Popular satellites to track
  const popularSatelliteIds = [
    25544, // ISS (ZARYA)
    20580, // HUBBLE SPACE TELESCOPE
    43013, // STARLINK-1007
    40069, // NOAA-19
    25994, // AQUA
    27424, // TERRA
    28654, // JASON-2
    39084, // JASON-3
  ];

  // Initialize user location
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        },
        (error) => {
          console.warn("Geolocation error:", error);
        }
      );
    }
  }, []);

  // Fetch initial satellites when authenticated and location is available
  useEffect(() => {
    const fetchInitialSatellitesProgressively = async () => {
      if (!isAuthenticated) {
        console.log("Not authenticated, skipping satellite fetch");
        return;
      }

      if (!userLocation.latitude || !userLocation.longitude) {
        console.log("No user location, skipping satellite fetch");
        return;
      }

      console.log("Starting progressive satellite fetching...");

      // Fetch satellites one by one with longer delays
      for (let i = 0; i < popularSatelliteIds.length; i++) {
        const satid = popularSatelliteIds[i];

        try {
          console.log(
            `Fetching satellite ${i + 1}/${
              popularSatelliteIds.length
            }: ${satid}`
          );

          // Fetch individual satellite with better error handling
          await fetchSatellitePositions(
            satid,
            userLocation.latitude,
            userLocation.longitude,
            0,
            1
          );

          console.log(`Successfully fetched satellite ${satid}`);

          // Wait 3 seconds between each request to prevent overwhelming the server
          if (i < popularSatelliteIds.length - 1) {
            console.log("Waiting 3 seconds before next satellite...");
            await new Promise((resolve) => setTimeout(resolve, 3000));
          }
        } catch (error) {
          console.error(`Failed to fetch satellite ${satid}:`, error);
          // Continue with the next satellite even if this one fails

          // Still wait before next request to maintain rate limiting
          if (i < popularSatelliteIds.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, 2000));
          }
        }
      }

      console.log("Completed progressive satellite fetching");
    };

    // Only run when we have location and authentication
    if (userLocation.latitude && userLocation.longitude && isAuthenticated) {
      fetchInitialSatellitesProgressively();
    }
  }, [userLocation.latitude, userLocation.longitude, isAuthenticated]); // Minimal dependencies

  // Convert API satellite positions to our SatelliteData format
  useEffect(() => {
    if (satellites.length > 0) {
      const convertedData: SatelliteData[] = satellites.map((sat) => ({
        satid: sat.satid,
        satname: sat.satname,
        satlat: sat.lat,
        satlng: sat.lng,
        satalt: sat.altitude || 400,
        visibility: "unknown",
        speed: 7.66,
        azimuth: sat.azimuth || 0,
        elevation: sat.elevation || 0,
        ra: sat.ra || 0,
        dec: sat.dec || 0,
      }));

      setSatelliteData(convertedData);

      // Set first satellite as selected if none selected
      if (!selectedSatellite && convertedData.length > 0) {
        setSelectedSatellite(convertedData[0]);
      }
    }
  }, [satellites, selectedSatellite]);

  // Handle satellite selection - fetch predictions and visual passes
  const handleSatelliteSelection = useCallback(
    async (satellite: SatelliteData) => {
      console.log(
        `Satellite selected: ${satellite.satname} (${satellite.satid})`
      );
      setSelectedSatellite(satellite);

      if (
        !isAuthenticated ||
        !userLocation.latitude ||
        !userLocation.longitude
      ) {
        console.log("Cannot fetch satellite data - missing auth or location");
        return;
      }

      try {
        // Fetch current position first
        await fetchSatellitePositions(
          satellite.satid,
          userLocation.latitude,
          userLocation.longitude,
          0,
          1
        );

        // Fetch predictions for orbital path
        setLoadingPredictions(true);
        console.log(`Fetching predictions for ${satellite.satname}...`);
        await fetchSatellitePredictions(
          satellite.satid,
          userLocation.latitude,
          userLocation.longitude,
          0,
          1800 // 30 minutes of predictions
        );

        // Fetch visual passes
        setLoadingPasses(true);
        console.log(`Fetching visual passes for ${satellite.satname}...`);
        const passesData = await fetchVisualPasses(
          satellite.satid,
          userLocation.latitude,
          userLocation.longitude,
          0,
          7, // Next 7 days
          300 // 5 minutes minimum visibility
        );
        setVisualPasses(passesData);
      } catch (error) {
        console.error("Error fetching satellite data on selection:", error);
      } finally {
        setLoadingPredictions(false);
        setLoadingPasses(false);
      }
    },
    [
      isAuthenticated,
      userLocation,
      fetchSatellitePositions,
      fetchSatellitePredictions,
      fetchVisualPasses,
    ]
  );

  // Auto-refresh for selected satellite
  useEffect(() => {
    if (
      !selectedSatellite ||
      !isAuthenticated ||
      !userLocation.latitude ||
      !userLocation.longitude
    ) {
      return;
    }

    const interval = setInterval(async () => {
      try {
        console.log(
          `Auto-refreshing selected satellite: ${selectedSatellite.satname}`
        );
        await fetchSatellitePositions(
          selectedSatellite.satid,
          userLocation.latitude,
          userLocation.longitude,
          0,
          1
        );
      } catch (error) {
        console.error("Error auto-refreshing selected satellite:", error);
      }
    }, 15000); // Update every 15 seconds

    return () => clearInterval(interval);
  }, [
    selectedSatellite?.satid,
    userLocation,
    isAuthenticated,
    fetchSatellitePositions,
  ]);

  const handleRefreshSatellites = async () => {
    if (!isAuthenticated || !userLocation.latitude || !userLocation.longitude) {
      console.log("Cannot refresh - missing auth or location");
      return;
    }

    setRefreshing(true); // Fix: Use local refreshing state

    try {
      console.log("Refreshing satellites progressively...");

      // Only refresh first 3 satellites for faster refresh
      const prioritySatellites = popularSatelliteIds.slice(0, 3);

      for (let i = 0; i < prioritySatellites.length; i++) {
        const satid = prioritySatellites[i];

        try {
          await fetchSatellitePositions(
            satid,
            userLocation.latitude,
            userLocation.longitude,
            0,
            1
          );

          // Shorter delay for refresh (1.5 seconds)
          if (i < prioritySatellites.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, 1500));
          }
        } catch (error) {
          console.error(`Failed to refresh satellite ${satid}:`, error);
        }
      }
    } catch (error) {
      console.error("Error during satellite refresh:", error);
    } finally {
      setRefreshing(false); // Fix: Use local refreshing state
    }
  };

  const filteredSatellites = satelliteData.filter((sat) =>
    sat.satname.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getVisibilityBadgeVariant = (visibility?: string) => {
    switch (visibility) {
      case "visible":
        return "default";
      case "daylight":
        return "secondary";
      default:
        return "outline";
    }
  };

  // Show authentication message if not logged in
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-space text-foreground p-4 flex items-center justify-center">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-yellow-500" />
              Authentication Required
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              Please log in to access the satellite tracking features.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-space text-foreground p-4">
      <div className="max-w-7xl mx-auto">
        <header className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Satellite className="w-8 h-8 text-primary animate-pulse-glow" />
              <h1 className="text-3xl font-bold bg-gradient-satellite bg-clip-text text-transparent">
                Satellite Tracker
              </h1>
            </div>
            <div className="flex items-center gap-3">
              <Button
                onClick={handleRefreshSatellites}
                disabled={isLoading || refreshing} // Fix: Use both isLoading and refreshing
                className="flex items-center gap-2"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isLoading || refreshing ? "animate-spin" : ""}`} // Fix: Use both states
                />
                Refresh
              </Button>
              <UserHeader />
            </div>
          </div>
          <div className="flex items-center justify-between">
            <p className="text-muted-foreground">
              Real-time satellite tracking and orbital visualization
            </p>
            {lastUpdate && (
              <p className="text-sm text-muted-foreground">
                Last updated: {lastUpdate.toLocaleTimeString()}
              </p>
            )}
          </div>
          {error && (
            <div className="mt-2 p-3 bg-destructive/20 border border-destructive/30 rounded-lg">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Satellite List Panel */}
          <Card className="lg:col-span-1 bg-card/50 backdrop-blur-sm border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Search className="w-4 h-4" />
                Satellites ({satelliteData.length})
              </CardTitle>
              <div className="relative">
                <Input
                  placeholder="Search satellites..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-background/50"
                />
                <Search className="absolute right-3 top-3 w-4 h-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent className="space-y-3 max-h-96 overflow-y-auto">
              {isLoading && satelliteData.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="w-6 h-6 animate-spin text-primary" />
                  <span className="ml-2 text-muted-foreground">
                    Loading satellites...
                  </span>
                </div>
              ) : filteredSatellites.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {searchQuery
                    ? "No satellites found"
                    : "No satellite data available"}
                </div>
              ) : (
                filteredSatellites.map((sat) => (
                  <div
                    key={sat.satid}
                    className={`p-3 rounded-lg cursor-pointer transition-all duration-200 border ${
                      selectedSatellite?.satid === sat.satid
                        ? "bg-primary/20 border-primary shadow-glow-primary"
                        : "bg-secondary/30 border-border hover:bg-secondary/50"
                    }`}
                    onClick={() => handleSatelliteSelection(sat)}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold text-sm">{sat.satname}</h3>
                      <Badge
                        variant={getVisibilityBadgeVariant(sat.visibility)}
                        className="text-xs"
                      >
                        {sat.visibility || "Unknown"}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground space-y-1">
                      <div className="flex justify-between">
                        <span>ID:</span>
                        <span>{sat.satid}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Lat:</span>
                        <span>{sat.satlat.toFixed(2)}°</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Lng:</span>
                        <span>{sat.satlng.toFixed(2)}°</span>
                      </div>
                      {sat.satalt && (
                        <div className="flex justify-between">
                          <span>Alt:</span>
                          <span>{sat.satalt.toFixed(1)} km</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Main Map Area */}
          <Card className="lg:col-span-3 h-[600px] bg-card/30 backdrop-blur-sm border-border overflow-hidden">
            <CardContent className="p-0 h-full w-full">
              <MapboxMap
                satellites={satelliteData}
                selectedSatellite={selectedSatellite}
                userLocation={userLocation}
                satellitePredictions={satellitePredictions}
                showPredictions={satellitePredictions.length > 0}
              />
            </CardContent>
          </Card>
        </div>

        {/* Selected Satellite Details */}
        {selectedSatellite && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
            {/* Satellite Details */}
            <Card className="lg:col-span-2 bg-card/50 backdrop-blur-sm border-border">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Satellite className="w-5 h-5 text-primary" />
                  {selectedSatellite.satname}
                  <Badge
                    className="ml-auto"
                    variant={getVisibilityBadgeVariant(
                      selectedSatellite.visibility
                    )}
                  >
                    {selectedSatellite.visibility || "Unknown"}
                  </Badge>
                  {loadingPredictions && (
                    <RefreshCw className="w-4 h-4 animate-spin text-primary ml-2" />
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                  {selectedSatellite.satalt && (
                    <div className="text-center">
                      <div className="text-2xl font-bold text-primary">
                        {selectedSatellite.satalt.toFixed(1)}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Altitude (km)
                      </div>
                    </div>
                  )}
                  {selectedSatellite.speed && (
                    <div className="text-center">
                      <div className="text-2xl font-bold text-accent">
                        {selectedSatellite.speed.toFixed(2)}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Speed (km/s)
                      </div>
                    </div>
                  )}
                  {selectedSatellite.elevation !== undefined && (
                    <div className="text-center">
                      <div className="text-2xl font-bold text-primary-glow">
                        {selectedSatellite.elevation.toFixed(1)}°
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Elevation
                      </div>
                    </div>
                  )}
                  {selectedSatellite.azimuth !== undefined && (
                    <div className="text-center">
                      <div className="text-2xl font-bold text-accent">
                        {selectedSatellite.azimuth.toFixed(1)}°
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Azimuth
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Satellite ID:</span>
                    <span className="ml-2 font-mono">
                      {selectedSatellite.satid}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Latitude:</span>
                    <span className="ml-2 font-mono">
                      {selectedSatellite.satlat.toFixed(4)}°
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Longitude:</span>
                    <span className="ml-2 font-mono">
                      {selectedSatellite.satlng.toFixed(4)}°
                    </span>
                  </div>
                  {selectedSatellite.ra !== undefined && (
                    <div>
                      <span className="text-muted-foreground">
                        Right Ascension:
                      </span>
                      <span className="ml-2 font-mono">
                        {selectedSatellite.ra.toFixed(2)}°
                      </span>
                    </div>
                  )}
                  {selectedSatellite.dec !== undefined && (
                    <div>
                      <span className="text-muted-foreground">
                        Declination:
                      </span>
                      <span className="ml-2 font-mono">
                        {selectedSatellite.dec.toFixed(2)}°
                      </span>
                    </div>
                  )}
                </div>

                {/* Prediction Status */}
                <div className="mt-4 p-3 bg-secondary/20 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Radio className="w-4 h-4 text-primary" />
                    <span className="font-semibold">Orbital Path</span>
                    {loadingPredictions && (
                      <RefreshCw className="w-4 h-4 animate-spin text-primary" />
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {loadingPredictions
                      ? "Calculating orbital predictions..."
                      : satellitePredictions.length > 0
                      ? `Showing ${satellitePredictions.length} prediction points (30 minutes)`
                      : "No orbital prediction data available"}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Visual Passes */}
            <Card className="bg-card/50 backdrop-blur-sm border-border">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="w-5 h-5 text-primary" />
                  Visual Passes
                  {loadingPasses && (
                    <RefreshCw className="w-4 h-4 animate-spin text-primary ml-2" />
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loadingPasses ? (
                  <div className="flex items-center justify-center py-8">
                    <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                    <span className="text-muted-foreground">
                      Loading passes...
                    </span>
                  </div>
                ) : visualPasses &&
                  visualPasses.passes &&
                  visualPasses.passes.length > 0 ? (
                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {visualPasses.passes
                      .slice(0, 5)
                      .map((pass: any, index: number) => (
                        <div
                          key={index}
                          className="p-3 bg-secondary/20 rounded-lg"
                        >
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-sm font-semibold">
                              Pass #{index + 1}
                            </span>
                            <Badge variant="outline" className="text-xs">
                              {pass.duration
                                ? `${Math.round(pass.duration / 60)}min`
                                : "N/A"}
                            </Badge>
                          </div>
                          <div className="text-xs space-y-1">
                            {pass.startUTC && (
                              <div>
                                <span className="text-muted-foreground">
                                  Start:
                                </span>
                                <span className="ml-1">
                                  {new Date(
                                    pass.startUTC * 1000
                                  ).toLocaleString()}
                                </span>
                              </div>
                            )}
                            {pass.maxEl !== undefined && (
                              <div>
                                <span className="text-muted-foreground">
                                  Max Elevation:
                                </span>
                                <span className="ml-1">
                                  {pass.maxEl.toFixed(1)}°
                                </span>
                              </div>
                            )}
                            {pass.mag !== undefined && (
                              <div>
                                <span className="text-muted-foreground">
                                  Magnitude:
                                </span>
                                <span className="ml-1">
                                  {pass.mag.toFixed(1)}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    No visible passes found in the next 7 days
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

export default SatelliteMap;