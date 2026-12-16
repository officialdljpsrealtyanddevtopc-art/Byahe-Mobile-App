import React, { useRef, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

export default function OsmMapView({
  style,
  region,
  pickup,
  dropoff,
  riderCoords,
  tripStage,
  onRegionChangeComplete,
  height = 260,
}) {
  const webViewRef = useRef(null);

  const defaultLat = region?.latitude || 14.5995;
  const defaultLng = region?.longitude || 120.9842;
  const zoom = region?.latitudeDelta ? Math.round(14 - Math.log2(region.latitudeDelta / 0.05)) : 13;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
      <style>
        html, body, #map {
          height: 100%;
          margin: 0;
          padding: 0;
          background: #FDF8EE;
        }
        /* Crisp HTML/SVG Philippine street-grid background pattern to ensure zero blank white space */
        #map::before {
          content: "";
          position: absolute;
          top: 0; left: 0; right: 0; bottom: 0;
          background-image: 
            linear-gradient(90deg, rgba(243, 163, 4, 0.07) 1px, transparent 1px),
            linear-gradient(0deg, rgba(243, 163, 4, 0.07) 1px, transparent 1px);
          background-size: 40px 40px;
          z-index: 400;
          pointer-events: none;
        }
        .custom-pin { background: transparent; border: none; }
        .pin-circle {
          width: 32px;
          height: 32px;
          border-radius: 16px;
          background: white;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 10px rgba(0,0,0,0.3);
          border: 3px solid white;
        }
        .pin-dot {
          width: 14px;
          height: 14px;
          border-radius: 7px;
        }
        .rider-pin {
          width: 42px;
          height: 42px;
          border-radius: 21px;
          background: #f3a304;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 14px rgba(243,163,4,0.7);
          border: 3px solid white;
          font-size: 20px;
          transition: transform 0.2s linear; /* Smooth linear transition for movement */
        }
        .rider-pin.arriving {
          animation: pulse-gold 1.5s infinite;
        }
        @keyframes pulse-gold {
          0% { box-shadow: 0 0 0 0 rgba(243, 163, 4, 0.8); }
          70% { box-shadow: 0 0 0 16px rgba(243, 163, 4, 0); }
          100% { box-shadow: 0 0 0 0 rgba(243, 163, 4, 0); }
        }
      </style>
    </head>
    <body>
      <div id="map"></div>
      <script>
        var map = L.map('map', { 
          zoomControl: false, 
          attributionControl: false,
          fadeAnimation: true,
          markerZoomAnimation: true
        }).setView([${defaultLat}, ${defaultLng}], ${Math.max(1, Math.min(18, zoom))});
        
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          subdomains: 'abc'
        }).addTo(map);

        var pickupMarker = null;
        var dropoffMarker = null;
        var riderMarker = null;
        var routePolyline = null;
        var lastTripStage = null;

        function updateMap(data) {
          if (data.center) {
            map.setView([data.center.lat, data.center.lng], data.zoom || map.getZoom(), { animate: true });
          }

          // Pickup Marker
          if (data.pickup) {
            if (!pickupMarker) {
              var pIcon = L.divIcon({
                className: 'custom-pin',
                html: '<div class="pin-circle" style="border-color: #f3a304;"><div class="pin-dot" style="background: #f3a304;"></div></div>',
                iconSize: [32, 32],
                iconAnchor: [16, 16]
              });
              pickupMarker = L.marker([data.pickup.lat, data.pickup.lng], { icon: pIcon }).addTo(map);
            } else {
              pickupMarker.setLatLng([data.pickup.lat, data.pickup.lng]);
            }
            if (data.pickup.name) pickupMarker.bindPopup(data.pickup.name);
          } else if (pickupMarker) {
            map.removeLayer(pickupMarker);
            pickupMarker = null;
          }

          // Dropoff Marker
          if (data.dropoff) {
            if (!dropoffMarker) {
              var dIcon = L.divIcon({
                className: 'custom-pin',
                html: '<div class="pin-circle" style="border-color: #584630;"><div class="pin-dot" style="background: #584630;"></div></div>',
                iconSize: [32, 32],
                iconAnchor: [16, 16]
              });
              dropoffMarker = L.marker([data.dropoff.lat, data.dropoff.lng], { icon: dIcon }).addTo(map);
            } else {
              dropoffMarker.setLatLng([data.dropoff.lat, data.dropoff.lng]);
            }
            if (data.dropoff.name) dropoffMarker.bindPopup(data.dropoff.name);
          } else if (dropoffMarker) {
            map.removeLayer(dropoffMarker);
            dropoffMarker = null;
          }

          // Rider Marker with smooth update
          if (data.riderCoords) {
            var isArriving = data.tripStage === 'arriving';
            if (!riderMarker) {
              var rIcon = L.divIcon({
                className: 'custom-pin',
                html: '<div class="rider-pin ' + (isArriving ? 'arriving' : '') + '">🏍️</div>',
                iconSize: [42, 42],
                iconAnchor: [21, 21]
              });
              riderMarker = L.marker([data.riderCoords.lat, data.riderCoords.lng], { icon: rIcon }).addTo(map);
            } else {
              riderMarker.setLatLng([data.riderCoords.lat, data.riderCoords.lng]);
              if (lastTripStage !== data.tripStage) {
                var pinHtml = '<div class="rider-pin ' + (isArriving ? 'arriving' : '') + '">🏍️</div>';
                riderMarker.setIcon(L.divIcon({
                  className: 'custom-pin',
                  html: pinHtml,
                  iconSize: [42, 42],
                  iconAnchor: [21, 21]
                }));
              }
            }
            lastTripStage = data.tripStage;
          } else if (riderMarker) {
            map.removeLayer(riderMarker);
            riderMarker = null;
          }

          // Route Polyline
          if (data.pickup && data.dropoff) {
            var latlngs = [
              [data.pickup.lat, data.pickup.lng],
              [data.dropoff.lat, data.dropoff.lng]
            ];

            if (!routePolyline) {
              routePolyline = L.polyline(latlngs, { color: '#f3a304', weight: 5, opacity: 0.9, dashArray: '6, 8' }).addTo(map);
            } else {
              routePolyline.setLatLngs(latlngs);
            }
            
            if (!data.center && !data.skipBounds && !riderMarker) {
              var bounds = L.latLngBounds(latlngs);
              map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
            }
          } else if (routePolyline) {
            map.removeLayer(routePolyline);
            routePolyline = null;
          }
        }

        map.on('moveend', function() {
          var center = map.getCenter();
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'regionChange',
            latitude: center.lat,
            longitude: center.lng,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05
          }));
        });
      </script>
    </body>
    </html>
  `;

  useEffect(() => {
    if (webViewRef.current) {
      const payload = JSON.stringify({
        center: region ? { lat: region.latitude, lng: region.longitude } : null,
        pickup: pickup ? { lat: pickup.lat, lng: pickup.lng, name: pickup.name } : null,
        dropoff: dropoff ? { lat: dropoff.lat, lng: dropoff.lng, name: dropoff.name } : null,
        riderCoords: riderCoords ? { lat: riderCoords.lat, lng: riderCoords.lng } : null,
        tripStage: tripStage || 'accepted',
      });
      webViewRef.current.injectJavaScript(`updateMap(${payload}); true;`);
    }
  }, [region, pickup, dropoff, riderCoords, tripStage]);

  const handleMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'regionChange' && onRegionChangeComplete) {
        onRegionChangeComplete(data);
      }
    } catch (e) {
      // ignore
    }
  };

  const containerHeight = height || 260;

  return (
    <View style={[{ width: '100%', height: containerHeight, overflow: 'hidden', backgroundColor: '#FDF8EE' }, style]}>
      <WebView
        ref={webViewRef}
        source={{ html: htmlContent }}
        originWhitelist={['*']}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        mixedContentMode="always"
        androidLayerType="hardware"
        onMessage={handleMessage}
        scrollEnabled={false}
        style={{ flex: 1, height: containerHeight, backgroundColor: 'transparent' }}
      />
    </View>
  );
}
