
require("dotenv").config();

const app = require("./backendsrc/app");
const connectDB = require("./backendsrc/database/db");

const PORT = process.env.PORT || 3000;

async function startServer() {
  if (!process.env.JWT_SECRET) {
    throw new Error("Set JWT_SECRET before starting the server.");
  }
  await connectDB();

  app.listen(PORT, () => {
    console.log(`VeriHire backend running on port ${PORT}`);
  });
}

startServer().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
