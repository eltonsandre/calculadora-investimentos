/**
 * Calendários determinísticos usados nos testes.
 * Não representa feriados oficiais: os feriados são explicitamente definidos
 * por cada teste para que a suíte não dependa de atualizações externas.
 */
export function createTestCalendar({ holidays = [], weekendDays = [0, 6] } = {}) {
  const holidaySet = new Set(holidays);

  return {
    id: 'test-calendar',
    isBusinessDay(isoDate) {
      const [year, month, day] = isoDate.split('-').map(Number);
      const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
      return !weekendDays.includes(weekday) && !holidaySet.has(isoDate);
    }
  };
}
