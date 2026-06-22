import * as turf from '@turf/turf';

export interface DeformationPoint {
  id: string | number;
  lon: number;
  lat: number;
  velocity: number;
  history: Record<string, number>;
}

/**
 * 高性能空间网格索引 (Spatial Grid Index)
 * 专门用于在前端优化 2 万+ 形变点的空间包含查询性能。
 * 通过将地图划分为网格单元（单元大小默认为 0.0005 经纬度度，约 50 米），
 * 极大减少对每个建筑进行 point-in-polygon 判断时需要遍历的点数量。
 */
export class SpatialGridIndex {
  private grid: Map<string, DeformationPoint[]> = new Map();
  private cellSize: number;
  public minLon = 180;
  public maxLon = -180;
  public minLat = 90;
  public maxLat = -90;

  constructor(geoJson: any, cellSize = 0.0005) {
    this.cellSize = cellSize;
    this.build(geoJson);
  }

  private build(geoJson: any) {
    if (!geoJson || geoJson.type !== 'FeatureCollection') return;

    geoJson.features.forEach((feature: any, index: number) => {
      if (feature.geometry?.type !== 'Point') return;

      const coords = feature.geometry.coordinates;
      const lon = coords[0];
      const lat = coords[1];

      // 更新边界框
      if (lon < this.minLon) this.minLon = lon;
      if (lon > this.maxLon) this.maxLon = lon;
      if (lat < this.minLat) this.minLat = lat;
      if (lat > this.maxLat) this.maxLat = lat;

      const props = feature.properties || {};
      const history: Record<string, number> = {};

      // 提取形变时间序列列 (格式为 D_YYYYMMDD)
      Object.keys(props).forEach((key) => {
        if (key.startsWith('D_')) {
          history[key] = props[key];
        }
      });

      const ptObj: DeformationPoint = {
        id: props.point_id || `pt_${index}`,
        lon,
        lat,
        velocity: typeof props.velocity === 'number' ? props.velocity : parseFloat(props.velocity) || 0,
        history,
      };

      // 计算所在的网格键
      const cellKey = this.getCellKey(lon, lat);
      if (!this.grid.has(cellKey)) {
        this.grid.set(cellKey, []);
      }
      this.grid.get(cellKey)!.push(ptObj);
    });
  }

  private getCellKey(lon: number, lat: number): string {
    const x = Math.floor(lon / this.cellSize);
    const y = Math.floor(lat / this.cellSize);
    return `${x},${y}`;
  }

  /**
   * 查询与指定边界框相交的所有网格单元中的形变点
   */
  public queryByBbox(minLon: number, minLat: number, maxLon: number, maxLat: number): DeformationPoint[] {
    const points: DeformationPoint[] = [];
    const startX = Math.floor(minLon / this.cellSize);
    const endX = Math.floor(maxLon / this.cellSize);
    const startY = Math.floor(minLat / this.cellSize);
    const endY = Math.floor(maxLat / this.cellSize);

    for (let x = startX; x <= endX; x++) {
      for (let y = startY; y <= endY; y++) {
        const cellKey = `${x},${y}`;
        const cellPoints = this.grid.get(cellKey);
        if (cellPoints) {
          points.push(...cellPoints);
        }
      }
    }
    return points;
  }

  /**
   * 关联建筑物并计算其聚合形变属性
   * @param buildingFeature 建筑多边形要素
   * @param n 选取前 N 个形变最大点
   * @returns 聚合后的形变信息
   */
  public aggregateBuildingDeformation(buildingFeature: any, n: number) {
    // 1. 获取建筑物的 Bounding Box
    const bbox = turf.bbox(buildingFeature);
    
    // 2. 快速筛选 bbox 范围内的候选形变点
    const candidatePoints = this.queryByBbox(bbox[0], bbox[1], bbox[2], bbox[3]);
    if (candidatePoints.length === 0) return null;

    // 3. 对候选点进行精确的空间包含判断 (Point-in-Polygon)
    const pointsInside = candidatePoints.filter((pt) => {
      const turfPt = turf.point([pt.lon, pt.lat]);
      return turf.booleanPointInPolygon(turfPt, buildingFeature);
    });

    if (pointsInside.length === 0) return null;

    // 4. 对落入建筑内的点，按绝对值速率降序排列
    pointsInside.sort((a, b) => Math.abs(b.velocity) - Math.abs(a.velocity));

    // 5. 截取前 N 个最大点
    const topNPoints = pointsInside.slice(0, n);

    // 6. 计算前 N 点的平均速率
    const avgVelocity = topNPoints.reduce((sum, p) => sum + p.velocity, 0) / topNPoints.length;

    // 7. 聚合前 N 点的多期历史序列 (均值序列)
    const dateFields = Object.keys(topNPoints[0].history).sort();
    const aggHistory: Record<string, number> = {};
    dateFields.forEach((date) => {
      const sum = topNPoints.reduce((s, p) => s + (p.history[date] || 0), 0);
      aggHistory[date] = sum / topNPoints.length;
    });

    return {
      deformRate: avgVelocity,
      points: topNPoints,
      aggHistory,
    };
  }
}
