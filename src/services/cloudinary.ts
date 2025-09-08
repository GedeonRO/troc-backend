import crypto from "crypto";

// Function to generate a Cloudinary upload signature
export const getUploadSignature = (req, res) => {
  const timestamp = Math.round(new Date().getTime() / 1000);

  const signature = crypto
    .createHash("sha1")
    .update(`timestamp=${timestamp}${process.env.CLOUDINARY_API_SECRET}`)
    .digest("hex");

  res.json({
    timestamp,
    signature,
    api_key: process.env.CLOUDINARY_API_KEY,
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  });
};
