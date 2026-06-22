"use client";

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { 
  Settings, 
  Activity, 
  Layers, 
  Info, 
  TrendingDown, 
  TrendingUp, 
  Download, 
  Loader2, 
  Building,
  HelpCircle
} from 'lucide-react';
import DeformationChart from '../components/DeformationChart';
import { getSettlementColor, getSettlementGradientCSS } from '../utils/colors';

// 动态导入地图组件，禁用 SSR 避免 MapLibre-gl 在服务端运行时报错
const DeformationMap = dynamic(() => import('../components/DeformationMap'), {
  ssr: false,
  loading: () => (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc' }}>
      <Loader2 className="animate-spin" size={40} style={{ color: '#4f46e5', animation: 'spin 1s linear infinite' }} />
      <span style={{ marginTop: '12px', color: '#64748b', fontSize: '14px' }}>正在构建 3D 地图引擎...</span>
    </div>
  )
});

interface BuildingsStats {
  totalBuildings: number;
  buildingsWithData: number;
  buildingsWithoutData: number;
  maxSettlement: number; // 负值形变最大值（沉降）
  maxUplift: number;     // 正值形变最大值（隆起）
  avgVelocity: number;
}

export default function Home() {
  const [buildingsGeoJson, setBuildingsGeoJson] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedBuilding, setSelectedBuilding] = useState<any>(null);
  const [stats, setStats] = useState<BuildingsStats>({
    totalBuildings: 0,
    buildingsWithData: 0,
    buildingsWithoutData: 0,
    maxSettlement: 0,
    maxUplift: 0,
    avgVelocity: 0
  });

  // 1. 加载预计算的建筑物形变数据 GeoJSON
  useEffect(() => {
    const loadBuildingsData = async () => {
      try {
        const response = await fetch('/buildings_with_deformation.geojson');
        if (!response.ok) {
          throw new Error('无法加载 buildings_with_deformation.geojson 数据文件，请检查文件是否存在于 public 目录下');
        }
        const data = await response.json();

        // 为每一栋建筑分配一个唯一的数值 ID，并记录原始的 string id 在 properties 中，防止 MapLibre 内部对 string id 强制转数值导致冲突
        data.features.forEach((feature: any, index: number) => {
          if (!feature.properties) {
            feature.properties = {};
          }
          if (feature.id !== undefined && feature.id !== null) {
            feature.properties.id = String(feature.id);
          }
          feature.id = index + 1;
        });

        setBuildingsGeoJson(data);

        // 2. 统计建筑物的基本指标
        let maxSet = 0;
        let maxUp = 0;
        let sumVel = 0;
        let countWithData = 0;
        const total = data.features.length;

        data.features.forEach((f: any) => {
          const props = f.properties || {};
          if (props.has_deformation_data) {
            countWithData++;
            const v = props.avg_velocity || 0;
            if (v < maxSet) maxSet = v;
            if (v > maxUp) maxUp = v;
            sumVel += v;
          }
        });

        setStats({
          totalBuildings: total,
          buildingsWithData: countWithData,
          buildingsWithoutData: total - countWithData,
          maxSettlement: maxSet,
          maxUplift: maxUp,
          avgVelocity: countWithData > 0 ? parseFloat((sumVel / countWithData).toFixed(3)) : 0
        });

        setLoading(false);
      } catch (error) {
        console.error('加载建筑物形变数据失败:', error);
        setLoading(false);
      }
    };

    loadBuildingsData();
  }, []);

  const handleSelectBuilding = (buildingData: any) => {
    setSelectedBuilding(buildingData);
  };

  return (
    <div style={{ display: 'flex', width: '100vw', height: '100vh', position: 'relative', overflow: 'hidden' }}>
      
      {/* 1. 顶栏 (Header) */}
      <header 
        className="glass-panel"
        style={{
          position: 'absolute',
          top: '20px',
          left: '20px',
          zIndex: 10,
          padding: '12px 20px',
          borderRadius: 'var(--radius-md)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          height: '52px',
          width: 'fit-content'
        }}
      >
        <div style={{ 
          background: 'linear-gradient(135deg, var(--primary), var(--accent))',
          width: '28px',
          height: '28px',
          borderRadius: '6px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#fff'
        }}>
          <Layers size={15} />
        </div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '0.5px', whiteSpace: 'nowrap' }}>
          成都核心区域监测
        </h1>
      </header>

      {/* 2. 左侧地图引擎容器 */}
      <main style={{ flex: 1, height: '100%', position: 'relative' }}>
        <DeformationMap 
          buildingsGeoJson={buildingsGeoJson}
          onSelectBuilding={handleSelectBuilding}
          selectedBuildingId={selectedBuilding ? selectedBuilding.id : null}
        />
      </main>

      {/* 3. 右侧仪表盘信息面板 */}
      <aside 
        style={{
          width: '500px',
          height: '100vh',
          backgroundColor: '#ffffff',
          borderLeft: '1px solid var(--border-subtle)',
          zIndex: 10,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '-4px 0 20px rgba(0,0,0,0.05)'
        }}
      >
        {/* 面板标题 */}
        <div style={{ padding: '24px 24px 16px', borderBottom: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--primary)', marginBottom: '4px' }}>
            <Activity size={18} />
            <span style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase' }}>InSAR Analysis Dashboard</span>
          </div>
          <h2 style={{ fontSize: '20px', fontWeight: 700, fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>形变分析仪表盘</h2>
        </div>

        {/* 滚动内容区 */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          {/* 数据统计卡片 */}
          <div className="glass-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
              <Layers size={15} style={{ color: 'var(--accent)' }} />
              <span>数据源摘要 (成都核心区)</span>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', background: '#fef2f2', padding: '10px', borderRadius: 'var(--radius-sm)' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <TrendingDown size={12} style={{ color: 'var(--color-severe)' }} /> 最大沉降
                </span>
                <span style={{ fontSize: '16px', fontWeight: 700, fontFamily: 'monospace', color: 'var(--color-severe)' }}>
                  {stats.maxSettlement.toFixed(2)} mm/a
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', background: '#f0fdf4', padding: '10px', borderRadius: 'var(--radius-sm)' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <TrendingUp size={12} style={{ color: 'var(--color-stable)' }} /> 最大隆起
                </span>
                <span style={{ fontSize: '16px', fontWeight: 700, fontFamily: 'monospace', color: 'var(--color-stable)' }}>
                  +{stats.maxUplift.toFixed(2)} mm/a
                </span>
              </div>
            </div>
          </div>

          {/* 建筑分级图例 */}
          <div className="glass-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
              <Info size={15} style={{ color: 'var(--text-secondary)' }} />
              <span>地表形变速率色带 (Copernicus)</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ 
                height: '12px', 
                borderRadius: '6px', 
                background: getSettlementGradientCSS(),
                width: '100%',
                boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.1)'
              }} />
              <div style={{ display: 'flex', fontSize: '9px', color: 'var(--text-secondary)', fontFamily: 'monospace', fontWeight: 600, marginTop: '2px' }}>
                <span style={{ width: '25%', textAlign: 'center' }}>&lt; -12</span>
                <span style={{ width: '25%', textAlign: 'center' }}>-12 ~ -8</span>
                <span style={{ width: '25%', textAlign: 'center' }}>-8 ~ -5</span>
                <span style={{ width: '25%', textAlign: 'center' }}>&gt; -5</span>
              </div>
            </div>
          </div>

          {/* 选中大楼的形变曲线 */}
          <div className="glass-card" style={{ padding: '16px', flex: 1, display: 'flex', flexDirection: 'column', gap: '12px', minHeight: '340px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
              <Building size={15} style={{ color: 'var(--primary)' }} />
              <span>建筑物累计沉降均值曲线</span>
            </div>

            {selectedBuilding ? (
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '12px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', background: '#f8fafc', padding: '10px', borderRadius: 'var(--radius-sm)', fontSize: '11px' }}>
                  <div>
                    <span style={{ color: 'var(--text-secondary)' }}>建筑 ID: </span>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'monospace' }}>{selectedBuilding.properties?.id || selectedBuilding.id}</span>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-secondary)' }}>平均形变速率: </span>
                    <span style={{ 
                      fontWeight: 700, 
                      color: getSettlementColor(selectedBuilding.deformRate),
                      fontFamily: 'monospace' 
                    }}>
                      {selectedBuilding.deformRate.toFixed(2)} mm/a
                    </span>
                  </div>
                </div>
                
                {/* 曲线绘图区 */}
                <div style={{ flex: 1, minHeight: '260px', position: 'relative' }}>
                  <DeformationChart buildingData={selectedBuilding} />
                </div>
              </div>
            ) : (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: '12px', gap: '8px', padding: '40px 0' }}>
                <HelpCircle size={24} />
                <span>请在左侧 3D 地图上点击彩色建筑物</span>
              </div>
            )}
          </div>

        </div>
      </aside>

      {/* 4. 全屏高斯模糊加载动画 */}
      {loading && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          zIndex: 9999,
          background: 'rgba(255, 255, 255, 0.75)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '16px'
        }}>
          <div style={{
            background: 'linear-gradient(135deg, var(--primary), var(--accent))',
            width: '64px',
            height: '64px',
            borderRadius: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 8px 30px rgba(79, 70, 229, 0.3)',
            animation: 'pulse 2s infinite'
          }}>
            <Layers size={32} style={{ color: '#fff' }} />
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '12px' }}>
            <Loader2 className="animate-spin" size={18} style={{ color: '#4f46e5', animation: 'spin 1.5s linear infinite' }} />
            <span style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)' }}>
              正在加载预计算的建筑物形变数据...
            </span>
          </div>
          
          <p style={{ fontSize: '12px', color: '#64748b', maxWidth: '320px', textAlign: 'center', lineHeight: '1.5' }}>
            系统正在加载已处理的建筑物 GeoJSON 数据，包含形变速率和时序曲线信息。
          </p>
        </div>
      )}

      {/* CSS 动画辅助类 */}
      <style jsx global>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes pulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.05); opacity: 0.9; }
        }
      `}</style>
    </div>
  );
}
