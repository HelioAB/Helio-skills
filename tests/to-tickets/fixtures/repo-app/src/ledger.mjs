// Minimal append-only Event Ledger used by repo-app fixture.

export function createEventLedger(initial = []) {
  const entries = [...initial];
  return {
    appendEvent(entry) {
      const record = Object.freeze({ ...entry, seq: entries.length + 1 });
      entries.push(record);
      return record;
    },
    listEvents(filter = () => true) {
      return entries.filter(filter);
    },
  };
}
