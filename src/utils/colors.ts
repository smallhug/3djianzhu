/**
 * 哥白尼 InSAR 沉降色带 (Copernicus Settlement Palette) 颜色映射工具
 * 仅包含小于 0 的值，大于等于 0 的值统一按 0 显示。
 * 包含 9 个颜色控制点，对应从 -15 mm/a (严重下沉) 到 0 mm/a (稳定) 的形变速度。
 */
export const COPERNICUS_SETTLEMENT_STOPS = [
  { value: -15.0, color: [120, 0, 1] },
  { value: -12.925, color: [180, 0, 1] },
  { value: -10.9, color: [254, 0, 0] },
  { value: -8.75, color: [255, 38, 0] },
  { value: -6.675, color: [255, 81, 0] },
  { value: -4.575, color: [254, 153, 0] },
  { value: -2.5, color: [255, 187, 0] },
  { value: -0.425, color: [238, 252, 45] },
  { value: 0.0, color: [230, 250, 57] } // 插值计算出的 0.0 处颜色
];

/**
 * 根据形变速度获取沉降色带的插值颜色 (支持 rgb/rgba 格式)
 * @param velocity 形变速度 (mm/a)
 * @param opacity 可选，不透明度 (0 ~ 1)
 */
export function getSettlementColor(velocity: number, opacity?: number): string {
  const stops = COPERNICUS_SETTLEMENT_STOPS;
  let r = 120, g = 0, b = 1;

  if (velocity <= stops[0].value) {
    [r, g, b] = stops[0].color;
  } else if (velocity >= stops[stops.length - 1].value) {
    [r, g, b] = stops[stops.length - 1].color;
  } else {
    for (let i = 0; i < stops.length - 1; i++) {
      const s1 = stops[i];
      const s2 = stops[i + 1];
      if (velocity >= s1.value && velocity <= s2.value) {
        const ratio = (velocity - s1.value) / (s2.value - s1.value);
        r = Math.round(s1.color[0] + ratio * (s2.color[0] - s1.color[0]));
        g = Math.round(s1.color[1] + ratio * (s2.color[1] - s1.color[1]));
        b = Math.round(s1.color[2] + ratio * (s2.color[2] - s1.color[2]));
        break;
      }
    }
  }

  if (opacity !== undefined) {
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
  }
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * 获取用于 CSS linear-gradient 的渐变字符串
 */
export function getSettlementGradientCSS(): string {
  const stops = COPERNICUS_SETTLEMENT_STOPS;
  const minVal = stops[0].value;
  const maxVal = stops[stops.length - 1].value;
  const range = maxVal - minVal;

  const gradientStops = stops.map((s) => {
    const percent = ((s.value - minVal) / range) * 100;
    const [r, g, b] = s.color;
    return `rgb(${r}, ${g}, ${b}) ${percent.toFixed(2)}%`;
  });

  return `linear-gradient(to right, ${gradientStops.join(', ')})`;
}
