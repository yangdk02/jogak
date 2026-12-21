const leaseAgeMs = 3 * 60 * 1000;
const supported = process.env.FIRESTORE_EMULATOR_HOST;
const project = process.env.JOGAK_PROJECT_ID;
const database = process.env.JOGAK_FIRESTORE_DATABASE_ID;
const token = supported ? 'owner' : process.env.JOGAK_GOOGLE_ACCESS_TOKEN;

if (!project || !database || !token) {
  throw new Error('Set the cleanup project, database and access token.');
}

const origin = supported ? `http://${supported}` : 'https://firestore.googleapis.com';
const documents = `projects/${encodeURIComponent(project)}/databases/${encodeURIComponent(database)}/documents`;
const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
const idOf = (entry) => entry.mapValue.fields.id.stringValue;
const isBot = (seat) => seat.mapValue.fields.isBot.booleanValue;
const stringList = (values) => ({ arrayValue: { values: values.map((stringValue) => ({ stringValue })) } });

async function request(path, options, allowConcurrentChange = false) {
  const result = await fetch(`${origin}/v1/${path}`, { ...options, headers });
  if (!result.ok) {
    const error = await result.json().catch(() => ({}));
    if (allowConcurrentChange && ['FAILED_PRECONDITION', 'ABORTED', 'NOT_FOUND'].includes(error.error?.status)) {
      return result;
    }
    throw new Error(`Firestore cleanup: HTTP ${result.status} ${error.error?.status ?? ''} ${error.error?.message ?? ''}`);
  }
  return result;
}

function planCleanup(room, cutoff) {
  const fields = room.fields;
  const lastSeen = fields.lastSeen?.mapValue?.fields ?? {};
  const changedAt = Date.parse(fields.updatedAt?.timestampValue ?? '');
  if (fields.status?.stringValue !== 'waiting' || fields.activeMatchId?.stringValue ||
      !fields.lastSeen || !Number.isFinite(changedAt) || changedAt >= cutoff) return null;

  const seats = fields.seats?.arrayValue?.values ?? [];
  const spectators = fields.spectators?.arrayValue?.values ?? [];
  const recent = (entry) => Date.parse(lastSeen[idOf(entry)]?.timestampValue ?? '') >= cutoff;
  const remainingSeats = seats.filter((seat) => isBot(seat) || recent(seat));
  const remainingSpectators = spectators.filter(recent);
  const participants = remainingSeats.filter((seat) => !isBot(seat)).map(idOf);
  const observers = remainingSpectators.map(idOf);
  const members = [...participants, ...observers];
  if (members.length === 0) return { remove: true };

  const host = fields.hostId.stringValue;
  const nextHost = members.includes(host) ? host : members[0];
  const presence = Object.fromEntries(members.filter((id) => lastSeen[id]).map((id) => [id, lastSeen[id]]));
  if (remainingSeats.length === seats.length && remainingSpectators.length === spectators.length &&
      nextHost === host && Object.keys(presence).length === Object.keys(lastSeen).length) return null;

  return { fields: {
    seats: { arrayValue: { values: remainingSeats.map((seat) => {
      const hostSeat = !isBot(seat) && idOf(seat) === nextHost;
      return { mapValue: { fields: {
        ...seat.mapValue.fields,
        isHost: { booleanValue: hostSeat },
        ...(hostSeat ? { isReady: { booleanValue: true } } : {}),
      } } };
    }) } },
    spectators: { arrayValue: { values: remainingSpectators } },
    participantIds: stringList(participants),
    spectatorIds: stringList(observers),
    hostId: { stringValue: nextHost },
    lastSeen: { mapValue: { fields: presence } },
    updatedAt: { timestampValue: new Date().toISOString() },
  } };
}

const query = await request(`${documents}:runQuery`, {
  method: 'POST',
  body: JSON.stringify({ structuredQuery: {
    from: [{ collectionId: 'rooms' }],
    where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'waiting' } } },
  } }),
});
const cutoff = Date.now() - leaseAgeMs;
const counts = { checked: 0, deleted: 0, updated: 0, concurrent: 0 };
for (const { document: room } of await query.json()) {
  if (!room) continue;
  counts.checked++;
  const action = planCleanup(room, cutoff);
  if (!action) continue;

  // A heartbeat, join or game start after the query invalidates this precondition.
  const write = action.remove ? { delete: room.name } : {
    update: { name: room.name, fields: action.fields },
    updateMask: { fieldPaths: Object.keys(action.fields) },
  };
  const response = await request(`${documents}:commit`, {
    method: 'POST',
    body: JSON.stringify({ writes: [{ ...write, currentDocument: { updateTime: room.updateTime } }] }),
  }, true);
  if (!response.ok) counts.concurrent++;
  else if (action.remove) counts.deleted++;
  else counts.updated++;
}
console.log(JSON.stringify(counts));
