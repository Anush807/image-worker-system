const { Queue } = require("bullmq");
require("dotenv").config();

const imageQueue = new Queue("image-processing", {
  connection: {
    host: process.env.REDIS_HOST || "127.0.0.1",
    port: parseInt(process.env.REDIS_PORT) || 6379,
    password: process.env.REDIS_PASSWORD,
    tls: {}
  },
});

module.exports = imageQueue;