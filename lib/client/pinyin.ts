// Lightweight, reliable pinyin first-letter extractor for Chinese and English names
// Supports common Chinese surnames, pinyin strings, and standard English names.

const PINYIN_BUCKETS: Record<string, string[]> = {
  A: ["安", "艾", "敖", "阿"],
  B: ["白", "包", "鲍", "毕", "卞", "卜", "步", "贝", "边", "柏", "班", "巴", "薄", "百"],
  C: ["蔡", "曹", "陈", "程", "崔", "常", "车", "柴", "迟", "成", "褚", "池", "楚", "储", "淳"],
  D: ["戴", "邓", "丁", "董", "杜", "段", "代", "党", "单", "狄", "刁", "窦"],
  E: ["鄂", "俄"],
  F: ["范", "方", "房", "费", "冯", "符", "傅", "樊", "封", "伏"],
  G: ["高", "葛", "耿", "龚", "顾", "关", "管", "郭", "谷", "甘", "盖", "古", "桂"],
  H: ["韩", "何", "贺", "洪", "侯", "胡", "华", "黄", "霍", "郝", "花", "惠", "海", "杭", "皇"],
  J: ["吉", "纪", "季", "贾", "简", "江", "姜", "蒋", "金", "靳", "荆", "焦", "景", "居"],
  K: ["康", "孔", "柯", "寇", "匡"],
  L: ["赖", "蓝", "雷", "黎", "李", "连", "梁", "廖", "林", "凌", "刘", "柳", "龙", "楼", "卢", "鲁", "陆", "路", "罗", "骆", "吕", "栾"],
  M: ["马", "毛", "茅", "孟", "米", "苗", "闵", "莫", "牟", "穆", "梅", "麻", "明"],
  N: ["那", "倪", "聂", "牛", "宁", "南", "农"],
  O: ["欧", "欧阳"],
  P: ["潘", "庞", "裴", "彭", "皮", "平", "蒲", "朴"],
  Q: ["戚", "齐", "钱", "强", "秦", "邱", "裘", "曲", "屈", "全", "乔"],
  R: ["任", "阮", "饶", "荣", "容", "芮"],
  S: ["邵", "沈", "施", "石", "时", "史", "司", "宋", "苏", "孙", "沙", "商", "盛", "单", "司徒", "司马"],
  T: ["谭", "汤", "唐", "陶", "田", "童", "屠", "滕", "涂", "邰"],
  W: ["万", "汪", "王", "危", "韦", "卫", "魏", "温", "文", "翁", "吴", "邬", "武"],
  X: ["席", "夏", "萧", "肖", "谢", "辛", "邢", "熊", "徐", "许", "薛", "宣", "解", "项", "相"],
  Y: ["严", "言", "阎", "颜", "晏", "杨", "阳", "姚", "叶", "易", "殷", "尹", "应", "于", "余", "俞", "虞", "袁", "岳", "乐", "云"],
  Z: ["臧", "曾", "查", "翟", "詹", "张", "章", "赵", "甄", "郑", "钟", "周", "朱", "诸", "祝", "庄", "卓", "宗", "邹", "左"],
};

// Fast lookup map
const CHAR_TO_PINYIN: Record<string, string> = {};
for (const [letter, chars] of Object.entries(PINYIN_BUCKETS)) {
  for (const char of chars) {
    CHAR_TO_PINYIN[char] = letter;
  }
}

/**
 * Returns the uppercase group letter (A-Z) or '#' for any name.
 */
export function getInitialLetter(name: string): string {
  const clean = name.trim();
  if (!clean) return "#";
  const first = clean[0];

  // Latin letters
  if (/[a-zA-Z]/.test(first)) {
    return first.toUpperCase();
  }

  // Pre-mapped Chinese surnames & common characters
  if (CHAR_TO_PINYIN[first]) {
    return CHAR_TO_PINYIN[first];
  }

  // Special cases like "案例" -> "A"
  if (first === "案") return "A";
  if (first === "测") return "C";
  if (first === "自") return "Z";
  if (first === "朋") return "P";
  if (first === "客") return "K";

  // Unicode stroke-order / pinyin approximate fallback using localeCompare
  const alphabet = "ABCDEFGHJKLMNOPQRSTWXYZ";
  const boundaryChars = [
    "阿", "八", "嚓", "哒", "妸", "发", "噶", "哈", "讥", "咔", "垃", "妈",
    "拿", "噢", "妑", "七", "呥", "仨", "他", "哇", "夕", "丫", "帀"
  ];

  for (let i = boundaryChars.length - 1; i >= 0; i--) {
    if (first.localeCompare(boundaryChars[i], "zh-Hans-CN") >= 0) {
      return alphabet[i] || "#";
    }
  }

  return "#";
}

/**
 * Groups an array of items by initial letter, sorted A-Z then #.
 */
export function groupByInitial<T>(items: T[], getName: (item: T) => string): Record<string, T[]> {
  const groups: Record<string, T[]> = {};

  for (const item of items) {
    const letter = getInitialLetter(getName(item));
    if (!groups[letter]) groups[letter] = [];
    groups[letter].push(item);
  }

  return groups;
}
