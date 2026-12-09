import { S3Client, PutObjectCommand, ListObjectsV2Command, GetObjectCommand } from "@aws-sdk/client-s3";

const s3 = new S3Client({
  region: process.env.AWS_REGION || "us-east-2",
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  forcePathStyle: true,
});

const BUCKET = "uploads";
const KEY = "smoke-test/hello-plotph2.txt";
const PAYLOAD = `PlotPH2 Object Storage smoke test at ${new Date().toISOString()}`;

async function main() {
  console.log("1. Uploading test file to bucket:", BUCKET, "key:", KEY);
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: KEY,
      Body: PAYLOAD,
      ContentType: "text/plain; charset=utf-8",
    })
  );

  console.log("2. Listing objects in bucket:", BUCKET);
  const listed = await s3.send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: "smoke-test/" }));
  console.log("Objects found:", (listed.Contents || []).map((o) => `${o.Key} (${o.Size} bytes)`));

  console.log("3. Reading file back from bucket:", KEY);
  const got = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: KEY }));
  const text = await got.Body.transformToString("utf-8");
  console.log("Read contents:", text);
}

main().catch((err) => {
  console.error("Storage test failed:", err.message);
  process.exit(1);
});
