export function displayPalaceName(name: string) {
  return name === "仆役" ? "朋友宫" : name;
}

function canonicalPalaceName(name: string) {
  return name === "朋友" || name === "朋友宫" ? "仆役" : name;
}

export function samePalaceName(left: string, right: string) {
  return canonicalPalaceName(left) === canonicalPalaceName(right);
}
