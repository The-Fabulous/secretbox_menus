const NetworkSettings = (() => {
  'use strict';
  const days = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
  const modes = new Map([['unknown', 'Не указано'], ['hours', 'По часам'], ['off', 'Выходной'], ['all', 'Круглосуточно']]);
  const statuses = new Map([['unknown', 'Не указан'], ['active', 'В строю'], ['inactive', 'Не в строю']]);
  const isTime = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  function normalize(record = {}, hours) {
    const fallback = BranchHours.parseDaily(hours) || BranchHours.defaultDay();
    return {
      status: statuses.has(record?.status) ? record.status : 'unknown',
      days: days.map((_, i) => {
        const value = record?.days?.[i];
        const mode = modes.has(value?.mode) ? value.mode : 'unknown';
        const valid = isTime(value?.start) && isTime(value?.end) && value.start !== value.end;
        if (mode === 'unknown') return { ...fallback };
        return mode === 'hours'
          ? (valid ? { mode, start: value.start, end: value.end } : { mode: 'unknown' })
          : { mode };
      }),
    };
  }
  function key(network, branch) {
    return 'secretbox:demo-network:v1:' + encodeURIComponent(network) + ':' + encodeURIComponent(branch);
  }
  return { days, modes, statuses, isTime, normalize, key };
})();
