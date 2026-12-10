function isSensitiveKey(key: string) {
  const normalized = key.toLowerCase();
  return normalized === "auth" || normalized === "authorization";
}

export function safeObjectKeyNames(value: Record<string, unknown>) {
  return Object.keys(value)
    .slice(0, 10)
    .map((key) => (isSensitiveKey(key) ? "đã ẩn" : key.slice(0, 30)));
}

export function describeObjectShape(key: string, value: Record<string, unknown>) {
  const firstKey = Object.keys(value)[0];
  const firstValueType =
    firstKey === undefined
      ? "undefined"
      : isSensitiveKey(firstKey)
        ? "đã ẩn"
        : typeof value[firstKey];
  return `${key}: object, khóa: ${safeObjectKeyNames(value).join(",")}, typeof giá trị đầu: ${firstValueType}`;
}
