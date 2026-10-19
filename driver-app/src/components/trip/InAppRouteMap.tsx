import React, { useMemo, useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Modal,
  Platform,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

interface Coords {
  lat: number;
  lon: number;
}

interface InAppRouteMapProps {
  pickupCoords?: Coords | null;
  dropCoords?: Coords | null;
  polyline?: [number, number][]; // [lat, lon][]
  pickupLabel?: string;
  dropLabel?: string;
  distanceKm?: number | null;
  durationFormatted?: string | null;
  isDark?: boolean;
  height?: number;
  allowExpand?: boolean;
}

export const InAppRouteMap: React.FC<InAppRouteMapProps> = ({
  pickupCoords,
  dropCoords,
  polyline = [],
  pickupLabel = 'Pickup Location',
  dropLabel = 'Drop-off Destination',
  distanceKm,
  durationFormatted,
  isDark = true,
  height = 230,
  allowExpand = true,
}) => {
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [mapMode, setMapMode] = useState<'standard' | 'satellite'>('standard');

  const webViewRef = useRef<WebView>(null);
  const modalWebViewRef = useRef<WebView>(null);

  // Default center if no coordinates (e.g., India center approx)
  const defaultCenter = [20.5937, 78.9629];

  // Tile layers
  // Standard: CartoDB Dark Matter / Positron
  // Satellite: Esri World Imagery (high-resolution global satellite basemap)
  const standardTileUrl = isDark
    ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
    : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

  const satelliteTileUrl =
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

  const buildHtml = useCallback(
    (isModalView: boolean) => {
      const pickupJson = pickupCoords ? JSON.stringify([pickupCoords.lat, pickupCoords.lon]) : 'null';
      const dropJson = dropCoords ? JSON.stringify([dropCoords.lat, dropCoords.lon]) : 'null';
      const polylineJson = JSON.stringify(polyline);
      const safePickupLabel = JSON.stringify(pickupLabel || 'Pickup');
      const safeDropLabel = JSON.stringify(dropLabel || 'Drop-off');

      return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body, #map {
      width: 100%;
      height: 100%;
      background: ${isDark ? '#0b1120' : '#f8fafc'};
      overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      user-select: none;
      -webkit-user-select: none;
    }
    .leaflet-control-attribution {
      font-size: 8px !important;
      background: rgba(0,0,0,0.4) !important;
      color: rgba(255,255,255,0.4) !important;
      padding: 1px 4px !important;
      border-radius: 4px;
      margin: 4px !important;
    }
    .leaflet-control-zoom {
      display: none !important;
    }

    /* Custom Pulsing Markers */
    .pin-container {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .pin-pulse {
      position: absolute;
      width: 38px;
      height: 38px;
      border-radius: 50%;
      animation: pulse 2.2s infinite cubic-bezier(0.25, 0.46, 0.45, 0.94);
      pointer-events: none;
    }
    .pickup-pulse {
      background: rgba(16, 185, 129, 0.35);
      border: 1.5px solid #10b981;
    }
    .drop-pulse {
      background: rgba(239, 68, 68, 0.35);
      border: 1.5px solid #ef4444;
    }
    .pin-core {
      position: relative;
      width: 26px;
      height: 26px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 11px;
      color: #ffffff;
      border: 2.5px solid #ffffff;
      box-shadow: 0 4px 12px rgba(0,0,0,0.5);
      z-index: 10;
    }
    .pickup-core {
      background: linear-gradient(135deg, #10b981, #047857);
    }
    .drop-core {
      background: linear-gradient(135deg, #ef4444, #b91c1c);
    }
    .pin-badge {
      position: absolute;
      top: -18px;
      background: rgba(15, 23, 42, 0.88);
      color: #ffffff;
      font-size: 9px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 8px;
      white-space: nowrap;
      border: 1px solid rgba(255,255,255,0.15);
      box-shadow: 0 2px 6px rgba(0,0,0,0.3);
      pointer-events: none;
    }
    @keyframes pulse {
      0% { transform: scale(0.6); opacity: 1; }
      100% { transform: scale(1.7); opacity: 0; }
    }

    /* Modern Popup Styling */
    .leaflet-popup-content-wrapper {
      background: ${isDark ? '#1e293b' : '#ffffff'} !important;
      color: ${isDark ? '#f8fafc' : '#0f172a'} !important;
      border-radius: 12px !important;
      padding: 4px 8px !important;
      box-shadow: 0 10px 25px rgba(0,0,0,0.4) !important;
      border: 1px solid ${isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'} !important;
    }
    .leaflet-popup-tip {
      background: ${isDark ? '#1e293b' : '#ffffff'} !important;
    }
    .popup-title {
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 3px;
    }
    .pickup-popup .popup-title { color: #10b981; }
    .drop-popup .popup-title { color: #ef4444; }
    .popup-desc {
      font-size: 11px;
      font-weight: 500;
      line-height: 1.3;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    let map, activeLayer, boundsGroup;

    try {
      map = L.map('map', {
        zoomControl: false,
        attributionControl: true,
        fadeAnimation: true,
        inertia: true,
        zoomAnimation: true
      }).setView(${JSON.stringify(defaultCenter)}, 6);

      const standardLayer = L.tileLayer('${standardTileUrl}', {
        maxZoom: 19,
        subdomains: 'abcd',
        attribution: '&copy; CartoDB & OSM'
      });

      const satelliteLayer = L.tileLayer('${satelliteTileUrl}', {
        maxZoom: 18,
        attribution: '&copy; Esri World Imagery'
      });

      activeLayer = ${mapMode === 'satellite' ? 'satelliteLayer' : 'standardLayer'};
      activeLayer.addTo(map);

      window.switchTileMode = function(mode) {
        if (mode === 'satellite') {
          map.removeLayer(standardLayer);
          satelliteLayer.addTo(map);
        } else {
          map.removeLayer(satelliteLayer);
          standardLayer.addTo(map);
        }
      };

      const pickup = ${pickupJson};
      const drop = ${dropJson};
      const linePts = ${polylineJson};
      const pickupTxt = ${safePickupLabel};
      const dropTxt = ${safeDropLabel};

      const markers = [];

      // Pickup Marker with Custom HTML
      if (pickup && pickup[0] && pickup[1]) {
        const pickupIcon = L.divIcon({
          className: 'custom-marker-wrapper',
          html: '<div class="pin-container" style="width:38px;height:38px;">' +
                '  <div class="pin-pulse pickup-pulse"></div>' +
                '  <div class="pin-core pickup-core">P</div>' +
                '  <div class="pin-badge">PICKUP</div>' +
                '</div>',
          iconSize: [38, 38],
          iconAnchor: [19, 19],
          popupAnchor: [0, -18]
        });
        const pMarker = L.marker(pickup, { icon: pickupIcon })
          .bindPopup('<div class="pickup-popup"><div class="popup-title">● Pickup Stop</div><div class="popup-desc">' + pickupTxt + '</div></div>')
          .addTo(map);
        markers.push(pMarker);
      }

      // Drop-off Marker with Custom HTML
      if (drop && drop[0] && drop[1]) {
        const dropIcon = L.divIcon({
          className: 'custom-marker-wrapper',
          html: '<div class="pin-container" style="width:38px;height:38px;">' +
                '  <div class="pin-pulse drop-pulse"></div>' +
                '  <div class="pin-core drop-core">D</div>' +
                '  <div class="pin-badge">DESTINATION</div>' +
                '</div>',
          iconSize: [38, 38],
          iconAnchor: [19, 19],
          popupAnchor: [0, -18]
        });
        const dMarker = L.marker(drop, { icon: dropIcon })
          .bindPopup('<div class="drop-popup"><div class="popup-title">● Destination</div><div class="popup-desc">' + dropTxt + '</div></div>')
          .addTo(map);
        markers.push(dMarker);
      }

      let routeLayer = null;

      // Draw high-fidelity polyline
      if (linePts && linePts.length > 1) {
        // Neon ambient outer glow
        L.polyline(linePts, {
          color: '${isDark ? '#0284c7' : '#0369a1'}',
          weight: ${isModalView ? 8 : 6},
          opacity: 0.35,
          lineCap: 'round',
          lineJoin: 'round'
        }).addTo(map);

        // Core pathway
        routeLayer = L.polyline(linePts, {
          color: '${isDark ? '#38bdf8' : '#0284c7'}',
          weight: ${isModalView ? 5 : 4},
          opacity: 0.95,
          lineCap: 'round',
          lineJoin: 'round'
        }).addTo(map);

        boundsGroup = routeLayer;
        map.fitBounds(routeLayer.getBounds(), {
          padding: [${isModalView ? '60, 60' : '35, 35'}],
          maxZoom: 16,
          animate: true
        });
      } else if (markers.length > 1) {
        const group = L.featureGroup(markers);
        L.polyline([pickup, drop], {
          color: '#64748b',
          weight: 3,
          dashArray: '6, 8',
          opacity: 0.8
        }).addTo(map);
        boundsGroup = group;
        map.fitBounds(group.getBounds(), {
          padding: [45, 45],
          maxZoom: 15,
          animate: true
        });
      } else if (markers.length === 1) {
        map.setView(markers[0].getLatLng(), 14);
      }

      // External Recenter Bridge
      window.recenterRoute = function() {
        if (boundsGroup) {
          map.fitBounds(boundsGroup.getBounds(), {
            padding: [${isModalView ? '60, 60' : '40, 40'}],
            maxZoom: 16,
            animate: true
          });
        }
      };

      window.zoomInMap = function() { map.zoomIn(); };
      window.zoomOutMap = function() { map.zoomOut(); };

    } catch(err) {
      console.error(err);
    }
  </script>
</body>
</html>
      `;
    },
    [pickupCoords, dropCoords, polyline, pickupLabel, dropLabel, isDark, mapMode]
  );

  const inlineHtml = useMemo(() => buildHtml(false), [buildHtml]);
  const modalHtml = useMemo(() => buildHtml(true), [buildHtml]);

  const handleRecenter = (isModal = false) => {
    const targetRef = isModal ? modalWebViewRef.current : webViewRef.current;
    targetRef?.injectJavaScript('if(window.recenterRoute) { window.recenterRoute(); } true;');
  };

  const handleZoom = (direction: 'in' | 'out', isModal = false) => {
    const targetRef = isModal ? modalWebViewRef.current : webViewRef.current;
    if (direction === 'in') {
      targetRef?.injectJavaScript('if(window.zoomInMap) { window.zoomInMap(); } true;');
    } else {
      targetRef?.injectJavaScript('if(window.zoomOutMap) { window.zoomOutMap(); } true;');
    }
  };

  const toggleSatelliteMode = (isModal = false) => {
    const nextMode = mapMode === 'standard' ? 'satellite' : 'standard';
    setMapMode(nextMode);
    const targetRef = isModal ? modalWebViewRef.current : webViewRef.current;
    targetRef?.injectJavaScript(
      `if(window.switchTileMode) { window.switchTileMode('${nextMode}'); } true;`
    );
  };

  return (
    <>
      <View
        style={[
          styles.container,
          {
            height,
            backgroundColor: isDark ? '#0b1120' : '#f8fafc',
            borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)',
          },
        ]}
      >
        <WebView
          ref={webViewRef}
          source={{ html: inlineHtml }}
          style={styles.webview}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          startInLoadingState={false}
          onLoadEnd={() => setLoading(false)}
          originWhitelist={['*']}
          scrollEnabled={false}
          androidLayerType="hardware"
        />

        {loading && (
          <View
            style={[
              styles.loadingOverlay,
              {
                backgroundColor: isDark
                  ? 'rgba(11, 17, 32, 0.92)'
                  : 'rgba(248, 250, 252, 0.92)',
              },
            ]}
          >
            <ActivityIndicator size="small" color="#10b981" />
            <Text style={[styles.loadingText, { color: isDark ? '#94a3b8' : '#64748b' }]}>
              Rendering route path...
            </Text>
          </View>
        )}

        {/* Top-Right Telemetry Badge */}
        {(distanceKm != null || durationFormatted) && (
          <View
            style={[
              styles.telemetryBadge,
              isDark ? styles.glassDark : styles.glassLight,
            ]}
          >
            <View style={styles.pulseDot} />
            <Text
              style={[styles.telemetryText, { color: isDark ? '#f1f5f9' : '#0f172a' }]}
            >
              {distanceKm != null ? `${distanceKm} km` : ''}
              {distanceKm != null && durationFormatted ? ' • ' : ''}
              {durationFormatted || ''}
            </Text>
          </View>
        )}

        {/* Floating In-Map Action Controls */}
        <View style={styles.floatingControlsCol}>
          {/* Recenter Button */}
          <TouchableOpacity
            style={[styles.actionBtn, isDark ? styles.glassDark : styles.glassLight]}
            activeOpacity={0.7}
            onPress={() => handleRecenter(false)}
          >
            <Text style={[styles.actionBtnIcon, { color: isDark ? '#38bdf8' : '#0284c7' }]}>
              ⌖
            </Text>
          </TouchableOpacity>

          {/* Satellite Layer Switcher */}
          <TouchableOpacity
            style={[
              styles.actionBtn,
              isDark ? styles.glassDark : styles.glassLight,
              mapMode === 'satellite' && styles.actionBtnActive,
            ]}
            activeOpacity={0.7}
            onPress={() => toggleSatelliteMode(false)}
          >
            <Text style={styles.actionBtnEmoji}>
              {mapMode === 'satellite' ? '🛰️' : '🗺️'}
            </Text>
          </TouchableOpacity>

          {/* Fullscreen Expand Button */}
          {allowExpand && (
            <TouchableOpacity
              style={[styles.actionBtn, isDark ? styles.glassDark : styles.glassLight]}
              activeOpacity={0.7}
              onPress={() => setModalVisible(true)}
            >
              <Text style={[styles.actionBtnIcon, { color: isDark ? '#f8fafc' : '#0f172a' }]}>
                ⤢
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Interactive Tap Hint Bar */}
        <View
          style={[
            styles.bottomHintBar,
            {
              backgroundColor: isDark
                ? 'rgba(15, 23, 42, 0.75)'
                : 'rgba(255, 255, 255, 0.85)',
            },
          ]}
        >
          <Text style={[styles.hintText, { color: isDark ? '#94a3b8' : '#64748b' }]}>
            Tap pins for address • Pinch to zoom • Tap ⤢ to expand
          </Text>
        </View>
      </View>

      {/* Fullscreen Route Modal (Tier-1 Ride Hailing Map View) */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setModalVisible(false)}
      >
        <SafeAreaView
          style={[
            styles.modalContainer,
            { backgroundColor: isDark ? '#0b1120' : '#f8fafc' },
          ]}
        >
          <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

          {/* Modal Header Bar */}
          <View
            style={[
              styles.modalHeader,
              {
                backgroundColor: isDark ? '#0f172a' : '#ffffff',
                borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : '#e2e8f0',
              },
            ]}
          >
            <View style={styles.modalHeaderLeft}>
              <Text style={[styles.modalTitle, { color: isDark ? '#f8fafc' : '#0f172a' }]}>
                Trip Route Map
              </Text>
              <Text style={[styles.modalSubtitle, { color: isDark ? '#94a3b8' : '#64748b' }]}>
                {distanceKm != null ? `${distanceKm} km driving distance` : 'In-App Navigation'}
                {durationFormatted ? ` • ~${durationFormatted}` : ''}
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.modalCloseBtn,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#f1f5f9' },
              ]}
              onPress={() => setModalVisible(false)}
            >
              <Text style={[styles.modalCloseText, { color: isDark ? '#f8fafc' : '#0f172a' }]}>
                ✕
              </Text>
            </TouchableOpacity>
          </View>

          {/* Fullscreen Map WebView */}
          <View style={styles.modalMapWrap}>
            <WebView
              ref={modalWebViewRef}
              source={{ html: modalHtml }}
              style={styles.webview}
              javaScriptEnabled={true}
              domStorageEnabled={true}
              originWhitelist={['*']}
              scrollEnabled={true}
              androidLayerType="hardware"
            />

            {/* Modal Floating Quick Controls */}
            <View style={styles.modalControlsCol}>
              <TouchableOpacity
                style={[styles.modalActionBtn, isDark ? styles.glassDark : styles.glassLight]}
                onPress={() => handleRecenter(true)}
              >
                <Text style={[styles.actionBtnIcon, { color: isDark ? '#38bdf8' : '#0284c7' }]}>
                  ⌖
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modalActionBtn,
                  isDark ? styles.glassDark : styles.glassLight,
                  mapMode === 'satellite' && styles.actionBtnActive,
                ]}
                onPress={() => toggleSatelliteMode(true)}
              >
                <Text style={styles.actionBtnEmoji}>
                  {mapMode === 'satellite' ? '🛰️' : '🗺️'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalActionBtn, isDark ? styles.glassDark : styles.glassLight]}
                onPress={() => handleZoom('in', true)}
              >
                <Text style={[styles.zoomText, { color: isDark ? '#f8fafc' : '#0f172a' }]}>
                  +
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalActionBtn, isDark ? styles.glassDark : styles.glassLight]}
                onPress={() => handleZoom('out', true)}
              >
                <Text style={[styles.zoomText, { color: isDark ? '#f8fafc' : '#0f172a' }]}>
                  −
                </Text>
              </TouchableOpacity>
            </View>

            {/* Modal Bottom Route Card */}
            <View
              style={[
                styles.modalBottomCard,
                {
                  backgroundColor: isDark ? 'rgba(15,23,42,0.95)' : 'rgba(255,255,255,0.97)',
                  borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
                },
              ]}
            >
              {/* Pickup stop info */}
              <View style={styles.modalStopRow}>
                <View style={[styles.modalStopDot, { backgroundColor: '#10b981' }]} />
                <View style={styles.modalStopContent}>
                  <Text style={[styles.modalStopLabel, { color: '#10b981' }]}>PICKUP</Text>
                  <Text
                    style={[styles.modalStopValue, { color: isDark ? '#f8fafc' : '#0f172a' }]}
                    numberOfLines={1}
                  >
                    {pickupLabel}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.modalDivider,
                  { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#e2e8f0' },
                ]}
              />

              {/* Drop-off stop info */}
              <View style={styles.modalStopRow}>
                <View style={[styles.modalStopDot, { backgroundColor: '#ef4444' }]} />
                <View style={styles.modalStopContent}>
                  <Text style={[styles.modalStopLabel, { color: '#ef4444' }]}>DESTINATION</Text>
                  <Text
                    style={[styles.modalStopValue, { color: isDark ? '#f8fafc' : '#0f172a' }]}
                    numberOfLines={1}
                  >
                    {dropLabel}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </SafeAreaView>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
    marginVertical: 12,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4,
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: '600',
  },
  glassDark: {
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  glassLight: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderColor: 'rgba(0, 0, 0, 0.08)',
  },
  telemetryBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 5,
    elevation: 4,
  },
  pulseDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#10b981',
    marginRight: 7,
  },
  telemetryText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  floatingControlsCol: {
    position: 'absolute',
    top: 12,
    right: 12,
    gap: 8,
  },
  actionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  actionBtnActive: {
    borderColor: '#38bdf8',
    backgroundColor: 'rgba(56, 189, 248, 0.2)',
  },
  actionBtnIcon: {
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 20,
  },
  actionBtnEmoji: {
    fontSize: 14,
  },
  bottomHintBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingVertical: 5,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  hintText: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.2,
  },

  // Modal Fullscreen Styles
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  modalHeaderLeft: {
    flex: 1,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  modalSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: {
    fontSize: 16,
    fontWeight: '700',
  },
  modalMapWrap: {
    flex: 1,
    position: 'relative',
  },
  modalControlsCol: {
    position: 'absolute',
    top: 16,
    right: 16,
    gap: 10,
  },
  modalActionBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 5,
  },
  zoomText: {
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 24,
  },
  modalBottomCard: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
  },
  modalStopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modalStopDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 10,
  },
  modalStopContent: {
    flex: 1,
  },
  modalStopLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  modalStopValue: {
    fontSize: 13,
    fontWeight: '600',
  },
  modalDivider: {
    height: 1,
    marginVertical: 10,
    marginLeft: 20,
  },
});
