import { LINE_LIST } from '../data/stations.js';
import { getTrackPoints } from '../engine/railEngine.js';

const GOOGLE_DARK_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#0c1220' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0c1220' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#7c8ba6' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#060a14' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#182236' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#22314d' }] },
  { featureType: 'transit.line', elementType: 'geometry', stylers: [{ color: '#2b3d5e' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] }
];

export class MapController {
  constructor({ onStationSelect, onTrainSelect, onMapClick }) {
    this.onStationSelect = onStationSelect;
    this.onTrainSelect = onTrainSelect;
    this.onMapClick = onMapClick;
    this.engine = 'leaflet'; // 'leaflet' | 'google'
    this.mapStyle = 'dark'; // 'dark' | 'standard' | 'satellite'

    // Leaflet state
    this.lMap = null;
    this.lTileLayer = null;
    this.lLayers = {
      lines: new Map(),
      stations: [],
      userMarker: null,
      radiusCircle: null,
      connectorLine: null,
      trains: new Map()
    };

    // Google Maps state
    this.gMap = null;
    this.gLayers = {
      lines: new Map(),
      stations: [],
      userMarker: null,
      radiusCircle: null,
      connectorLine: null,
      trains: new Map()
    };

    this.lastCenter = { lat: 43.812, lng: 143.9035 };
    this.lastZoom = 11;
    this.activeLineFilter = 'all';
  }

  initLeaflet() {
    const el = document.getElementById('leaflet-map');
    if (this.lMap) return;

    this.lMap = L.map(el, {
      center: [this.lastCenter.lat, this.lastCenter.lng],
      zoom: this.lastZoom,
      zoomControl: false,
      attributionControl: false
    });

    this.setMapStyle(this.mapStyle);
    this._drawLeafletBaseRoutes();

    this.lMap.on('click', (ev) => {
      this.onMapClick?.(ev.latlng.lat, ev.latlng.lng);
    });
  }

  setMapStyle(style) {
    this.mapStyle = style;
    const lEl = document.getElementById('leaflet-map');
    if (lEl) {
      lEl.classList.toggle('map-style-dark', style === 'dark');
    }

    if (this.lMap) {
      if (this.lTileLayer) {
        this.lMap.removeLayer(this.lTileLayer);
      }

      if (style === 'satellite') {
        this.lTileLayer = L.tileLayer(
          'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg',
          { maxZoom: 18, attribution: '国土地理院 航空写真' }
        ).addTo(this.lMap);
      } else if (style === 'standard') {
        this.lTileLayer = L.tileLayer(
          'https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png',
          { maxZoom: 18, attribution: '国土地理院 標準地図' }
        ).addTo(this.lMap);
      } else {
        this.lTileLayer = L.tileLayer(
          'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',
          { maxZoom: 18, attribution: '国土地理院 淡色地図' }
        ).addTo(this.lMap);
      }
      this.lTileLayer.bringToBack();
    }

    if (this.gMap && window.google?.maps) {
      if (style === 'satellite') {
        this.gMap.setOptions({ mapTypeId: 'hybrid', styles: null });
      } else if (style === 'standard') {
        this.gMap.setOptions({ mapTypeId: 'roadmap', styles: [] });
      } else {
        this.gMap.setOptions({ mapTypeId: 'roadmap', styles: GOOGLE_DARK_STYLE });
      }
    }
  }

  _drawLeafletBaseRoutes() {
    for (const line of LINE_LIST) {
      const latlngs = getTrackPoints(line.id);
      const glow = L.polyline(latlngs, {
        color: line.color,
        weight: 8,
        opacity: 0.22,
        lineJoin: 'round'
      }).addTo(this.lMap);

      const core = L.polyline(latlngs, {
        color: line.color,
        weight: 3.2,
        opacity: 0.92,
        lineJoin: 'round'
      }).addTo(this.lMap);

      this.lLayers.lines.set(line.id, { glow, core });

      for (const st of line.stations) {
        const marker = L.circleMarker([st.lat, st.lng], {
          radius: st.major ? 5.5 : 3.2,
          color: '#070B14',
          weight: st.major ? 2 : 1.2,
          fillColor: st.major ? '#F8FAFC' : line.color,
          fillOpacity: 1
        }).addTo(this.lMap);

        marker.bindTooltip(`${st.name} (${st.code})`, {
          direction: 'top',
          offset: [0, -6],
          className: 'rail-tooltip'
        });

        marker.on('click', () => {
          this.onStationSelect?.(line.id, st.id);
        });

        this.lLayers.stations.push({ lineId: line.id, station: st, marker });
      }
    }
  }

  async enableGoogleMaps(apiKey) {
    if (!apiKey) return { ok: false, message: 'APIキーを入力してください' };

    try {
      await this._loadGoogleMapsScript(apiKey);
      const lEl = document.getElementById('leaflet-map');
      const gEl = document.getElementById('google-map');

      if (this.lMap) {
        const c = this.lMap.getCenter();
        this.lastCenter = { lat: c.lat, lng: c.lng };
        this.lastZoom = this.lMap.getZoom();
      }

      lEl.classList.add('hidden');
      gEl.classList.remove('hidden');

      this.gMap = new google.maps.Map(gEl, {
        center: this.lastCenter,
        zoom: this.lastZoom,
        styles: GOOGLE_DARK_STYLE,
        disableDefaultUI: true,
        gestureHandling: 'greedy',
        backgroundColor: '#070B14'
      });

      this.gMap.addListener('click', (ev) => {
        if (ev.latLng) {
          this.onMapClick?.(ev.latLng.lat(), ev.latLng.lng());
        }
      });

      this.engine = 'google';
      this.setMapStyle(this.mapStyle);
      this._drawGoogleBaseRoutes();
      this.setLineFilter(this.activeLineFilter);
      return { ok: true, message: 'Google Maps に切り替えました' };
    } catch (err) {
      return { ok: false, message: `Google Maps の読み込みに失敗しました: ${err.message}` };
    }
  }

  _loadGoogleMapsScript(apiKey) {
    if (window.google?.maps) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const existing = document.getElementById('gmaps-sdk-script');
      if (existing) existing.remove();

      const script = document.createElement('script');
      script.id = 'gmaps-sdk-script';
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&language=ja&region=JP`;
      script.async = true;
      script.defer = true;
      script.onload = () => {
        if (window.google?.maps) resolve();
        else reject(new Error('Google Maps API が初期化されませんでした'));
      };
      script.onerror = () => reject(new Error('ネットワークまたはAPIキーエラー'));
      document.head.appendChild(script);
    });
  }

  _drawGoogleBaseRoutes() {
    this.gLayers.lines.clear();
    this.gLayers.stations = [];

    for (const line of LINE_LIST) {
      const path = getTrackPoints(line.id).map(([lat, lng]) => ({ lat, lng }));
      const poly = new google.maps.Polyline({
        path,
        strokeColor: line.color,
        strokeOpacity: 0.92,
        strokeWeight: 3.5,
        map: this.gMap
      });
      this.gLayers.lines.set(line.id, poly);

      for (const st of line.stations) {
        const marker = new google.maps.Marker({
          position: { lat: st.lat, lng: st.lng },
          map: this.gMap,
          title: `${st.name} (${st.code})`,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: st.major ? 5.5 : 3.2,
            fillColor: st.major ? '#F8FAFC' : line.color,
            fillOpacity: 1,
            strokeColor: '#070B14',
            strokeWeight: st.major ? 2 : 1.2
          }
        });
        marker.addListener('click', () => {
          this.onStationSelect?.(line.id, st.id);
        });
        this.gLayers.stations.push({ lineId: line.id, station: st, marker });
      }
    }
  }

  setLineFilter(lineFilter) {
    this.activeLineFilter = lineFilter;

    if (this.engine === 'leaflet' && this.lMap) {
      for (const [id, layers] of this.lLayers.lines.entries()) {
        const visible = lineFilter === 'all' || lineFilter === id;
        layers.core.setStyle({ opacity: visible ? 0.92 : 0.14 });
        layers.glow.setStyle({ opacity: visible ? 0.22 : 0.03 });
      }
      for (const item of this.lLayers.stations) {
        const visible = lineFilter === 'all' || lineFilter === item.lineId;
        item.marker.setStyle({ fillOpacity: visible ? 1 : 0.15, opacity: visible ? 1 : 0.15 });
      }
    } else if (this.engine === 'google' && this.gMap) {
      for (const [id, poly] of this.gLayers.lines.entries()) {
        const visible = lineFilter === 'all' || lineFilter === id;
        poly.setOptions({ strokeOpacity: visible ? 0.92 : 0.15 });
      }
      for (const item of this.gLayers.stations) {
        const visible = lineFilter === 'all' || lineFilter === item.lineId;
        item.marker.setVisible(visible);
      }
    }
  }

  panTo(lat, lng, zoom = null) {
    this.lastCenter = { lat, lng };
    if (zoom) this.lastZoom = zoom;

    if (this.engine === 'leaflet' && this.lMap) {
      this.lMap.flyTo([lat, lng], zoom ?? this.lMap.getZoom(), { duration: 0.7 });
    } else if (this.engine === 'google' && this.gMap) {
      this.gMap.panTo({ lat, lng });
      if (zoom) this.gMap.setZoom(zoom);
    }
  }

  updateUserAndRadar(userLat, userLng, proximity) {
    const inside = proximity.isWithin5km;
    const accent = inside ? '#38BDF8' : '#F43F5E';

    if (this.engine === 'leaflet' && this.lMap) {
      if (!this.lLayers.radiusCircle) {
        this.lLayers.radiusCircle = L.circle([userLat, userLng], {
          radius: 5000,
          color: accent,
          weight: 1.5,
          dashArray: '6 6',
          fillColor: accent,
          fillOpacity: 0.08
        }).addTo(this.lMap);
      } else {
        this.lLayers.radiusCircle.setLatLng([userLat, userLng]);
        this.lLayers.radiusCircle.setStyle({ color: accent, fillColor: accent });
      }

      if (!this.lLayers.userMarker) {
        const icon = L.divIcon({
          className: 'user-pulse-icon',
          html: '<div class="user-dot-ring"></div><div class="user-dot-core"></div>',
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        });
        this.lLayers.userMarker = L.marker([userLat, userLng], { icon, zIndexOffset: 900 }).addTo(this.lMap);
      } else {
        this.lLayers.userMarker.setLatLng([userLat, userLng]);
      }

      if (this.lLayers.connectorLine) {
        this.lMap.removeLayer(this.lLayers.connectorLine);
        this.lLayers.connectorLine = null;
      }
      if (inside && proximity.closestTrack?.point) {
        this.lLayers.connectorLine = L.polyline(
          [
            [userLat, userLng],
            [proximity.closestTrack.point.lat, proximity.closestTrack.point.lng]
          ],
          {
            color: proximity.closestTrack.line.color,
            weight: 2,
            dashArray: '4 5',
            opacity: 0.85
          }
        ).addTo(this.lMap);
      }
    } else if (this.engine === 'google' && this.gMap) {
      const pos = { lat: userLat, lng: userLng };
      if (!this.gLayers.radiusCircle) {
        this.gLayers.radiusCircle = new google.maps.Circle({
          map: this.gMap,
          center: pos,
          radius: 5000,
          strokeColor: accent,
          strokeOpacity: 0.75,
          strokeWeight: 1.5,
          fillColor: accent,
          fillOpacity: 0.09
        });
      } else {
        this.gLayers.radiusCircle.setCenter(pos);
        this.gLayers.radiusCircle.setOptions({ strokeColor: accent, fillColor: accent });
      }

      if (!this.gLayers.userMarker) {
        this.gLayers.userMarker = new google.maps.Marker({
          position: pos,
          map: this.gMap,
          zIndex: 900,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 7,
            fillColor: '#38BDF8',
            fillOpacity: 1,
            strokeColor: '#FFFFFF',
            strokeWeight: 2.5
          }
        });
      } else {
        this.gLayers.userMarker.setPosition(pos);
      }

      if (this.gLayers.connectorLine) {
        this.gLayers.connectorLine.setMap(null);
        this.gLayers.connectorLine = null;
      }
      if (inside && proximity.closestTrack?.point) {
        this.gLayers.connectorLine = new google.maps.Polyline({
          map: this.gMap,
          path: [pos, proximity.closestTrack.point],
          strokeColor: proximity.closestTrack.line.color,
          strokeOpacity: 0.85,
          strokeWeight: 2
        });
      }
    }
  }

  updateLiveTrains(liveTrains) {
    const activeIds = new Set(liveTrains.map((t) => t.train.id));

    if (this.engine === 'leaflet' && this.lMap) {
      for (const [id, marker] of this.lLayers.trains.entries()) {
        if (!activeIds.has(id)) {
          this.lMap.removeLayer(marker);
          this.lLayers.trains.delete(id);
        }
      }

      for (const item of liveTrains) {
        const id = item.train.id;
        const delayTag = item.isDelayed
          ? `<span class="train-pin-delay">+${item.delayMin}分</span>`
          : '';
        const html = `
          <div class="train-pin ${item.isDelayed ? 'is-delayed' : ''}" style="--pin-color:${item.categoryMeta.color}; --line-color:${item.line.color}">
            <span class="train-pin-badge">${item.categoryMeta.short}</span>
            <span class="train-pin-name">${item.train.name.replace(/^特急\s?|^特別快速\s?|^快速\s?|^普通\s?/, '').slice(0, 7)}</span>
            ${delayTag}
          </div>
        `;
        const icon = L.divIcon({
          className: 'train-pin-wrapper',
          html,
          iconSize: [item.isDelayed ? 132 : 96, 26],
          iconAnchor: [item.isDelayed ? 66 : 48, 13]
        });

        if (this.lLayers.trains.has(id)) {
          const marker = this.lLayers.trains.get(id);
          marker.setLatLng([item.lat, item.lng]);
          marker.setIcon(icon);
        } else {
          const marker = L.marker([item.lat, item.lng], { icon, zIndexOffset: 750 }).addTo(this.lMap);
          marker.on('click', () => this.onTrainSelect?.(item.train.id));
          this.lLayers.trains.set(id, marker);
        }
      }
    } else if (this.engine === 'google' && this.gMap) {
      for (const [id, marker] of this.gLayers.trains.entries()) {
        if (!activeIds.has(id)) {
          marker.setMap(null);
          this.gLayers.trains.delete(id);
        }
      }

      for (const item of liveTrains) {
        const id = item.train.id;
        const pos = { lat: item.lat, lng: item.lng };
        const labelText = item.isDelayed ? `+${item.delayMin}` : item.categoryMeta.short;
        if (this.gLayers.trains.has(id)) {
          const m = this.gLayers.trains.get(id);
          m.setPosition(pos);
          m.setTitle(`${item.train.name}${item.isDelayed ? `【+${item.delayMin}分遅れ】` : ''}（${item.statusText}）`);
        } else {
          const marker = new google.maps.Marker({
            position: pos,
            map: this.gMap,
            zIndex: item.isDelayed ? 820 : 750,
            title: `${item.train.name}${item.isDelayed ? `【+${item.delayMin}分遅れ】` : ''}（${item.statusText}）`,
            label: {
              text: labelText,
              color: '#FFFFFF',
              fontSize: '10px',
              fontWeight: '700'
            },
            icon: {
              path: google.maps.SymbolPath.CIRCLE,
              scale: item.isDelayed ? 14 : 13,
              fillColor: item.isDelayed ? '#EF4444' : item.categoryMeta.color,
              fillOpacity: 0.96,
              strokeColor: item.isDelayed ? '#FEF08A' : '#FFFFFF',
              strokeWeight: 2.2
            }
          });
          marker.addListener('click', () => this.onTrainSelect?.(item.train.id));
          this.gLayers.trains.set(id, marker);
        }
      }
    }
  }
}
