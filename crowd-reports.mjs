import { createHash } from 'node:crypto';
import { BlobPreconditionFailedError, get, put } from '@vercel/blob';

const pathname = 'station-crowd-reports.json';
const lifetime = 45 * 60000;
const cooldown = 2 * 60000;
const maxReports = 250;

export const crowdReportsEnabled = () =>
  process.env.VAATSATHI_CROWD_BLOB_ENABLED === '1' && Boolean(process.env.BLOB_READ_WRITE_TOKEN);

function ownerHash(owner) {
  return createHash('sha256').update(owner).digest('hex');
}

async function readStore(abortSignal) {
  const result = await get(pathname, { access: 'private', useCache: false, abortSignal });
  if (!result) return { etag: null, records: [] };
  const records = await new Response(result.stream).json();
  const now = Date.now();
  return {
    etag: result.blob.etag,
    records: records.filter(record => record.at <= now && now - record.at <= lifetime)
  };
}

export async function readCrowdReports(owner) {
  const { records } = await readStore(AbortSignal.timeout(3000));
  const hash = ownerHash(owner);
  return {
    mode: 'crowd',
    records: records.map(({ reporter, ...record }) => ({ ...record, mine: reporter === hash }))
  };
}

export async function writeCrowdReport(record, owner) {
  const reporter = ownerHash(owner);
  const abortSignal = AbortSignal.timeout(5000);
  for (let attempt = 0; attempt < 3; attempt++) {
    const { etag, records } = await readStore(abortSignal);
    const previous = records.find(row => row.station === record.station && row.reporter === reporter);
    if (previous?.id === record.id) return { ok: true };
    if (previous && record.at - previous.at < cooldown) return { error: 'crowdCooldown', status: 429 };

    const updated = [{ ...record, reporter }, ...records.filter(row => row !== previous)].slice(0, maxReports);
    try {
      await put(pathname, JSON.stringify(updated), {
        access: 'private', contentType: 'application/json', allowOverwrite: Boolean(etag),
        ifMatch: etag ?? undefined, ttlDays: 1, abortSignal
      });
      return { ok: true };
    } catch (error) {
      // The first writer may have created the blob since our read returned no object.
      if (attempt === 2 || abortSignal.aborted || (etag && !(error instanceof BlobPreconditionFailedError))) throw error;
    }
  }
}
