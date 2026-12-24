import React, { useEffect, useRef } from "react";
import {
  Compass,
  ShieldCheck,
  Target,
  GraduationCap,
  Building2,
  Phone,
  Mail,
  Quote,
} from "lucide-react";
import { revealOnScroll } from "../lib/motion";

const PILLARS = [
  {
    id: "mission",
    title: "Our Mission",
    text: "Help every person record and share their life story in their own words, easily and safely.",
    Icon: Target,
  },
  {
    id: "vision",
    title: "Our Vision",
    text: "A world where no family loses the stories, voices and wisdom of the people they love.",
    Icon: Compass,
  },
  {
    id: "promise",
    title: "Our Promise",
    text: "Your memories belong to you. You control who sees them, and you can export or delete them at any time.",
    Icon: ShieldCheck,
  },
];

export default function AboutFounder() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => revealOnScroll(sectionRef.current), []);

  return (
    <section
      id="about"
      ref={sectionRef}
      aria-labelledby="about-heading"
      className="scroll-mt-20 bg-[#F7F4ED] px-6 py-20 md:px-10 lg:px-16 lg:py-28"
    >
      <div className="mx-auto max-w-6xl">
        {/* 1. About LifeBook */}
        <div className="mx-auto max-w-3xl text-center" data-reveal>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[#C9A66B]">
            About Us
          </p>
          <h2
            id="about-heading"
            className="mt-3 font-serif text-3xl font-medium leading-tight tracking-tight text-[#1E2521] md:text-4xl lg:text-[2.75rem]"
          >
            Because every life has a story
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-[#454A46] md:text-base">
            LifeBook is an AI-powered digital legacy platform that helps you preserve your memories,
            voice, photographs, experiences and wisdom for the generations that follow.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {PILLARS.map(({ id, title, text, Icon }) => (
            <article
              key={id}
              data-reveal
              className="rounded-[24px] border border-[#E5E5E1] bg-[#FCFBF7] p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-[16px] border border-[#B8C9BD] bg-[#E2EBE4] text-[#315C4A]">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-serif text-xl font-medium text-[#1E2521]">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#454A46]">{text}</p>
            </article>
          ))}
        </div>

        {/* 2. Meet the Founder */}
        <div className="mt-24 grid items-center gap-12 lg:mt-28 lg:grid-cols-[45fr_55fr] lg:gap-16">
          {/* Founder photo: arched frame, thin gold border, soft green gradient + tree motif */}
          <figure className="mx-auto w-full max-w-[360px] lg:max-w-none" data-reveal>
            <div className="mx-auto w-full max-w-[380px] rounded-t-full rounded-b-[32px] border-2 border-[#C9A66B] p-1.5 shadow-[0_8px_32px_rgba(30,37,33,0.08)]">
              <div className="relative aspect-[4/5] overflow-hidden rounded-t-full rounded-b-[28px] bg-gradient-to-b from-[#E6EFE8] via-[#C9DCCF] to-[#9CBBAA]">
                {/* Decorative tree motif */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 200 260"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[70%] w-full text-[#315C4A] opacity-[0.14]"
                  fill="currentColor"
                >
                  <path d="M96 260v-92c-12-8-24-12-40-14 14-4 28-3 40 4v-24c-14-10-30-18-48-20 18-6 34-4 48 4v-22c-10-8-16-18-18-30 16 10 24 20 30 34 6-14 14-24 30-34-2 12-8 22-18 30v22c14-8 30-10 48-4-18 2-34 10-48 20v24c12-7 26-8 40-4-16 2-28 6-40 14v92h-24z" />
                  <circle cx="62" cy="112" r="20" />
                  <circle cx="138" cy="112" r="20" />
                  <circle cx="100" cy="84" r="24" />
                </svg>

                <img
                  src="/founder-original.jpg.png"
                  alt="Portrait of Kotta Sai Rohit, Founder and Developer of LifeBook"
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-x-0 bottom-0 z-10 mx-auto h-full w-full object-contain object-bottom"
                />
              </div>
            </div>
            <figcaption className="sr-only">
              Kotta Sai Rohit, Founder and Developer of LifeBook.
            </figcaption>
          </figure>

          {/* Glass-effect profile card */}
          <div
            data-reveal
            className="rounded-[24px] border border-[#E5E5E1] bg-[#FCFBF7]/70 p-7 shadow-[0_8px_32px_rgba(30,37,33,0.06)] backdrop-blur-md md:p-9"
          >
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[#315C4A]">
              Meet the Founder
            </p>
            <h3 className="mt-2 font-serif text-3xl font-medium leading-tight tracking-tight text-[#1E2521] md:text-4xl">
              Kotta Sai Rohit
            </h3>
            <p className="mt-1.5 text-sm font-medium uppercase tracking-[0.14em] text-[#C9A66B]">
              Founder &amp; Developer
            </p>

            <dl className="mt-6 space-y-3 border-t border-[#E5E5E1] pt-6 text-sm">
              <div className="flex items-start gap-3">
                <GraduationCap className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#315C4A]" aria-hidden="true" />
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8A8F8B]">
                    Education
                  </dt>
                  <dd className="mt-0.5 text-[#1E2521]">Final Year B.Tech, Computer Science</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Building2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#315C4A]" aria-hidden="true" />
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8A8F8B]">
                    Institution
                  </dt>
                  <dd className="mt-0.5 text-[#1E2521]">
                    Annamacharya Institute of Technology and Sciences (AITS), Tirupati
                  </dd>
                </div>
              </div>
            </dl>

            {/* FOUNDER'S NOTE PLACEHOLDER — replace the text below with your own words.
                Do not invent a personal story or quote for the founder. */}
            <blockquote className="mt-6 rounded-[16px] border border-dashed border-[#C9A66B]/60 bg-[#EFE9DD]/60 p-5">
              <Quote className="h-4 w-4 text-[#C9A66B]" aria-hidden="true" />
              <p className="mt-2 font-serif text-base italic leading-relaxed text-[#454A46]">
                [Founder&rsquo;s Note placeholder — add your personal note here.]
              </p>
            </blockquote>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <a
                href="tel:+918712367466"
                className="flex flex-1 items-center justify-center gap-2 rounded-[10px] bg-[#315C4A] px-4 py-2.5 text-sm font-medium text-[#FCFBF7] transition-colors duration-200 hover:bg-[#27493A] motion-reduce:transition-none"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                <span>Call 8712367466</span>
              </a>
              <a
                href="mailto:lifebooklegacy@gmail.com"
                className="flex flex-1 items-center justify-center gap-2 rounded-[10px] border border-[#B8C9BD] bg-[#FCFBF7] px-4 py-2.5 text-sm font-medium text-[#1E2521] transition-colors duration-200 hover:bg-[#E2EBE4] motion-reduce:transition-none"
              >
                <Mail className="h-4 w-4 text-[#315C4A]" aria-hidden="true" />
                <span>Email</span>
              </a>
            </div>
            <p className="mt-2 text-center text-xs text-[#8A8F8B] sm:text-left">
              lifebooklegacy@gmail.com
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
