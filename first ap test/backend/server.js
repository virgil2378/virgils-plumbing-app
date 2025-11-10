import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import appointments from "./routes/appointments.js";

dotenv.config();

const app = express();
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "*";

app.use(cors({ origin: FRONTEND_ORIGIN, credentials: true }));
app.use(express.json());

app.get("/", (_req, res) => res.json({ ok: true, service: "virgils-backend" }));
app.use("/api/appointments", appointments);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`✅ Backend running on port ${PORT}`));