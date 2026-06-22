"use client";

import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

interface DeformationMapProps {
  buildingsGeoJson: any;
  onSelectBuilding: (buildingData: any) => void;
  selectedBuildingId: string | number | null;
}

export default function DeformationMap({
  buildingsGeoJson,
  onSelectBuilding,
  selectedBuildingId,
}: DeformationMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  
  // 保存建筑物数据的 Map，方便点击时快速查找
  const buildingDataMap = useRef<Map<string, any>>(new Map());
  // 当前选中的建筑物 ID
  const currentSelectedRef = useRef<string | null>(null);

  const [mapLoaded, setMapLoaded] = useState<boolean>(false);

  // 1. 初始化建筑物数据 Map
  useEffect(() => {
    if (buildingsGeoJson && buildingsGeoJson.features) {
      buildingDataMap.current.clear();
      
      // 构建建筑物数据 Map - 使用 feature.id
      buildingsGeoJson.features.forEach((feature: any) => {
        const props = feature.properties || {};
        const fId = feature.id;
        
        if (fId !== undefined && fId !== null) {
          const fIdStr = String(fId);
          // 提取时序数据
          const history: Record<string, number> = {};
          Object.keys(props).forEach(key => {
            if (key.startsWith('D_')) {
              history[key] = props[key];
            }
          });
          
          buildingDataMap.current.set(fIdStr, {
            id: fIdStr,
            properties: props,
            deformRate: props.avg_velocity || 0,
            points: [],
            aggHistory: history,
            hasData: props.has_deformation_data || false,
            pointsCount: props.deformation_points_count || 0,
            analyzedCount: props.analyzed_points_count || 0
          });
        }
      });
      
      if (mapRef.current && mapLoaded) {
        const source = mapRef.current.getSource('buildings-with-deformation') as maplibregl.GeoJSONSource;
        if (source) {
          source.setData(buildingsGeoJson);
        }
      }
    }
  }, [buildingsGeoJson, mapLoaded]);

  // 2. 初始化地图
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const center: [number, number] = [104.0491, 30.6554];

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: center,
      zoom: 16.2,
      pitch: 60,
      bearing: -10,
      attributionControl: false,
    });

    mapRef.current = map;

    map.on('load', () => {
      setMapLoaded(true);

      // 隐藏默认的 3D 建筑图层
      if (map.getLayer('building-3d')) {
        map.setLayoutProperty('building-3d', 'visibility', 'none');
      }

      // 添加建筑物数据源
      map.addSource('buildings-with-deformation', {
        type: 'geojson',
        data: buildingsGeoJson || { type: 'FeatureCollection', features: [] }
      });

      // 图层1：普通建筑物（根据 avg_velocity 着色，仅显示小于0的值，大于0统一按0显示）
      map.addLayer({
        id: 'building-3d-normal',
        source: 'buildings-with-deformation',
        type: 'fill-extrusion',
        minzoom: 12,
        paint: {
          'fill-extrusion-base': ['get', 'render_min_height'],
          'fill-extrusion-height': ['get', 'render_height'],
          'fill-extrusion-color': [
            'case',
            ['coalesce', ['get', 'has_deformation_data'], false],
            [
              'interpolate',
              ['linear'],
              ['min', ['coalesce', ['get', 'avg_velocity'], 0], 0],
              -15, '#780001',
              -12.925, '#b40001',
              -10.9, '#fe0000',
              -8.75, '#ff2600',
              -6.675, '#ff5100',
              -4.575, '#fe9900',
              -2.5, '#ffbb00',
              -0.425, '#eefc2d',
              0, '#e6fa39'
            ],
            '#e2e8f0'
          ],
          'fill-extrusion-opacity': 0.85
        }
      });

      // 图层2：选中的建筑物（高亮显示）
      // 使用 filter 和 ['id'] 表达式控制只显示选中的建筑物
      map.addLayer({
        id: 'building-3d-selected',
        source: 'buildings-with-deformation',
        type: 'fill-extrusion',
        minzoom: 12,
        filter: ['all', ['==', ['id'], '']],  // 初始不显示任何建筑物
        paint: {
          'fill-extrusion-base': ['get', 'render_min_height'],
          'fill-extrusion-height': ['get', 'render_height'],
          'fill-extrusion-color': '#6366f1',
          'fill-extrusion-opacity': 0.95
        }
      });
    });

    // 点击建筑物交互
    map.on('click', 'building-3d-normal', (e) => {
      if (!e.features || e.features.length === 0) return;
      
      const feature = e.features[0];
      // MapLibre 会将 feature.id 作为内部 ID
      const fId = feature.id;

      if (fId !== undefined && fId !== null) {
        const fIdStr = String(fId);
        currentSelectedRef.current = fIdStr;
        
        // 更新选中图层的 filter - 使用 ['id'] 表达式获取 feature 内部 ID
        map.setFilter('building-3d-selected', ['==', ['id'], fId]);
        
        // 通知父组件
        const info = buildingDataMap.current.get(fIdStr);
        if (info) {
          onSelectBuilding(info);
        } else {
          const props = feature.properties || {};
          const history: Record<string, number> = {};
          Object.keys(props).forEach(key => {
            if (key.startsWith('D_')) {
              history[key] = props[key];
            }
          });
          
          onSelectBuilding({
            id: fIdStr,
            properties: props,
            deformRate: props.avg_velocity || 0,
            points: [],
            aggHistory: history,
            hasData: props.has_deformation_data || false,
            pointsCount: props.deformation_points_count || 0,
            analyzedCount: props.analyzed_points_count || 0
          });
        }
      }
    });

    // 点击空白区域取消选中
    map.on('click', (e) => {
      const features = map.queryRenderedFeatures(e.point, {
        layers: ['building-3d-normal']
      });
      if (features.length === 0) {
        map.setFilter('building-3d-selected', ['all', ['==', ['id'], '']]);
        currentSelectedRef.current = null;
        onSelectBuilding(null);
      }
    });

    // 鼠标悬停效果
    map.on('mouseenter', 'building-3d-normal', () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'building-3d-normal', () => {
      map.getCanvas().style.cursor = '';
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // 处理外部选中状态变化
  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    
    const map = mapRef.current;
    
    if (selectedBuildingId !== null && selectedBuildingId !== undefined) {
      const numericId = Number(selectedBuildingId);
      const filterId = isNaN(numericId) ? selectedBuildingId : numericId;
      map.setFilter('building-3d-selected', ['==', ['id'], filterId]);
    } else {
      map.setFilter('building-3d-selected', ['all', ['==', ['id'], '']]);
    }
  }, [selectedBuildingId, mapLoaded]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />
    </div>
  );
}
