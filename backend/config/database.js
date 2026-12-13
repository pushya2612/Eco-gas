import dns from 'dns';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

let mongod = null;

export const isDbConnected = () => mongoose.connection.readyState === 1;

const normalizeMongoUri = (rawUri) => {
  const uri = String(rawUri || '').trim();
  const schemeMatch = uri.match(/^(mongodb(?:\+srv)?:\/\/)(.+)$/i);
  if (!schemeMatch) return uri;

  const [, scheme, rest] = schemeMatch;
  const slashIdx = rest.indexOf('/');
  const authority = slashIdx === -1 ? rest : rest.slice(0, slashIdx);
  const pathAndQuery = slashIdx === -1 ? '' : rest.slice(slashIdx);
  const lastAt = authority.lastIndexOf('@');
  if (lastAt === -1) return uri;

  const userInfo = authority.slice(0, lastAt);
  const host = authority.slice(lastAt + 1);
  const colonIdx = userInfo.indexOf(':');
  if (colonIdx === -1) return uri;

  const user = userInfo.slice(0, colonIdx);
  const pass = userInfo.slice(colonIdx + 1);
  // Encode unencoded '@' in password if user pasted a raw password containing '@'
  const safePass = pass.includes('@') ? pass.replace(/@/g, '%40') : pass;
  return `${scheme}${user}:${safePass}@${host}${pathAndQuery}`;
};

const getConnectOptions = (mongoUri) => {
  const options = {
    serverSelectionTimeoutMS: 10000,
  };

  try {
    const parsed = new URL(mongoUri);
    const hasDbName = parsed.pathname && parsed.pathname !== '/';
    if (!hasDbName) {
      options.dbName = process.env.MONGODB_DB_NAME || 'ecogas';
    }
  } catch {
    // Let mongoose parse non-standard connection strings as-is
  }

  return options;
};

export const connectDB = async () => {
  const mongoUri = normalizeMongoUri(process.env.MONGODB_URI || 'mongodb://localhost:27017/ecogas');
  const connectOptions = getConnectOptions(mongoUri);
  console.log('[Database] Connecting to MongoDB...');

  // On Windows, Node's DNS resolver can default to 127.0.0.1 and refuse SRV lookups for Atlas
  if (
    mongoUri.startsWith('mongodb+srv://') &&
    dns.getServers().every((server) => server === '127.0.0.1' || server === '::1')
  ) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }

  try {
    const conn = await mongoose.connect(mongoUri, connectOptions);
    console.log(`[Database] Connected to MongoDB: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (primaryErr) {
    const isDnsOrTransientNetErr =
      primaryErr?.message?.includes('querySrv') ||
      primaryErr?.code === 'ECONNREFUSED' ||
      primaryErr?.name === 'MongoNetworkError';

    if (isDnsOrTransientNetErr) {
      try {
        if (mongoUri.startsWith('mongodb+srv://')) {
          dns.setServers(['8.8.8.8', '1.1.1.1']);
        }
        const conn = await mongoose.connect(mongoUri, connectOptions);
        console.log(`[Database] Connected to MongoDB: ${conn.connection.host}/${conn.connection.name}`);
        return conn;
      } catch (retryErr) {
        console.warn(`[Database] MongoDB retry failed (${retryErr.name}: ${retryErr.message}).`);
      }
    }

    console.warn(`[Database] Could not connect to MongoDB (${primaryErr.name}: ${primaryErr.message}).`);

    if (process.env.USE_MEMORY_SERVER === 'true') {
      try {
        console.log('[Database] Starting in-memory MongoDB server for local development...');
        const { MongoMemoryServer } = await import('mongodb-memory-server');
        mongod = await MongoMemoryServer.create({
          instance: { dbName: 'ecogas' },
        });
        const memoryUri = mongod.getUri();
        const conn = await mongoose.connect(memoryUri);
        console.log('[Database] Successfully connected to in-memory MongoDB.');
        return conn;
      } catch (memErr) {
        console.error(`[Database] In-memory MongoDB fallback failed (${memErr.name}).`);
        throw memErr;
      }
    }

    throw new Error('MongoDB connection failed. Check MONGODB_URI and confirm the database is reachable.', {
      cause: primaryErr,
    });
  }
};

export const closeDB = async () => {
  try {
    await mongoose.connection.close();
    if (mongod) {
      await mongod.stop();
    }
    console.log('[Database] MongoDB connection closed.');
  } catch (err) {
    console.error('[Database] Error closing MongoDB connection:', err);
  }
};
