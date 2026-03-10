const { Worker } = require("bullmq");
const sharp = require("sharp");
const path = require("path");
const fs = require("fs");
require("dotenv").config();

const connection = {
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: parseInt(process.env.REDIS_PORT) || 6379,
  password: process.env.REDIS_PASSWORD,
  tls: {},
};

const processedDir = path.join(__dirname, "../processed");

if (!fs.existsSync(processedDir)) {
  fs.mkdirSync(processedDir, { recursive: true });
}

const worker = new Worker(
  "image-processing",
  async (job) => {
    const { imagePath } = job.data;

    console.log(`Worker processing job ${job.id}`);
    console.log(`Input path: ${imagePath}`);

    await job.updateProgress(10);

    if (!fs.existsSync(imagePath)) {
      throw new Error(`Image not found at path: ${imagePath}`);
    }

    await job.updateProgress(50);

    const fileName = path.basename(imagePath);
    const outputFileName = `processed-${Date.now()}-${fileName}`;
    const outputPath = path.join(processedDir, outputFileName);

    await sharp(imagePath)
      .resize(500)
      .jpeg({ quality: 70 })
      .toFile(outputPath);

    await job.updateProgress(100);

    console.log(`Job ${job.id} saved to: ${outputPath}`);

    return {
      output: outputPath,
      url: `/processed/${outputFileName}`,
    };
  },
  {
    connection,
    concurrency: 5,
  }
);

worker.on("completed", (job) => {
  console.log(`Job ${job.id} completed`);
});

worker.on("failed", (job, err) => {
  console.log(`Job ${job.id} failed`);
  console.log(`Attempt ${job.attemptsMade}/${job.opts.attempts}`);
  console.error(`Error: ${err.message}`);
});

console.log("Image worker running with concurrency 5");