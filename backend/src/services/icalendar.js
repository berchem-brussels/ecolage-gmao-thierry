/**
 * Fichiers iCalendar (RFC 5545) des réservations de salles (cahier des charges SAL-08, M365-06 ; version 0.29.0, étape
 * 24, point 2), écrits sans bibliothèque (aucune brique hors stack) :
 *   1. Heure murale de Bruxelles (TZID=Europe/Brussels) avec sa définition VTIMEZONE (heure d'été du dernier dimanche de
 *      mars au dernier dimanche d'octobre) : Outlook, Google et Apple placent le créneau à la bonne heure toute l'année.
 *   2. Un événement par réservation : UID stable (numéro de la réservation), SEQUENCE qui augmente à l'annulation,
 *      STATUS CONFIRMED, TENTATIVE (en attente) ou CANCELLED. Une fin à 24:00 devient minuit le lendemain.
 *   3. Textes échappés (\\ ; , et retours à la ligne) et lignes repliées à 75 octets (UTF-8 jamais coupé au milieu d'un
 *      caractère) ; fins de ligne CRLF. La GMAO n'y ajoute ni adresse électronique ni nom de personne.
 *   4. METHOD:PUBLISH : un fichier à ouvrir pour l'ajouter à son agenda (pas de réponse attendue ; aucune écriture dans
 *      les calendriers Exchange, A-04). Un flux d'abonnement (X-WR-CALNAME) se lit de la même façon.
 */
const VTIMEZONE = [
  'BEGIN:VTIMEZONE', 'TZID:Europe/Brussels',
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
  'END:VTIMEZONE',
];

/** Règle 3 : texte échappé (TEXT de la RFC 5545). */
const echapper = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Règle 3 : ligne repliée à 75 octets, sans couper un caractère UTF-8. */
function replier(ligne) {
  const out = [];
  let courant = '';
  let octets = 0;
  for (const c of ligne) {
    const n = Buffer.byteLength(c, 'utf8');
    if (octets + n > (out.length ? 74 : 75)) { out.push(courant); courant = ''; octets = 0; }
    courant += c;
    octets += n;
  }
  out.push(courant);
  return out.join('\r\n ');
}

const compact = (date, hhmm) => `${date.replace(/-/g, '')}T${hhmm.replace(':', '')}00`;
const lendemain = (date) => new Date(Date.parse(`${date}T12:00:00Z`) + 86400000).toISOString().slice(0, 10);
/** Règle 2 : « 24:00 » est minuit le lendemain. */
const finLocale = (date, hhmm) => (hhmm === '24:00' ? compact(lendemain(date), '00:00') : compact(date, hhmm));
const horodatage = (d = new Date()) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/**
 * Un calendrier : evenements = [{ uid, date, debut, fin, resume, lieu, description, statut, sequence }].
 * options : { nom } (flux d'abonnement), { maintenant }.
 */
function calendrier(evenements, { nom, maintenant = new Date() } = {}) {
  const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GMAO//Reservations de salles//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  if (nom) l.push(`X-WR-CALNAME:${echapper(nom)}`, 'X-WR-TIMEZONE:Europe/Brussels', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H');
  l.push(...VTIMEZONE);
  const stamp = horodatage(maintenant);
  for (const e of evenements) {
    l.push('BEGIN:VEVENT', `UID:${echapper(e.uid)}`, `DTSTAMP:${stamp}`, `SEQUENCE:${e.sequence || 0}`,
      `DTSTART;TZID=Europe/Brussels:${compact(e.date, e.debut)}`, `DTEND;TZID=Europe/Brussels:${finLocale(e.date, e.fin)}`,
      `SUMMARY:${echapper(e.resume)}`);
    if (e.lieu) l.push(`LOCATION:${echapper(e.lieu)}`);
    if (e.description) l.push(`DESCRIPTION:${echapper(e.description)}`);
    l.push(`STATUS:${e.statut || 'CONFIRMED'}`, 'TRANSP:OPAQUE', 'END:VEVENT');
  }
  l.push('END:VCALENDAR');
  return `${l.map(replier).join('\r\n')}\r\n`;
}

module.exports = { calendrier, echapper, replier, finLocale };
