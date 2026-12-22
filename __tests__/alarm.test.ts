import { ALARM_WINDOW_MIN, FOLLOW_UP_COUNT, activeOccurrence, currentOccurrence, followUpsOf, isTaken, nextOccurrence, occurrenceKey, pendingFollowUps, skippedOccurrence } from '../src/domain/alarm';

const at = (d: number, h: number, m: number, s = 0) => new Date(2027, 0, d, h, m, s);

describe('alarm domain', () => {
  it('non è attivo prima dell\'orario', () => expect(activeOccurrence('08:00', at(10, 7, 59))).toBeNull());
  it('è attivo dall\'orario fino a fine finestra', () => {
    expect(activeOccurrence('08:00', at(10, 8, 0))).toEqual(at(10, 8, 0));
    expect(activeOccurrence('08:00', at(10, 8, ALARM_WINDOW_MIN - 1))).toEqual(at(10, 8, 0));
    expect(activeOccurrence('08:00', at(10, 8, ALARM_WINDOW_MIN))).toBeNull();
  });
  it('dopo "Interrompi" la stessa occorrenza non è più attiva, la successiva sì', () => {
    const key = occurrenceKey(at(10, 8, 0));
    expect(key).toBe('2027-01-10T08:00');
    expect(activeOccurrence('08:00', at(10, 8, 3), key)).toBeNull();
    expect(activeOccurrence('08:00', at(11, 8, 3), key)).toEqual(at(11, 8, 0));
  });
  it('gestisce la finestra a cavallo della mezzanotte', () => {
    expect(activeOccurrence('23:55', at(11, 0, 2))).toEqual(at(10, 23, 55));
  });
  it('nextOccurrence è strettamente nel futuro', () => {
    expect(nextOccurrence('08:00', at(10, 7, 0))).toEqual(at(10, 8, 0));
    expect(nextOccurrence('08:00', at(10, 8, 0))).toEqual(at(11, 8, 0));
  });
  it('followUpsOf produce COUNT notifiche a un minuto di distanza', () => {
    const f = followUpsOf(at(10, 8, 0));
    expect(f).toHaveLength(FOLLOW_UP_COUNT);
    expect(f[0]).toEqual(at(10, 8, 1));
    expect(f[FOLLOW_UP_COUNT - 1]).toEqual(at(10, 8, FOLLOW_UP_COUNT));
  });
  it('pendingFollowUps: prima dell\'orario solo la prossima occorrenza', () => {
    const p = pendingFollowUps('08:00', at(10, 7, 0));
    expect(p).toHaveLength(FOLLOW_UP_COUNT);
    expect(p[0]).toEqual(at(10, 8, 1));
  });
  it('pendingFollowUps: durante l\'allarme le residue + quelle di domani', () => {
    const p = pendingFollowUps('08:00', at(10, 8, 3, 30));
    expect(p[0]).toEqual(at(10, 8, 4));
    expect(p).toHaveLength(FOLLOW_UP_COUNT - 3 + FOLLOW_UP_COUNT);
    expect(p[p.length - 1]).toEqual(at(11, 8, FOLLOW_UP_COUNT));
  });
  it('pendingFollowUps dopo Interrompi: solo quelle di domani', () => {
    const p = pendingFollowUps('08:00', at(10, 8, 3), occurrenceKey(at(10, 8, 0)));
    expect(p).toHaveLength(FOLLOW_UP_COUNT);
    expect(p[0]).toEqual(at(11, 8, 1));
  });
});

describe('assunta: occorrenza corrente e ripetizioni', () => {
  it('currentOccurrence: dopo l\'orario è quella di oggi, prima è quella di oggi (segnabile in anticipo)', () => {
    expect(currentOccurrence('08:00', at(10, 8, 30))).toEqual(at(10, 8, 0));
    expect(currentOccurrence('08:00', at(10, 6, 0))).toEqual(at(10, 8, 0));
  });
  it('currentOccurrence: a cavallo di mezzanotte resta quella di ieri finché la finestra è aperta', () => {
    expect(currentOccurrence('23:55', at(11, 0, 10))).toEqual(at(10, 23, 55));
    expect(currentOccurrence('23:55', at(11, 12, 0))).toEqual(at(11, 23, 55));
  });
  it('isTaken confronta con la chiave dell\'occorrenza corrente e il giorno dopo si riparte', () => {
    const key = occurrenceKey(at(10, 8, 0));
    expect(isTaken('08:00', at(10, 9, 0), key)).toBe(true);
    expect(isTaken('08:00', at(11, 9, 0), key)).toBe(false);
    expect(isTaken('08:00', at(10, 9, 0), undefined)).toBe(false);
  });
  it('pendingFollowUps con assunta in anticipo salta oggi e passa a domani', () => {
    const p = pendingFollowUps('08:00', at(10, 6, 0), occurrenceKey(at(10, 8, 0)));
    expect(p).toHaveLength(FOLLOW_UP_COUNT);
    expect(p[0]).toEqual(at(11, 8, 1));
  });
  it('le ripetizioni durano FOLLOW_UP_COUNT minuti e la finestra le copre', () => {
    expect(FOLLOW_UP_COUNT).toBe(30);
    expect(ALARM_WINDOW_MIN).toBeGreaterThan(FOLLOW_UP_COUNT);
  });
});

describe('skippedOccurrence', () => {
  const key = occurrenceKey(at(10, 8, 0));
  it('salta l\'occorrenza di oggi solo se ancora futura e segnata come assunta', () => {
    expect(skippedOccurrence('08:00', at(10, 7, 0), key)).toEqual(at(10, 8, 0));
    expect(skippedOccurrence('08:00', at(10, 8, 0), key)).toBeNull();
    expect(skippedOccurrence('08:00', at(10, 7, 0))).toBeNull();
    expect(skippedOccurrence('08:00', at(11, 7, 0), key)).toBeNull();
  });
});
