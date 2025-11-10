// Routes: /api/appointments (ESM)

import express from "express";
import path from "path";
import fs from "fs";
import os from "os";
import { fileURLToPath } from "url";
import { PrismaClient } from "@prisma/client";
import { createEvent, updateEvent, deleteEvent } from "../services/appleCalDAV.js";

const prisma = new PrismaClient();
const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function toIcsUtc(dt) {
  const d = new Date(dt);
  const pad = (n) => String(n).padStart(2, "0");
  const y = d.getUTCFullYear();
  const m = pad(d.getUTCMonth() + 1);
  const day = pad(d.getUTCDate());
  const hh = pad(d.getUTCHours());
  const mm = pad(d.getUTCMinutes());
  return `${y}${m}${day}T${hh}${mm}00Z`;
}

function makeIcs({ uid, title, description, startISO, endISO, location }) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Virgils Plumbing//Appointments//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${toIcsUtc(new Date())}`,
    `DTSTART:${toIcsUtc(startISO)}`,
    `DTEND:${toIcsUtc(endISO)}`,
    `SUMMARY:${(title || "").replace(/\n/g, " ")}`,
    `DESCRIPTION:${(description || "").replace(/\n/g, " ")}`,
    `LOCATION:${(location || "").replace(/\n/g, " ")}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  return lines.join("\r\n");
}

router.get("/", async (_req, res) => {
  try {
    const appointments = await prisma.appointment.findMany({
      include: { customer: true },
      orderBy: { dateTime: "asc" },
    });
    res.json({ appointments });
  } catch (e) {
    res.status(500).json({ error: "Failed to list" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { name, phone, email, serviceType, dateTime, duration, addToCalendar, address } = req.body || {};
    if (!name || !phone || !dateTime) return res.status(400).json({ error: "Missing required fields" });

    let customer = null;
    if (email) customer = await prisma.customer.findFirst({ where: { email } });
    if (!customer && phone) customer = await prisma.customer.findFirst({ where: { phone } });
    if (!customer) customer = await prisma.customer.create({ data: { name, phone, email: email || "" } });
    if (customer && customer.name !== name) {
      customer = await prisma.customer.update({ where: { id: customer.id }, data: { name } });
    }

    let appt = await prisma.appointment.create({
      data: {
        customerId: customer.id,
        serviceType: serviceType || "Service",
        dateTime: new Date(dateTime),
        duration: parseInt(duration || 60, 10),
        status: "booked",
        paymentStatus: "pending",
        location: address || null,
      },
      include: { customer: true },
    });

    if (addToCalendar) {
      try {
        const uid = `virgils-${appt.id}@appointments`;
        const startISO = new Date(appt.dateTime).toISOString();
        const endISO = new Date(new Date(appt.dateTime).getTime() + (appt.duration || 60) * 60000).toISOString();
        const summary = `${appt.serviceType} — ${appt.customer?.name || "Customer"}`;
        const description = `Virgil's Plumbing appointment for ${appt.customer?.name || ""} (${appt.customer?.phone || ""})`;
        const created = await createEvent({ uid, summary, description, startISO, endISO, location: appt.location || "" });
        if (created?.href) {
          appt = await prisma.appointment.update({
            where: { id: appt.id },
            data: { caldavUid: uid, caldavHref: created.href, caldavEtag: created.etag || null },
            include: { customer: true },
          });
        }
      } catch {}
    }

    res.status(201).json({ appointment: appt });
  } catch (e) {
    res.status(500).json({ error: "Failed to create" });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { notes, paymentStatus, timeSpent, serviceType, dateTime, duration, status, address } = req.body || {};
    let appt = await prisma.appointment.update({
      where: { id },
      data: {
        notes: typeof notes === "string" ? notes : undefined,
        paymentStatus: paymentStatus || undefined,
        timeSpent: typeof timeSpent === "number" ? timeSpent : undefined,
        serviceType: serviceType || undefined,
        dateTime: dateTime ? new Date(dateTime) : undefined,
        duration: duration ? parseInt(duration, 10) : undefined,
        status: status || undefined,
        location: address || undefined,
      },
      include: { customer: true },
    });

    try {
      if (appt.caldavHref && appt.caldavUid) {
        const startISO = new Date(appt.dateTime).toISOString();
        const endISO = new Date(new Date(appt.dateTime).getTime() + (appt.duration || 60) * 60000).toISOString();
        const summary = `${appt.serviceType} — ${appt.customer?.name || "Customer"}`;
        const description = `Virgil's Plumbing appointment for ${appt.customer?.name || ""} (${appt.customer?.phone || ""})`;
        const resp = await updateEvent({
          href: appt.caldavHref,
          etag: appt.caldavEtag || undefined,
          uid: appt.caldavUid,
          summary,
          description,
          startISO,
          endISO,
          location: appt.location || "",
        });
        if (resp?.etag) {
          appt = await prisma.appointment.update({ where: { id: appt.id }, data: { caldavEtag: resp.etag }, include: { customer: true } });
        }
      }
    } catch {}

    res.json({ appointment: appt });
  } catch (e) {
    res.status(500).json({ error: "Failed to update" });
  }
});

router.post("/:id/start", async (req, res) => {
  try {
    const id = Number(req.params.id);
    await prisma.appointment.update({ where: { id }, data: { status: "in_progress" } });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: "Failed to start" });
  }
});

router.post("/:id/stop", async (req, res) => {
  try {
    const id = Number(req.params.id);
    await prisma.appointment.update({ where: { id }, data: { status: "completed" } });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: "Failed to stop" });
  }
});

router.post("/:id/payment-link", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { method } = req.body || {};
    let url = "";
    if (method === "square") url = `https://squareup.com/pay/${id}`;
    if (method === "venmo") url = `https://venmo.com/code?txn=pay&note=Virgils%20Appt%20${id}`;
    await prisma.appointment.update({ where: { id }, data: { paymentLink: url } });
    res.json({ url });
  } catch (e) {
    res.status(500).json({ error: "Failed to create payment link" });
  }
});

router.post("/:id/ics", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const appt = await prisma.appointment.findUnique({ where: { id }, include: { customer: true } });
    if (!appt) return res.status(404).json({ error: "Not found" });

    const start = new Date(appt.dateTime);
    const end = new Date(start.getTime() + (appt.duration || 60) * 60000);
    const title = `${appt.serviceType || "Service"} — ${appt.customer?.name || "Customer"}`;
    const description = `Virgil's Plumbing appointment for ${appt.customer?.name || ""} (${appt.customer?.phone || ""})`;
    const uid = `virgils-${id}@appointments`;
    const ics = makeIcs({ uid, title, description, startISO: start.toISOString(), endISO: end.toISOString(), location: appt.location || "" });

    const dir = path.join(os.tmpdir(), "virgils-ics");
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const filename = `appointment-${id}.ics`;
    const filePath = path.join(dir, filename);
    fs.writeFileSync(filePath, ics, "utf8");

    const publicUrl = `/api/appointments/${id}/ics/download`;
    if (!appt.icsUrl) await prisma.appointment.update({ where: { id }, data: { icsUrl: publicUrl } });

    res.json({ url: publicUrl });
  } catch (e) {
    res.status(500).json({ error: "Failed to generate .ics" });
  }
});

router.get("/:id/ics/download", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const dir = path.join(os.tmpdir(), "virgils-ics");
    const filePath = path.join(dir, `appointment-${id}.ics`);
    if (!fs.existsSync(filePath)) return res.status(404).send("Not found");

    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="appointment-${id}.ics"`);
    fs.createReadStream(filePath, { encoding: "utf8" }).pipe(res);
  } catch (e) {
    res.status(500).send("Download failed");
  }
});

export default router;