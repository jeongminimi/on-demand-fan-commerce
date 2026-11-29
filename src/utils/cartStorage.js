export const CART_STORAGE_KEY = "demand_cart";

// 이전 버전의 장바구니를 처음 읽을 때 새 키로 이전합니다.
const LEGACY_CART_STORAGE_KEY = "contextverse_cart";

export function readCartStorage() {
  const saved = localStorage.getItem(CART_STORAGE_KEY);
  if (saved !== null) return saved;
  const legacy = localStorage.getItem(LEGACY_CART_STORAGE_KEY);
  if (legacy === null) return null;
  try {
    if (!Array.isArray(JSON.parse(legacy))) return null;
  } catch {
    return null;
  }
  localStorage.setItem(CART_STORAGE_KEY, legacy);
  localStorage.removeItem(LEGACY_CART_STORAGE_KEY);
  return legacy;
}
