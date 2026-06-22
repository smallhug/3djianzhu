"use client";

import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { getSettlementColor } from '../utils/colors';

interface DeformationChartProps {
  buildingData: {
    id: string | number;
    deformRate: number;
    points: Array<{
      id: string;
      velocity: number;
      history: Record<string, number>;
    }>;
    aggHistory?: Record<string, number>;
    properties?: any;
    hasData?: boolean;
    pointsCount?: number;
    analyzedCount?: number;
  } | null;
}

export default function DeformationChart({ buildingData }: DeformationChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    // 初始化 ECharts 实例
    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current);
    }

    const myChart = chartInstance.current;

    // 当窗口大小改变时自适应
    const handleResize = () => {
      myChart.resize();
    };
    window.addEventListener('resize', handleResize);

    // 如果没有数据，显示空状态
    if (!buildingData || !buildingData.hasData) {
      myChart.setOption({
        title: {
          text: '请点击地图上的建筑物白模\n查看历史形变时间序列曲线',
          x: 'center',
          y: 'center',
          textStyle: {
            color: '#94a3b8',
            fontSize: 14,
            fontWeight: 'normal',
            lineHeight: 22,
          }
        },
        series: []
      }, true);
      return () => {
        window.removeEventListener('resize', handleResize);
      };
    }

    // --- 准备图表数据 ---

    // 1. 获取时序数据（从 aggHistory 或 properties 中）
    const history = buildingData.aggHistory || {};
    const rawDates = Object.keys(history).sort();
    const formattedDates = rawDates.map(d => {
      const dateStr = d.replace('D_', '');
      return `${dateStr.substring(0, 4)}-${dateStr.substring(4, 6)}-${dateStr.substring(6, 8)}`;
    });

    // 2. 获取时序值
    const values = rawDates.map(d => history[d] || 0);

    // 计算 Y 轴范围，保证最小范围为 -10 到 10，并向 5 的倍数圆整
    let yMin = -10;
    let yMax = 10;
    if (values.length > 0) {
      const dataMin = Math.min(...values);
      const dataMax = Math.max(...values);
      if (dataMin < -10) {
        yMin = Math.floor(dataMin / 5) * 5;
      }
      if (dataMax > 10) {
        yMax = Math.ceil(dataMax / 5) * 5;
      }
    }

    const seriesData: any[] = [];
    const legendNames: string[] = [];

    // 动态决定均值曲线的颜色 (使用哥白尼沉降色带插值)
    const lineColor = getSettlementColor(buildingData.deformRate);

    if (rawDates.length > 0) {
      legendNames.push('建筑均值');
      seriesData.push({
        name: '建筑均值',
        type: 'line',
        data: values,
        smooth: true,
        showSymbol: true,
        symbolSize: 6,
        lineStyle: {
          width: 3.5,
          type: 'solid',
          color: lineColor // 使用与大楼一致的分类颜色
        },
        itemStyle: {
          color: lineColor
        },
        // 渐变填充区域以增加美观度和高级感
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: getSettlementColor(buildingData.deformRate, 0.2) }, // 20% 不透明度
            { offset: 1, color: getSettlementColor(buildingData.deformRate, 0) }   // 0% 不透明度
          ])
        },
        z: 10
      });
    }

    // 3. 设置 ECharts 配置项
    const option = {
      color: [lineColor],
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(255, 255, 255, 0.95)',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        textStyle: {
          color: '#1e293b',
          fontSize: 12
        },
        formatter: (params: any) => {
          let html = `<div style="font-weight: 600; margin-bottom: 6px; font-size: 13px; color: #1e293b;">日期: ${params[0].name}</div>`;
          params.forEach((param: any) => {
            const marker = param.marker;
            html += `<div style="display: flex; justify-content: space-between; gap: 20px; font-size: 12px; margin-bottom: 2px; font-weight: bold; color: ${lineColor};">
              <span>${marker} ${param.seriesName}</span>
              <span style="font-family: monospace; font-weight: 600;">${param.value.toFixed(2)} mm</span>
            </div>`;
          });
          return html;
        }
      },
      legend: {
        data: legendNames,
        bottom: '0%',
        icon: 'circle',
        itemWidth: 8,
        itemHeight: 8,
        textStyle: {
          color: '#64748b',
          fontSize: 11
        }
      },
      grid: {
        left: '4%',
        right: '4%',
        top: '12%',
        bottom: '15%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: formattedDates,
        axisLine: {
          lineStyle: {
            color: '#cbd5e1'
          }
        },
        axisLabel: {
          color: '#64748b',
          fontSize: 10,
          rotate: 30
        }
      },
      yAxis: {
        type: 'value',
        name: '累计沉降 (mm)',
        min: yMin,
        max: yMax,
        interval: 5,
        nameTextStyle: {
          color: '#64748b',
          fontSize: 10,
          align: 'left'
        },
        axisLine: {
          show: false
        },
        axisTick: {
          show: false
        },
        splitLine: {
          lineStyle: {
            color: '#f1f5f9',
            type: 'dashed'
          }
        },
        axisLabel: {
          color: '#64748b',
          fontSize: 10,
          formatter: '{value} mm'
        }
      },
      series: seriesData
    };

    myChart.setOption(option, true);

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [buildingData]);

  return (
    <div style={{ width: '100%', height: '100%', minHeight: '260px' }}>
      <div ref={chartRef} style={{ width: '100%', height: '100%', minHeight: '260px' }} />
    </div>
  );
}
