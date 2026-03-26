require("dotenv").config();

const redisPort = Number.parseInt(process.env.REDIS_PORT || "6379", 10);
const shouldUseTls =
  process.env.REDIS_TLS === "true" ||
  process.env.REDIS_URL?.startsWith("rediss://");

const baseConnection = process.env.REDIS_URL
  ? { url: process.env.REDIS_URL }
  : {
      host: process.env.REDIS_HOST || "127.0.0.1",
      port: Number.isNaN(redisPort) ? 6379 : redisPort,
      password: process.env.REDIS_PASSWORD || undefined,
    };

const redisConnection = shouldUseTls
  ? { ...baseConnection, tls: {} }
  : baseConnection;

module.exports = redisConnection;
