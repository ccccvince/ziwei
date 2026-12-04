export type CityLongitude = {
  name: string;
  longitude: number;
  aliases?: string[];
};

// 常用出生城市的中心经度。此表只在浏览器内匹配，不会为出生地发起网络请求。
export const CITY_LONGITUDES: CityLongitude[] = [
  { name: "北京", longitude: 116.41, aliases: ["北京市"] },
  { name: "天津", longitude: 117.20, aliases: ["天津市"] },
  { name: "石家庄", longitude: 114.51 }, { name: "太原", longitude: 112.55 },
  { name: "呼和浩特", longitude: 111.75 }, { name: "沈阳", longitude: 123.43 },
  { name: "大连", longitude: 121.61 }, { name: "长春", longitude: 125.32 },
  { name: "哈尔滨", longitude: 126.64 }, { name: "上海", longitude: 121.47, aliases: ["上海市"] },
  { name: "南京", longitude: 118.80 }, { name: "苏州", longitude: 120.58 },
  { name: "无锡", longitude: 120.31 }, { name: "杭州", longitude: 120.16 },
  { name: "宁波", longitude: 121.55 }, { name: "温州", longitude: 120.70 },
  { name: "合肥", longitude: 117.23 }, { name: "福州", longitude: 119.30 },
  { name: "厦门", longitude: 118.09 }, { name: "泉州", longitude: 118.68 },
  { name: "南昌", longitude: 115.86 }, { name: "济南", longitude: 117.12 },
  { name: "青岛", longitude: 120.38 }, { name: "郑州", longitude: 113.62 },
  { name: "洛阳", longitude: 112.45 }, { name: "武汉", longitude: 114.30 },
  { name: "长沙", longitude: 112.94 }, { name: "广州", longitude: 113.27 },
  { name: "深圳", longitude: 114.06 }, { name: "珠海", longitude: 113.58 },
  { name: "佛山", longitude: 113.12 }, { name: "东莞", longitude: 113.75 },
  { name: "南宁", longitude: 108.37 }, { name: "海口", longitude: 110.20 },
  { name: "三亚", longitude: 109.51 }, { name: "重庆", longitude: 106.55, aliases: ["重庆市"] },
  { name: "成都", longitude: 104.07 }, { name: "绵阳", longitude: 104.68 },
  { name: "贵阳", longitude: 106.63 }, { name: "昆明", longitude: 102.83 },
  { name: "拉萨", longitude: 91.14 }, { name: "西安", longitude: 108.94, aliases: ["西安市", "长安"] },
  { name: "兰州", longitude: 103.83 }, { name: "西宁", longitude: 101.78 },
  { name: "银川", longitude: 106.23 }, { name: "乌鲁木齐", longitude: 87.62, aliases: ["乌市"] },
  { name: "香港", longitude: 114.17, aliases: ["香港特别行政区"] },
  { name: "澳门", longitude: 113.54, aliases: ["澳门特别行政区"] },
  { name: "台北", longitude: 121.57, aliases: ["台北市"] },
];

function normalize(value: string) {
  return value.trim().replace(/[\s　]/g, "").replace(/(特别行政区|自治区|省|市|地区|盟)$/g, "");
}

export function findCityLongitude(value: string) {
  const target = normalize(value);
  if (!target) return null;
  return CITY_LONGITUDES.find((city) => [city.name, ...(city.aliases ?? [])].some((alias) => normalize(alias) === target)) ?? null;
}

export function formatLongitude(longitude: number) {
  return `东经${longitude.toFixed(2)}°`;
}
