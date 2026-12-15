export type AstroCity = {
  name: string;
  region: string;
  lat: number;
  lon: number;
  tzOffset: number; // hours east of UTC, e.g. 8 for UTC+8
  aliases?: string[];
};

/**
 * Offline China + Major World Cities geocoordinate catalog (no external network requests).
 * Coordinates represent city centers in WGS-84 decimal degrees.
 */
export const ASTRO_CITIES: readonly AstroCity[] = [
  // 直辖市 & 港澳台
  { name: "北京", region: "中国·直辖市", lat: 39.9042, lon: 116.4074, tzOffset: 8, aliases: ["北京市", "Beijing"] },
  { name: "上海", region: "中国·直辖市", lat: 31.2304, lon: 121.4737, tzOffset: 8, aliases: ["上海市", "Shanghai"] },
  { name: "天津", region: "中国·直辖市", lat: 39.0842, lon: 117.2010, tzOffset: 8, aliases: ["天津市", "Tianjin"] },
  { name: "重庆", region: "中国·直辖市", lat: 29.5630, lon: 106.5516, tzOffset: 8, aliases: ["重庆市", "Chongqing"] },
  { name: "香港", region: "中国·香港", lat: 22.3193, lon: 114.1694, tzOffset: 8, aliases: ["香港特别行政区", "Hong Kong", "HK"] },
  { name: "澳门", region: "中国·澳门", lat: 22.1987, lon: 113.5439, tzOffset: 8, aliases: ["澳门特别行政区", "Macau"] },
  { name: "台北", region: "中国·台湾", lat: 25.0330, lon: 121.5654, tzOffset: 8, aliases: ["台北市", "Taipei"] },
  { name: "高雄", region: "中国·台湾", lat: 22.6273, lon: 120.3014, tzOffset: 8, aliases: ["高雄市", "Kaohsiung"] },
  { name: "台中", region: "中国·台湾", lat: 24.1477, lon: 120.6736, tzOffset: 8, aliases: ["台中市", "Taichung"] },

  // 华东
  { name: "南京", region: "江苏", lat: 32.0603, lon: 118.7969, tzOffset: 8, aliases: ["Nanjing"] },
  { name: "苏州", region: "江苏", lat: 31.2989, lon: 120.5853, tzOffset: 8, aliases: ["Suzhou"] },
  { name: "无锡", region: "江苏", lat: 31.4912, lon: 120.3119, tzOffset: 8 },
  { name: "常州", region: "江苏", lat: 31.8107, lon: 119.9741, tzOffset: 8 },
  { name: "徐州", region: "江苏", lat: 34.2044, lon: 117.2841, tzOffset: 8 },
  { name: "南通", region: "江苏", lat: 31.9802, lon: 120.8943, tzOffset: 8 },
  { name: "扬州", region: "江苏", lat: 32.3942, lon: 119.4129, tzOffset: 8 },
  { name: "盐城", region: "江苏", lat: 33.3474, lon: 120.1636, tzOffset: 8 },
  { name: "杭州", region: "浙江", lat: 30.2741, lon: 120.1551, tzOffset: 8, aliases: ["Hangzhou"] },
  { name: "宁波", region: "浙江", lat: 29.8683, lon: 121.5440, tzOffset: 8 },
  { name: "温州", region: "浙江", lat: 27.9943, lon: 120.6994, tzOffset: 8 },
  { name: "嘉兴", region: "浙江", lat: 30.7461, lon: 120.7555, tzOffset: 8 },
  { name: "绍兴", region: "浙江", lat: 30.0298, lon: 120.5802, tzOffset: 8 },
  { name: "金华", region: "浙江", lat: 29.0791, lon: 119.6474, tzOffset: 8 },
  { name: "台州", region: "浙江", lat: 28.6564, lon: 121.4208, tzOffset: 8 },
  { name: "合肥", region: "安徽", lat: 31.8206, lon: 117.2272, tzOffset: 8 },
  { name: "芜湖", region: "安徽", lat: 31.3529, lon: 118.4329, tzOffset: 8 },
  { name: "蚌埠", region: "安徽", lat: 32.9163, lon: 117.3897, tzOffset: 8 },
  { name: "福州", region: "福建", lat: 26.0745, lon: 119.2965, tzOffset: 8 },
  { name: "厦门", region: "福建", lat: 24.4798, lon: 118.0894, tzOffset: 8, aliases: ["Xiamen"] },
  { name: "泉州", region: "福建", lat: 24.8741, lon: 118.6757, tzOffset: 8 },
  { name: "漳州", region: "福建", lat: 24.5130, lon: 117.6471, tzOffset: 8 },
  { name: "南昌", region: "江西", lat: 28.6829, lon: 115.8582, tzOffset: 8 },
  { name: "赣州", region: "江西", lat: 25.8318, lon: 114.9350, tzOffset: 8 },
  { name: "九江", region: "江西", lat: 29.7051, lon: 116.0019, tzOffset: 8 },
  { name: "济南", region: "山东", lat: 36.6512, lon: 117.1201, tzOffset: 8 },
  { name: "青岛", region: "山东", lat: 36.0671, lon: 120.3826, tzOffset: 8, aliases: ["Qingdao"] },
  { name: "烟台", region: "山东", lat: 37.4638, lon: 121.4479, tzOffset: 8 },
  { name: "潍坊", region: "山东", lat: 36.7069, lon: 119.1618, tzOffset: 8 },
  { name: "临沂", region: "山东", lat: 35.1047, lon: 118.3564, tzOffset: 8 },
  { name: "威海", region: "山东", lat: 37.5131, lon: 122.1204, tzOffset: 8 },
  { name: "济宁", region: "山东", lat: 35.4149, lon: 116.5871, tzOffset: 8 },

  // 华北 & 东北
  { name: "石家庄", region: "河北", lat: 38.0428, lon: 114.5149, tzOffset: 8 },
  { name: "唐山", region: "河北", lat: 39.6309, lon: 118.1802, tzOffset: 8 },
  { name: "保定", region: "河北", lat: 38.8739, lon: 115.4648, tzOffset: 8 },
  { name: "邯郸", region: "河北", lat: 36.6256, lon: 114.5390, tzOffset: 8 },
  { name: "廊坊", region: "河北", lat: 39.5380, lon: 116.6838, tzOffset: 8 },
  { name: "秦皇岛", region: "河北", lat: 39.9354, lon: 119.6005, tzOffset: 8 },
  { name: "太原", region: "山西", lat: 37.8706, lon: 112.5489, tzOffset: 8 },
  { name: "大同", region: "山西", lat: 40.0768, lon: 113.3001, tzOffset: 8 },
  { name: "呼和浩特", region: "内蒙古", lat: 40.8424, lon: 111.7492, tzOffset: 8 },
  { name: "包头", region: "内蒙古", lat: 40.6574, lon: 109.8404, tzOffset: 8 },
  { name: "鄂尔多斯", region: "内蒙古", lat: 39.6083, lon: 109.7813, tzOffset: 8 },
  { name: "沈阳", region: "辽宁", lat: 41.8057, lon: 123.4315, tzOffset: 8 },
  { name: "大连", region: "辽宁", lat: 38.9140, lon: 121.6147, tzOffset: 8 },
  { name: "鞍山", region: "辽宁", lat: 41.1085, lon: 122.9946, tzOffset: 8 },
  { name: "长春", region: "吉林", lat: 43.8171, lon: 125.3235, tzOffset: 8 },
  { name: "吉林", region: "吉林", lat: 43.8378, lon: 126.5496, tzOffset: 8 },
  { name: "哈尔滨", region: "黑龙江", lat: 45.8038, lon: 126.5350, tzOffset: 8 },
  { name: "大庆", region: "黑龙江", lat: 46.5893, lon: 125.1046, tzOffset: 8 },
  { name: "齐齐哈尔", region: "黑龙江", lat: 47.3543, lon: 123.9182, tzOffset: 8 },

  // 华中 & 华南
  { name: "郑州", region: "河南", lat: 34.7466, lon: 113.6253, tzOffset: 8 },
  { name: "洛阳", region: "河南", lat: 34.6197, lon: 112.4540, tzOffset: 8 },
  { name: "开封", region: "河南", lat: 34.7971, lon: 114.3076, tzOffset: 8 },
  { name: "南阳", region: "河南", lat: 32.9906, lon: 112.5283, tzOffset: 8 },
  { name: "新乡", region: "河南", lat: 35.3030, lon: 113.9268, tzOffset: 8 },
  { name: "武汉", region: "湖北", lat: 30.5928, lon: 114.3055, tzOffset: 8, aliases: ["Wuhan"] },
  { name: "宜昌", region: "湖北", lat: 30.6920, lon: 111.2865, tzOffset: 8 },
  { name: "襄阳", region: "湖北", lat: 32.0090, lon: 112.1224, tzOffset: 8 },
  { name: "长沙", region: "湖南", lat: 28.2282, lon: 112.9388, tzOffset: 8, aliases: ["Changsha"] },
  { name: "株洲", region: "湖南", lat: 27.8278, lon: 113.1338, tzOffset: 8 },
  { name: "衡阳", region: "湖南", lat: 26.8938, lon: 112.5719, tzOffset: 8 },
  { name: "岳阳", region: "湖南", lat: 29.3571, lon: 113.1289, tzOffset: 8 },
  { name: "广州", region: "广东", lat: 23.1291, lon: 113.2644, tzOffset: 8, aliases: ["Guangzhou"] },
  { name: "深圳", region: "广东", lat: 22.5431, lon: 114.0579, tzOffset: 8, aliases: ["Shenzhen"] },
  { name: "珠海", region: "广东", lat: 22.2710, lon: 113.5767, tzOffset: 8 },
  { name: "佛山", region: "广东", lat: 23.0215, lon: 113.1214, tzOffset: 8 },
  { name: "东莞", region: "广东", lat: 23.0207, lon: 113.7518, tzOffset: 8 },
  { name: "中山", region: "广东", lat: 22.5176, lon: 113.3928, tzOffset: 8 },
  { name: "惠州", region: "广东", lat: 23.1118, lon: 114.4162, tzOffset: 8 },
  { name: "汕头", region: "广东", lat: 23.3541, lon: 116.6819, tzOffset: 8 },
  { name: "湛江", region: "广东", lat: 21.2707, lon: 110.3594, tzOffset: 8 },
  { name: "南宁", region: "广西", lat: 22.8170, lon: 108.3665, tzOffset: 8 },
  { name: "桂林", region: "广西", lat: 25.2736, lon: 110.2902, tzOffset: 8 },
  { name: "柳州", region: "广西", lat: 24.3255, lon: 109.4159, tzOffset: 8 },
  { name: "海口", region: "海南", lat: 20.0440, lon: 110.1999, tzOffset: 8 },
  { name: "三亚", region: "海南", lat: 18.2528, lon: 109.5119, tzOffset: 8 },

  // 西南 & 西北
  { name: "成都", region: "四川", lat: 30.5728, lon: 104.0668, tzOffset: 8, aliases: ["Chengdu"] },
  { name: "绵阳", region: "四川", lat: 31.4675, lon: 104.6791, tzOffset: 8 },
  { name: "宜宾", region: "四川", lat: 28.7518, lon: 104.6434, tzOffset: 8 },
  { name: "南充", region: "四川", lat: 30.8378, lon: 106.1107, tzOffset: 8 },
  { name: "贵阳", region: "贵州", lat: 26.6470, lon: 106.6302, tzOffset: 8 },
  { name: "遵义", region: "贵州", lat: 27.7256, lon: 106.9274, tzOffset: 8 },
  { name: "昆明", region: "云南", lat: 24.8801, lon: 102.8329, tzOffset: 8 },
  { name: "大理", region: "云南", lat: 25.6065, lon: 100.2676, tzOffset: 8 },
  { name: "丽江", region: "云南", lat: 26.8550, lon: 100.2278, tzOffset: 8 },
  { name: "拉萨", region: "西藏", lat: 29.6525, lon: 91.1721, tzOffset: 8 },
  { name: "西安", region: "陕西", lat: 34.3416, lon: 108.9398, tzOffset: 8, aliases: ["西安市", "长安", "Xian"] },
  { name: "咸阳", region: "陕西", lat: 34.3296, lon: 108.7090, tzOffset: 8 },
  { name: "宝鸡", region: "陕西", lat: 34.3619, lon: 107.2375, tzOffset: 8 },
  { name: "兰州", region: "甘肃", lat: 36.0611, lon: 103.8343, tzOffset: 8 },
  { name: "西宁", region: "青海", lat: 36.6171, lon: 101.7782, tzOffset: 8 },
  { name: "银川", region: "宁夏", lat: 38.4872, lon: 106.2309, tzOffset: 8 },
  { name: "乌鲁木齐", region: "新疆", lat: 43.8256, lon: 87.6168, tzOffset: 8, aliases: ["乌市", "Urumqi"] },
  { name: "喀什", region: "新疆", lat: 39.4677, lon: 75.9898, tzOffset: 8 },

  // 常见海外城市
  { name: "东京", region: "日本", lat: 35.6762, lon: 139.6503, tzOffset: 9, aliases: ["Tokyo"] },
  { name: "大阪", region: "日本", lat: 34.6937, lon: 135.5023, tzOffset: 9, aliases: ["Osaka"] },
  { name: "首尔", region: "韩国", lat: 37.5665, lon: 126.9780, tzOffset: 9, aliases: ["Seoul"] },
  { name: "新加坡", region: "新加坡", lat: 1.3521, lon: 103.8198, tzOffset: 8, aliases: ["Singapore"] },
  { name: "吉隆坡", region: "马来西亚", lat: 3.1390, lon: 101.6869, tzOffset: 8, aliases: ["Kuala Lumpur"] },
  { name: "曼谷", region: "泰国", lat: 13.7563, lon: 100.5018, tzOffset: 7, aliases: ["Bangkok"] },
  { name: "悉尼", region: "澳大利亚", lat: -33.8688, lon: 151.2093, tzOffset: 10, aliases: ["Sydney"] },
  { name: "墨尔本", region: "澳大利亚", lat: -37.8136, lon: 144.9631, tzOffset: 10, aliases: ["Melbourne"] },
  { name: "奥克兰", region: "新西兰", lat: -36.8485, lon: 174.7633, tzOffset: 12, aliases: ["Auckland"] },
  { name: "伦敦", region: "英国", lat: 51.5074, lon: -0.1278, tzOffset: 0, aliases: ["London"] },
  { name: "巴黎", region: "法国", lat: 48.8566, lon: 2.3522, tzOffset: 1, aliases: ["Paris"] },
  { name: "柏林", region: "德国", lat: 52.5200, lon: 13.4050, tzOffset: 1, aliases: ["Berlin"] },
  { name: "纽约", region: "美国", lat: 40.7128, lon: -74.0060, tzOffset: -5, aliases: ["New York", "NYC"] },
  { name: "洛杉矶", region: "美国", lat: 34.0522, lon: -118.2437, tzOffset: -8, aliases: ["Los Angeles", "LA"] },
  { name: "旧金山", region: "美国", lat: 37.7749, lon: -122.4194, tzOffset: -8, aliases: ["San Francisco", "SF"] },
  { name: "西雅图", region: "美国", lat: 47.6062, lon: -122.3321, tzOffset: -8, aliases: ["Seattle"] },
  { name: "温哥华", region: "加拿大", lat: 49.2827, lon: -123.1207, tzOffset: -8, aliases: ["Vancouver"] },
  { name: "多伦多", region: "加拿大", lat: 43.6532, lon: -79.3832, tzOffset: -5, aliases: ["Toronto"] },
];

function norm(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s　]/g, "")
    .replace(/(特别行政区|自治区|省|市|地区|盟)$/g, "");
}

export function findAstroCity(query: string): AstroCity | null {
  const target = norm(query);
  if (!target) return null;
  const exact = ASTRO_CITIES.find((c) =>
    [c.name, ...(c.aliases ?? [])].some((alias) => norm(alias) === target),
  );
  if (exact) return exact;
  return ASTRO_CITIES.find((c) =>
    [c.name, c.region, ...(c.aliases ?? [])].some((alias) => norm(alias).includes(target)),
  ) ?? null;
}

export function searchAstroCities(query: string, limit = 8): AstroCity[] {
  const target = norm(query);
  if (!target) return ASTRO_CITIES.slice(0, limit);
  const scored: Array<{ city: AstroCity; score: number }> = [];
  for (const city of ASTRO_CITIES) {
    const names = [city.name, ...(city.aliases ?? [])].map(norm);
    const region = norm(city.region);
    let score = 0;
    if (names.some((n) => n === target)) score = 100;
    else if (names.some((n) => n.startsWith(target))) score = 80;
    else if (names.some((n) => n.includes(target))) score = 60;
    else if (region.includes(target)) score = 40;
    if (score > 0) scored.push({ city, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((item) => item.city);
}

export function formatGeoCoord(lat: number, lon: number): string {
  const ns = lat >= 0 ? "北纬" : "南纬";
  const ew = lon >= 0 ? "东经" : "西经";
  return `${ew} ${Math.abs(lon).toFixed(2)}° · ${ns} ${Math.abs(lat).toFixed(2)}°`;
}

export function formatUtcOffset(offset: number): string {
  const sign = offset >= 0 ? "+" : "-";
  const abs = Math.abs(offset);
  const h = Math.floor(abs);
  const m = Math.round((abs - h) * 60);
  return m === 0 ? `UTC${sign}${h}` : `UTC${sign}${h}:${String(m).padStart(2, "0")}`;
}
