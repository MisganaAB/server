const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const app = express();
const allowedOrigins = [
  process.env.FRONTEND_URL,
  "http://localhost:5173",
].filter(Boolean);
app.use(
  cors({
    origin: (origin, cb) => {
      // allow requests with no origin (e.g. curl, server-to-server)
      if (!origin) return cb(null, true);
      if (allowedOrigins.includes(origin)) return cb(null, true);
      if (/^https:\/\/qr-menu(-[a-z0-9-]+)?\.vercel\.app$/.test(origin))
        return cb(null, true);
      return cb(new Error("CORS policy: origin not allowed"));
    },
    credentials: true,
  }),
);
app.use(cookieParser());
app.use(express.json());
const port = process.env.PORT || 3000;

app.get("/api/v1/")



app.listen(port, () => {
  console.log(`listening on port: ${port}...`);
});
