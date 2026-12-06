// Publishers can supply either color independently. Preserve readable choices
// and supply a contrasting ink when their panel or the surrounding paper changes.
const hex = (value?: string) => value && /^#[0-9a-f]{6}$/i.test(value) ? value : undefined;

function luminance(color: string) {
  const channels = [1, 3, 5].map(start => {
    const s = parseInt(color.slice(start, start + 2), 16) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function ink(background: string, preferred: string) {
  const paper = luminance(background);
  const text = luminance(preferred);
  if ((Math.max(paper, text) + 0.05) / (Math.min(paper, text) + 0.05) >= 4.5) return preferred;
  return paper > 0.179 ? "#000000" : "#ffffff";
}

export function bannerInk(text?: string, background?: string, hero = false) {
  const authored = hex(text);
  const panel = hero ? undefined : hex(background);
  if (!authored && !panel) return "var(--hero-type)";
  const light = ink(panel ?? (hero ? "#f7f5f0" : "#e9e4da"), authored ?? "#172031");
  const dark = ink(panel ?? (hero ? "#141312" : "#302923"), authored ?? "#f5f1eb");
  return light === dark ? light : `light-dark(${light}, ${dark})`;
}
