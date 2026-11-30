const siteRoot = new URL("./", import.meta.url);

export function siteUrl(path) {
  return new URL(path, siteRoot);
}

export async function loadEvents() {
  const response = await fetch(siteUrl("events.json"));
  if (!response.ok) throw new Error(`Could not load events (${response.status})`);
  return response.json();
}

const number = new Intl.NumberFormat("ja-JP");
export const yen = (value) => `￥${number.format(value)}`;
