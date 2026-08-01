export const nowWIB = () => {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utc + 7 * 3600000);
};

export const todayWIB = () => {
  const d = nowWIB();
  d.setHours(0, 0, 0, 0);
  return d;
};
