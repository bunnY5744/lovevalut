function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h;
}

export function sanitizeStreamUserId(roomId, userName) {
  const raw = `${roomId}_${userName}`.trim();
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "");
  const slice = cleaned.slice(0, 54);
  if (slice.length > 3) {
    return slice;
  }
  return `u${Math.abs(hash(`${roomId}_${userName}`)).toString(36)}`.slice(0, 54);
}

export function sanitizeStreamCallId(roomId) {
  const cleaned = `${roomId}`.replace(/[^a-zA-Z0-9_-]/g, "");
  const base = cleaned.length ? cleaned : "room";
  const id = `lv_${base}`.slice(0, 64);
  return id.length > 4 ? id : "lv_room";
}
