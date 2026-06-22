/**
 * 哥白尼 InSAR 沉降色带 (Copernicus Settlement Palette) 颜色映射工具
 * 仅包含小于 0 的值，大于等于 0 的值统一按 0 显示。
 * 包含 9 个颜色控制点，对应从 -15 mm/a (严重下沉) 到 0 mm/a (稳定) 的形变速度。
 */
export const COPERNICUS_SETTLEMENT_STOPS = [
  { value: -15.0, color: [232, 28, 28] },  // 红 (#e81c1c) - 小于 -12 / 严重沉降
  { value: -12.0, color: [250, 122, 50] }, // 橙 (#fa7a32) - -12 到 -8
  { value: -8.0, color: [243, 223, 77] },   // 黄 (#f3df4d) - -8 到 -5
  { value: -5.0, color: [153, 227, 6] }    // 绿 (#99e306) - 大于 -5
];

/**
 * 根据形变速度获取沉降色带的插值颜色 (支持 rgb/rgba 格式)
 * @param velocity 形变速度 (mm/a)
 * @param opacity 可选，不透明度 (0 ~ 1)
 */
export function getSettlementColor(velocity: number, opacity?: number): string {
  let r = 153, g = 227, b = 6; // 默认：大于 -5 (#99e306)

  if (velocity < -12.0) {
    [r, g, b] = [232, 28, 28];  // 小于 -12 (#e81c1c)
  } else if (velocity >= -12.0 && velocity < -8.0) {
    [r, g, b] = [250, 122, 50]; // -12 到 -8 (#fa7a32)
  } else if (velocity >= -8.0 && velocity <= -5.0) {
    [r, g, b] = [243, 223, 77]; // -8 到 -5 (#f3df4d)
  }

  if (opacity !== undefined) {
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
  }
  return `rgb(${r}, ${g}, ${b})`;
}

export function getSettlementGradientCSS(): string {
  // 返回无过渡渐变的离散步骤色带 CSS
  return `linear-gradient(to right, 
    #e81c1c 0%, #e81c1c 25%, 
    #fa7a32 25%, #fa7a32 50%, 
    #f3df4d 50%, #f3df4d 75%, 
    #99e306 75%, #99e306 100%)`;
}
