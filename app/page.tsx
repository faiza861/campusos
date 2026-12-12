import type { Metadata } from "next";

export const metadata: Metadata = { title: { absolute: "Sign In | CAMPUSOS" } };

import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import LoginForm from "./LoginForm";
import { Roundel } from "./ui";
import ThemeToggle from "./components/ThemeToggle";

export default async function Home() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");
  return (
    <div className="grid min-h-screen overflow-x-clip lg:grid-cols-[55%_45%]">
      {/* Campus photo panel — Sahiwal Campus building with a dark indigo
          overlay, logo top-left, campus name bottom-left (SIS style).
          On mobile it becomes a compact photo header above the form. */}
      <section className="relative overflow-hidden bg-navy-900 text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/sahiwal-campus.png"
          alt="COMSATS University Islamabad, Sahiwal Campus building"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-br from-navy-950/85 via-[#1b2260]/70 to-maroon-dark/60" />
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-navy-950/90 to-transparent" />
        <div className="relative flex min-h-[240px] flex-col px-5 py-6 sm:min-h-[300px] sm:px-10 sm:py-8 lg:min-h-screen lg:py-10">
          <div className="flex items-center gap-3">
            <Roundel size={56} />
            <p className="text-lg font-bold leading-tight drop-shadow sm:text-xl">
              COMSATS University Islamabad (CUI)
            </p>
          </div>
          <div className="mt-auto pt-10">
            <h2 className="text-[42px] font-extrabold sm:text-5xl leading-none tracking-tight drop-shadow-lg sm:text-6xl lg:text-7xl">
              Sahiwal
            </h2>
            <p className="mt-1 text-2xl font-semibold text-indigo-100 drop-shadow sm:text-3xl">Campus</p>
            <div aria-hidden="true" className="mt-4 h-1 w-24 rounded bg-gradient-to-r from-maroon via-peri-300 to-transparent" />
            <p className="mt-4 max-w-md text-[15px] font-medium leading-relaxed text-indigo-50/95 drop-shadow">
              CAMPUSOS — Smart Campus Portal
            </p>
            <p className="mt-1 hidden max-w-md text-sm leading-relaxed text-indigo-100/85 sm:block">
              Paperless requests and approvals, notices and timetables, room booking, and a campus
              assistant that answers from sample policies (English, Roman Urdu and Urdu).
            </p>
            <ul className="mt-4 hidden list-none space-y-1.5 text-sm text-indigo-100/85 lg:block [&>li]:border-l-2 [&>li]:border-peri-300/60 [&>li]:pl-3">
              <li>Students submit and track requests online — no office queues</li>
              <li>Batch Advisor / Department Faculty review, Department Admin gives final approval</li>
              <li>Verifiable digital documents generated automatically — anyone can verify with a code</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Sign-in panel follows the chosen theme: elegant light panel in
          light theme, deep navy panel in dark theme. The campus photo
          panel stays photographic in both. */}
      <section data-login-panel="light-dark" className="relative flex flex-col bg-[#f7f8fd] px-5 py-6 text-slate-900 transition-colors dark:bg-[#070b2e] dark:text-white sm:px-10 sm:py-8 lg:min-h-screen lg:py-10">
        {/* Theme pill gets its own row above the sign-in tabs, so it can
            never overlap the Admin tab at any width. */}
        <div className="flex w-full justify-end">
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8 lg:py-0">
          <LoginForm />
          <footer className="mt-10 text-center text-xs text-slate-500 dark:text-indigo-200/60">
            Student prototype for demonstration. Not an official COMSATS system.
          </footer>
        </div>
      </section>
    </div>
  );
}
