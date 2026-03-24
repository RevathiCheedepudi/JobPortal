import { catchAsyncErrors } from "../middlewares/catchAsyncError.js";
import ErrorHandler from "../middlewares/error.js";
import { Application } from "../models/applicationSchema.js";
import { Job } from "../models/jobSchema.js";
import cloudinary from "cloudinary";
import fs from "fs";
import Notification from "../models/notificationModel.js";
/* -------------------- PDF TEXT EXTRACTION -------------------- */
async function extractTextFromPDF(filePath) {
  const fs = await import("fs");
  const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");

  // Read file as Buffer
  const fileData = fs.readFileSync(filePath);

  // ✅ Convert Buffer → Uint8Array (IMPORTANT FIX)
  const uint8Array = new Uint8Array(fileData);

  const pdf = await pdfjsLib.getDocument({ data: uint8Array }).promise;

  let text = "";

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items.map((item) => item.str).join(" ");
    text += pageText + " ";
  }

  return text;
}
/* -------------------- SIMPLE SCORING FUNCTION -------------------- */
const calculateScore = (resumeText, jobDescription) => {
  const keywords = jobDescription.toLowerCase().split(" ");
  let score = 0;

  keywords.forEach((word) => {
    if (resumeText.toLowerCase().includes(word)) {
      score++;
    }
  });

  return score;
};
export const updateApplicationStatus = catchAsyncErrors(
  async (req, res, next) => {

    const { id } = req.params;
    const { status } = req.body;

    const application = await Application.findById(id);

    if (!application) {
      return next(new ErrorHandler("Application not found!", 404));
    }

    application.status = status;
    await application.save();

    res.status(200).json({
      success: true,
      message: "Application status updated",
    });
  }
);

/* -------------------- POST APPLICATION -------------------- */
export const postApplication = catchAsyncErrors(async (req, res, next) => {
  const { role } = req.user;

  if (role === "Employer") {
    return next(
      new ErrorHandler("Employer not allowed to access this resource.", 400)
    );
  }

  if (!req.files || Object.keys(req.files).length === 0) {
    return next(new ErrorHandler("Resume File Required!", 400));
  }

  const { resume } = req.files;

  if (resume.mimetype !== "application/pdf") {
    return next(
      new ErrorHandler("Please upload PDF resume only.", 400)
    );
  }

  try {
    console.log("Temp File Path:", resume.tempFilePath);
    console.log("File Size:", resume.size);

    /* ---------- 1️⃣ UPLOAD FIRST ---------- */
    const cloudinaryResponse = await cloudinary.uploader.upload(
      resume.tempFilePath,
      {
        resource_type: "raw",
        format: "pdf",
      }
    );

    if (!cloudinaryResponse || cloudinaryResponse.error) {
      return next(new ErrorHandler("Cloudinary upload failed.", 500));
    }

    console.log("Cloudinary URL:", cloudinaryResponse.secure_url);

    /* ---------- 2️⃣ THEN EXTRACT TEXT ---------- */
    const resumeText = await extractTextFromPDF(resume.tempFilePath);

    const { name, email, coverLetter, phone, address, jobId } = req.body;

    if (!jobId) {
      return next(new ErrorHandler("Job not found!", 404));
    }

    const jobDetails = await Job.findById(jobId);
    if (!jobDetails) {
      return next(new ErrorHandler("Job not found!", 404));
    }

    const score = calculateScore(resumeText, jobDetails.description);

    let status = score >= 5 ? "shortlisted" : "rejected";

    const application = await Application.create({
      name,
      email,
      coverLetter,
      phone,
      address,
      applicantID: {
        user: req.user._id,
        role: "Job Seeker",
      },
      employerID: {
        user: jobDetails.postedBy,
        role: "Employer",
      },
      resume: {
        public_id: cloudinaryResponse.public_id,
        url: cloudinaryResponse.secure_url,
      },
      status,
      score,
      processed: true,
    });

   await Notification.create({
  userId: req.user._id,
  message:
    status === "shortlisted"
      ? `🎉 You have been shortlisted for ${jobDetails.title}`
      : `❌ Your application for ${jobDetails.title} was not shortlisted`,
  type: status,
});

    /* ---------- 3️⃣ DELETE TEMP FILE ---------- */
    fs.unlinkSync(resume.tempFilePath);

    res.status(200).json({
      success: true,
      message: "Application Submitted and Automatically Screened!",
      application,
    });

  } catch (error) {
    console.log("APPLICATION ERROR:", error);
    return next(error);
  }
});

/* -------------------- EMPLOYER GET ALL APPLICATIONS -------------------- */
export const employerGetAllApplications = catchAsyncErrors(
  async (req, res, next) => {
    const { role } = req.user;

    if (role === "Job Seeker") {
      return next(
        new ErrorHandler("Job Seeker not allowed to access this resource.", 400)
      );
    }

    const { _id } = req.user;

    const applications = await Application.find({
      "employerID.user": _id,
    });

    res.status(200).json({
      success: true,
      applications,
    });
  }
);

/* -------------------- JOB SEEKER GET ALL APPLICATIONS -------------------- */
export const jobseekerGetAllApplications = catchAsyncErrors(
  async (req, res, next) => {
    const { role } = req.user;

    if (role === "Employer") {
      return next(
        new ErrorHandler("Employer not allowed to access this resource.", 400)
      );
    }

    const { _id } = req.user;

    const applications = await Application.find({
      "applicantID.user": _id,
    });

    res.status(200).json({
      success: true,
      applications,
    });
  }
);

/* -------------------- JOB SEEKER DELETE APPLICATION -------------------- */
export const jobseekerDeleteApplication = catchAsyncErrors(
  async (req, res, next) => {
    const { role } = req.user;

    if (role === "Employer") {
      return next(
        new ErrorHandler("Employer not allowed to access this resource.", 400)
      );
    }

    const { id } = req.params;

    const application = await Application.findById(id);

    if (!application) {
      return next(new ErrorHandler("Application not found!", 404));
    }

    await application.deleteOne();

    res.status(200).json({
      success: true,
      message: "Application Deleted!",
    });
  }
);
