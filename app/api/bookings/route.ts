import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { auditTx, withTransaction } from "@/lib/concurrency";
import {
  bookingUtilisation,
  inferResourceType,
  leastUsedFreeAlternative,
  RESOURCE_CATALOGUE,
} from "@/lib/analytics";

const RESOURCE_TYPES = ["ROOM", "LAB", "EQUIPMENT"];

function toMin(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
}
function toTime(min: number) {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}
const isTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(new Date(`${d}T00:00:00Z`).getTime());
// Bookings are Pakistan time (Asia/Karachi, UTC+5, no DST). The booking
// start instant is computed explicitly in PKT so validation is identical
// whatever timezone the server runs in.
const BOOKING_OPEN_MIN = 8 * 60; // 08:00 PKT
const BOOKING_CLOSE_MIN = 16 * 60; // 16:00 PKT
function bookingStartUtcMs(date: string, startTime: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = startTime.split(":").map(Number);
  return Date.UTC(y, m - 1, d, h - 5, min); // PKT = UTC+5
}

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["STUDENT", "FACULTY", "ADMIN"].includes(user.role))
    return NextResponse.json({ error: "Bookings are not part of your role." }, { status: 403 });
  const wantUtilisation = new URL(req.url).searchParams.get("utilisation") === "1";

  // Utilisation summary + optimisation suggestion: faculty/admin planning
  // tool. Students get the view-only booking list below, without aggregates.
  if (wantUtilisation) {
    if (user.role !== "FACULTY" && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Booking utilisation is available to faculty and admin staff. Students can view upcoming bookings." },
        { status: 403 },
      );
    }
    const all = await prisma.booking.findMany({ where: { status: "CONFIRMED" }, orderBy: { date: "asc" } });
    const utilisation = bookingUtilisation(all);
    return NextResponse.json({
      dataAsOf: new Date().toISOString(),
      utilisation,
      optimisationSuggestion: utilisation.suggestions[0] ?? null,
      suggestions: utilisation.suggestions,
      catalogue: RESOURCE_CATALOGUE,
    });
  }

  // Admin sees every booking, faculty see their own, students only see which
  // resources are taken (no booker details) so they can plan around classes.
  if (user.role === "STUDENT") {
    const rows = await prisma.booking.findMany({
      where: { status: "CONFIRMED" },
      orderBy: { date: "asc" },
      take: 50,
      select: { id: true, resource: true, resourceType: true, date: true, startTime: true, endTime: true, status: true },
    });
    return NextResponse.json(rows);
  }
  const where = user.role === "ADMIN" ? { status: "CONFIRMED" } : { status: "CONFIRMED", userId: user.id };
  return NextResponse.json(await prisma.booking.findMany({ where, orderBy: { date: "asc" }, take: 50 }));
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "FACULTY" && user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Booking rooms, labs or equipment is for faculty and admin staff only." },
      { status: 403 },
    );
  }
  const b = await req.json().catch(() => ({}));
  const resource = String(b.resource || "").trim().slice(0, 80);
  const date = String(b.date || "").trim();
  const startTime = String(b.startTime || "").trim();
  const endTime = String(b.endTime || "").trim();
  const purpose = String(b.purpose || "").trim().slice(0, 160);
  if (!resource || !date || !startTime || !endTime) {
    return NextResponse.json({ error: "Resource, date, start and end times required" }, { status: 400 });
  }
  if (!isDate(date)) return NextResponse.json({ error: "Date must be a valid YYYY-MM-DD date." }, { status: 400 });
  if (!isTime(startTime) || !isTime(endTime)) {
    return NextResponse.json({ error: "Start and end times must be HH:MM (24-hour)." }, { status: 400 });
  }
  if (toMin(endTime) <= toMin(startTime)) {
    return NextResponse.json({ error: "End time must be after start time" }, { status: 400 });
  }
  // Campus hours, Pakistan time (Asia/Karachi): start at/after 08:00 and
  // end at/before 16:00, and the booking must start in the future.
  if (toMin(startTime) < BOOKING_OPEN_MIN) {
    return NextResponse.json(
      { error: `Bookings cannot start before 08:00 Pakistan time (Asia/Karachi). You asked for ${startTime}.` },
      { status: 400 },
    );
  }
  if (toMin(endTime) > BOOKING_CLOSE_MIN) {
    return NextResponse.json(
      { error: `Bookings must end by 16:00 Pakistan time (Asia/Karachi). You asked to end at ${endTime}.` },
      { status: 400 },
    );
  }
  if (bookingStartUtcMs(date, startTime) <= Date.now()) {
    return NextResponse.json(
      { error: `That booking is in the past: ${date} ${startTime} Pakistan time (Asia/Karachi) has already passed. Please choose a future date and time.` },
      { status: 400 },
    );
  }
  // Equipment is a first-class resource type. A catalogue resource always
  // carries its catalogue type; otherwise honour a valid explicit type.
  const requestedType = String(b.resourceType || "").trim().toUpperCase();
  if (requestedType && !RESOURCE_TYPES.includes(requestedType)) {
    return NextResponse.json({ error: "Resource type must be ROOM, LAB or EQUIPMENT." }, { status: 400 });
  }
  const catalogueType = RESOURCE_CATALOGUE.find((r) => r.resource === resource)?.resourceType;
  const resourceType = catalogueType || requestedType || inferResourceType(resource);

  // Conflict check + create are one transaction (serializable + advisory
  // lock on resource+date on Postgres; see lib/concurrency.ts), so two
  // simultaneous requests for the same slot cannot both succeed: the loser
  // re-checks after the winner commits and gets the 409 below.
  type BookingOutcome =
    | { kind: "created"; created: Awaited<ReturnType<typeof prisma.booking.create>> }
    | {
        kind: "conflict";
        clash: { startTime: string; endTime: string; purpose: string };
        existing: { startTime: string; endTime: string }[];
      };
  const outcome: BookingOutcome = await withTransaction(
    async (tx) => {
      const existing = await tx.booking.findMany({
        where: { resource, date, status: "CONFIRMED" },
      });
      const clash = existing.find((e) => toMin(startTime) < toMin(e.endTime) && toMin(endTime) > toMin(e.startTime));
      if (clash) return { kind: "conflict" as const, clash, existing };
      const created = await tx.booking.create({
        data: { userId: user.id, resource, resourceType, date, startTime, endTime, purpose },
      });
      await auditTx(tx, user.id, user.name, "BOOK", "Booking", created.id, `${resource} (${resourceType}) ${date} ${startTime}-${endTime} PKT`);
      return { kind: "created" as const, created };
    },
    { lockKey: `booking:${resource}:${date}` },
  );
  if (outcome.kind === "conflict") {
    const { clash, existing } = outcome;
    const dayEnd = BOOKING_CLOSE_MIN;
    const dur = toMin(endTime) - toMin(startTime);
    let cursor = toMin(clash.endTime);
    let suggested: { suggestedStart: string; suggestedEnd: string } | null = null;
    while (cursor + dur <= dayEnd) {
      const s = toTime(cursor);
      const e2 = toTime(cursor + dur);
      if (!existing.some((x) => toMin(s) < toMin(x.endTime) && toMin(e2) > toMin(x.startTime))) {
        suggested = { suggestedStart: s, suggestedEnd: e2 };
        break;
      }
      cursor += 30;
    }
    // Optimisation: the least-used resource of the same type that is free
    // for the requested slot, so load spreads instead of piling onto one room.
    const all = await prisma.booking.findMany({ where: { status: "CONFIRMED" } });
    const alternative = leastUsedFreeAlternative(all, resourceType, date, startTime, endTime, resource);
    return NextResponse.json(
      {
        error: `Conflict: ${resource} is already booked ${clash.startTime}–${clash.endTime} on ${date} (${clash.purpose || "booked"}).`,
        conflictWith: clash,
        ...(suggested || {}),
        ...(alternative
          ? {
              suggestedResource: alternative.resource,
              suggestedResourceType: alternative.resourceType,
              suggestedResourceBookedHours: alternative.bookedHours,
              optimisationSuggestion: `${alternative.resource} is the least-used ${resourceType.toLowerCase()} (${alternative.bookedHours} booked hours in the current window) and is free ${startTime}–${endTime} on ${date}.`,
            }
          : {}),
      },
      { status: 409 },
    );
  }
  const created = outcome.created;
  return NextResponse.json(
    {
      ok: true,
      id: created.id,
      resource: created.resource,
      resourceType: created.resourceType,
      date: created.date,
      startTime: created.startTime,
      endTime: created.endTime,
      purpose: created.purpose,
      status: created.status,
    },
    { status: 201 },
  );
}
