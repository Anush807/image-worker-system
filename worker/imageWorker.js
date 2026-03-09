const { Worker } = require("bullmq");
const sharp = require("sharp");
const path = require("path");
const fs = require("fs");
require("dotenv").config();

const connection = {
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: 6379
};

const processedDir = path.join(__dirname, "../processed");

if (!fs.existsSync(processedDir)) {
  fs.mkdirSync(processedDir);
}

const worker = new Worker(
  "image-processing",
  async (job) => {

    const { imagePath } = job.data;

    console.log(`Worker processing job ${job.id}`);

    await job.updateProgress(10);

    const fileName = path.basename(imagePath);

    const outputPath = path.join(
      processedDir,
      `processed-${Date.now()}-${fileName}`
    );

    if (!fs.existsSync(imagePath)) {
      throw new Error("Image not found");
    }

    await job.updateProgress(50);

    await sharp(imagePath)
      .resize(500)
      .jpeg({ quality: 70 })
      .toFile(outputPath);

    await job.updateProgress(100);

    return {
      output: outputPath
    };

  },
  {
    connection,
    concurrency: 5
  }
);

worker.on("completed", (job) => {
  console.log(`Job ${job.id} completed`);
});

worker.on("failed", (job, err) => {
  console.log(`Job ${job.id} failed`);
  console.log(`Attempt ${job.attemptsMade}/${job.opts.attempts}`);
});

console.log("Image worker running with concurrency 5");