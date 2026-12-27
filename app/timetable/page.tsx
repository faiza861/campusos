import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const user = await getSessionUser();
  return { title: user?.role === "ADMIN" ? "Bookings" : "Room Booking" };
}

import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { bookingUtilisation } from "@/lib/analytics";
import BookingForm from "./BookingForm";
import { PageHeader, EmptyState, Tabs } from "../ui";

export default async function Timetable({ searchParams: searchParamsPromise }: { searchParams?: Promise<{ tab?: string }> }) {
  const searchParams = await searchParamsPromise;
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.role === "STUDENT") redirect("/notices?tab=timetable");
  if (!["FACULTY", "ADMIN"].includes(user.role)) redirect("/assistant");
  const tab = ["timetable", "booking", "usage"].includes(searchParams?.tab || "") ? searchParams!.tab! : "booking";
  const entries = await prisma.timetableEntry.findMany({ orderBy: [{ day: "asc" }, { startTime: "asc" }] });
  const canBook = user.role === "FACULTY" || user.role === "ADMIN";
  const bookings = await prisma.booking.findMany({
    where: user.role === "FACULTY" ? { status: "CONFIRMED", userId: user.id } : { status: "CONFIRMED" },
    include: { user: true },
    orderBy: { date: "asc" },
    take: 20,
  });
  // Utilisation aggregates (no booker details) for faculty/admin planning.
  const utilisation = canBook
    ? bookingUtilisation(await prisma.booking.findMany({ where: { status: "CONFIRMED" }, orderBy: { date: "asc" } }))
    : null;
  const dayOrder = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  const sorted = [...entries].sort((a, b) => dayOrder.indexOf(a.day) - dayOrder.indexOf(b.day) || a.startTime.localeCompare(b.startTime));

  return (
    <div className="space-y-5">
      <PageHeader
        title={user.role === "ADMIN" ? "Bookings" : "Room Booking"}
        intro="Book a room, lab or equipment between 08:00 and 16:00 Pakistan time; clashes are checked for you."
      />
      <Tabs
        active={`/timetable?tab=${tab}`}
        tabs={[["/timetable?tab=timetable", "Timetable"], ["/timetable?tab=booking", "Booking"], ["/timetable?tab=usage", "Usage"]]}
      />

      {tab === "timetable" && (
      <div className="card">
        <h2 dir="auto" className="mb-3 h-card">Weekly timetable — Spring 2027</h2>
        <div className="table-scroll overflow-x-auto" tabIndex={0}>
          <table className="tbl min-w-[560px]">
            <thead><tr><th>Day</th><th>Time</th><th>Course</th><th>Room</th><th>Teacher</th></tr></thead>
            <tbody>
              {sorted.map((e) => (
                <tr key={e.id}>
                  <td dir="auto" className="whitespace-nowrap font-medium">{e.day}</td><td dir="auto" className="whitespace-nowrap">{e.startTime}–{e.endTime}</td>
                  <td dir="auto">{e.course}</td><td dir="auto" className="whitespace-nowrap">{e.room}</td><td dir="auto">{e.teacher}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      )}
      {tab === "booking" && (
      <div className={`grid gap-5 ${canBook ? "md:grid-cols-2" : ""}`}>
        {canBook && (
          <div className="card">
            <h2 dir="auto" className="mb-3 h-card">Book a room / lab / equipment</h2>
            <BookingForm />
          </div>
        )}
        <div className="card">
          <h2 dir="auto" className="mb-3 h-card">
            {user.role === "FACULTY" ? "My bookings" : user.role === "ADMIN" ? "All upcoming bookings" : "Upcoming room, lab & equipment bookings"}
          </h2>
          {bookings.length === 0 ? (
            <EmptyState title="No upcoming bookings">{user.role === "FACULTY" ? "Use the booking form on this page to reserve a room, lab or equipment — conflicts are checked automatically." : "Approved room, lab and equipment bookings will appear here."}</EmptyState>
          ) : (
            <ul dir="auto" className="space-y-2 text-sm">
              {bookings.map((b) => (
                <li key={b.id} className="rowline pb-2 last:border-0">
                  <b>{b.resource}</b>{" "}
                  <span className="badge bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200">{b.resourceType}</span>{" "}
                  · {b.date} {b.startTime}–{b.endTime}
                  {b.purpose ? ` · ${b.purpose}` : ""}
                  {user.role === "ADMIN" ? <span className="block text-xs faint">Booked by {b.user.name}</span> : null}
                </li>
              ))}
            </ul>
          )}
          {user.role === "STUDENT" && (
            <p dir="auto" className="mt-3 text-xs faint">Need a lab or equipment booked for a class activity? Ask your teacher — students cannot book rooms, labs or equipment directly.</p>
          )}
        </div>
      </div>

      )}
      {tab === "usage" && utilisation && (
        <section className="card" aria-label="Booking utilisation">
          <h2 dir="auto" className="h-card mb-2">Utilisation summary</h2>
          <p dir="auto" className="muted text-sm">
            {utilisation.totalBookings} confirmed bookings totalling {utilisation.totalBookedHours} booked hours
            {utilisation.windowStart
              ? ` between ${utilisation.windowStart} and ${utilisation.windowEnd} (${utilisation.windowWeekdays} weekdays × ${utilisation.bookableHoursPerDay} bookable hours = ${utilisation.capacityHoursPerResource} capacity hours per resource)`
              : ""}
            .
          </p>
          <div className="table-scroll mt-3 overflow-x-auto" tabIndex={0}>
            <table className="tbl min-w-[520px]">
              <thead>
                <tr><th>Resource</th><th>Type</th><th>Bookings</th><th>Booked hours</th><th>Utilisation</th><th aria-label="Utilisation bar" /></tr>
              </thead>
              <tbody>
                {utilisation.resources.map((r) => (
                  <tr key={r.resource}>
                    <td dir="auto" className="font-medium">{r.resource}</td>
                    <td dir="auto">{r.resourceType}</td>
                    <td dir="auto">{r.bookingCount}</td>
                    <td dir="auto">{r.bookedHours}</td>
                    <td dir="auto"><b>{r.utilisationPct}%</b></td>
                    <td dir="auto" className="min-w-[110px]">
                      <span className="block h-2 rounded-full bg-slate-200 dark:bg-slate-700" aria-hidden="true">
                        <span
                          className="block h-2 rounded-full bg-violet-600 dark:bg-violet-400"
                          style={{ width: `${Math.min(100, r.utilisationPct)}%` }}
                        />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul dir="auto" className="mt-3 space-y-1 text-sm">
            {utilisation.byType.map((t) => (
              <li key={t.resourceType} className="rowline flex flex-wrap justify-between gap-2 py-1">
                <span>{t.resourceType} ({t.resourceCount} resources)</span>
                <span>{t.bookingCount} bookings · {t.bookedHours} booked hours · <b>{t.utilisationPct}%</b> utilised</span>
              </li>
            ))}
            <li className="rowline flex flex-wrap justify-between gap-2 py-1">
              <span>Quietest start slot</span>
              <span>{utilisation.leastUsedSlot.slot} ({utilisation.leastUsedSlot.bookedHours} booked hours starting then)</span>
            </li>
            <li className="rowline flex flex-wrap justify-between gap-2 py-1">
              <span>Busiest start slot</span>
              <span>{utilisation.busiestSlot.slot} ({utilisation.busiestSlot.bookedHours} booked hours starting then)</span>
            </li>
          </ul>
          {utilisation.suggestions.length > 0 && (
            <>
              <h3 dir="auto" className="mt-3 text-sm font-semibold">Optimisation suggestion</h3>
              <ul dir="auto" className="mt-1 list-disc space-y-1 px-5 text-sm">
                {utilisation.suggestions.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  );
}
