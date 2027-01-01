(function (root) {
  const dayMs = 86400000;
  function iso(year, month, day) {
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() + 1 !== month ||
      date.getUTCDate() !== day
    )
      return null;
    return date.toISOString().slice(0, 10);
  }
  function today(now = new Date()) {
    return iso(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }
  function offset(date, days) {
    return new Date(Date.parse(date) + days * dayMs).toISOString().slice(0, 10);
  }
  function monday(date) {
    return offset(date, -((new Date(date).getUTCDay() + 6) % 7));
  }
  function monthStart(date, delta = 0) {
    const [year, month] = date.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1 + delta, 1)).toISOString().slice(0, 10);
  }
  function explicit(d, m, y, reference) {
    const [year, month, day] = reference.split('-').map(Number);
    if (m === undefined && d > day) {
      const prev = monthStart(reference, -1).split('-').map(Number);
      return iso(prev[0], prev[1], d);
    }
    return iso(y === undefined ? year : y < 100 ? 2000 + y : y, m ?? month, d);
  }
  const calendar = { iso, today, offset, monday, monthStart, explicit, dayMs };
  if (typeof module !== 'undefined') module.exports = calendar;
  else root.Calendario = calendar;
})(this);
