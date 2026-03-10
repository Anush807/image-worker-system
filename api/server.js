const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const imageQueue = require("../queue/imageQueue");
const { createBullBoard } = require("@bull-board/api");
const { BullMQAdapter } = require("@bull-board/api/bullMQAdapter");
const { ExpressAdapter } = require("@bull-board/express");
require("dotenv").config();
const cors = require("cors")
// Serve processed images as static files


const app = express();
const PORT = process.env.PORT;

const uploadDir = path.join(__dirname, "../uploads");

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueName = Date.now() + "-" + file.originalname;
    cb(null, uniqueName);
  }
});

const upload = multer({ storage });

const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath("/admin/queues"); 

createBullBoard({
  queues: [new BullMQAdapter(imageQueue)],
  serverAdapter
});

// Serve processed images as static files
app.use("/processed", express.static(path.join(__dirname, "../processed")));
app.use(cors({ origin: "http://localhost:5173" }))

app.use("/admin/queues", serverAdapter.getRouter());

app.post("/upload", upload.single("image"), async (req, res) => {
  try {

    if (!req.file) {
      return res.status(400).json({
        message: "No file uploaded"
      });
    }

    const imagePath = req.file.path;

    /*
    Add job to queue
    */
   const job = await imageQueue.add(
  "process-image",
  { imagePath },
  {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 2000
    },
    removeOnComplete: false,
    removeOnFail: false
  }
);

    res.json({
      message: "Image uploaded successfully",
      jobId: job.id,
      imagePath
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Server error"
    });
  }
});


app.get("/job/:id", async (req, res) => {
  try {

    const jobId = req.params.id;

    const job = await imageQueue.getJob(jobId);

    if (!job) {
      return res.status(404).json({
        message: "Job not found"
      });
    }

    const state = await job.getState();
    const progress = job.progress;

      res.json({
    jobId: req.params.id,
    state,
    progress,
    result: job.returnvalue || null    // this will now be { output, url }
  });

  } catch (error) {
    res.status(500).json({
      message: "Server error"
    });
  }
});

/*
Health check route
*/
app.get("/", (req, res) => {
  res.send("Image Processing API Running");
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});