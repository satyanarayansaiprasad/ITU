import React, { useState, useEffect } from 'react';
import {
  Trophy,
  ShieldCheck,
  Sparkles,
  Calendar,
  MapPin,
  UserCheck
} from 'lucide-react';
import { motion } from 'framer-motion';
import { API_ENDPOINTS } from '../config/api';

const ASSOCIATION_ID = '7a1b9cf1-c3a6-4526-9778-027cfbb15ce2';
const DEFAULT_EVENT = {
  id: '205d1422-d05b-4952-b077-b08435d913dc',
  name: '9th Open National Taekwondo Championship 2026',
  slug: '9th-open-national-taekwondo-championship-2026-qptj',
  location: 'Sai Valley World School, Kuarmunda, Raurkela, Odisha',
  start_date: '2026-12-28',
};

const formatEventDate = (dateString) => {
  if (!dateString) return '';
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return dateString;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const NationalChampionshipRegistration = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [portalData, setPortalData] = useState(null);
  const [selectedEventSlug, setSelectedEventSlug] = useState(DEFAULT_EVENT.slug);

  // Pull public association & event data as JSON via same-origin API (with backend fallback)
  useEffect(() => {
    let isMounted = true;

    const fetchWebsiteData = async () => {
      const endpoints = [
        `/api/public/associations/${ASSOCIATION_ID}/website`,
        `${API_ENDPOINTS.DOSPORTS_WEBSITE}?associationId=${ASSOCIATION_ID}`,
      ];

      for (const endpoint of endpoints) {
        try {
          const response = await fetch(endpoint, {
            headers: { Accept: 'application/json' },
          });
          if (!response.ok) continue;

          const contentType = response.headers.get('content-type') || '';
          if (!contentType.includes('application/json')) continue;

          const json = await response.json();
          if (isMounted && json && json.association) {
            setPortalData(json);
            if (Array.isArray(json.upcoming_events) && json.upcoming_events.length > 0) {
              setSelectedEventSlug(json.upcoming_events[0].slug || DEFAULT_EVENT.slug);
            }
            return;
          }
        } catch {
          // Try next fallback endpoint
        }
      }
    };

    fetchWebsiteData();
    return () => {
      isMounted = false;
    };
  }, []);

  // Safety timer to guarantee loading screen dismisses even if onLoad is delayed
  useEffect(() => {
    setIsLoading(true);
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 2500);

    return () => clearTimeout(timer);
  }, [selectedEventSlug]);

  const upcomingEvents =
    Array.isArray(portalData?.upcoming_events) && portalData.upcoming_events.length > 0
      ? portalData.upcoming_events
      : [DEFAULT_EVENT];

  const activeEvent =
    upcomingEvents.find((ev) => ev.slug === selectedEventSlug) || upcomingEvents[0];

  const primaryContact =
    Array.isArray(portalData?.contacts) && portalData.contacts.length > 0
      ? portalData.contacts[0]
      : null;

  // Same-origin proxied URL keeps auth cookies first-party across login and registration redirects
  const registrationIframePath = `/event/${activeEvent.slug}`;

  return (
    <div className="min-h-screen bg-slate-50 py-6 sm:py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Centered Header Banner populated from DO Sports Public JSON API */}
        <motion.div
          initial={{ opacity: 0, y: -15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="bg-[#0B2545] rounded-2xl p-6 sm:p-8 text-white shadow-xl mb-6 relative overflow-hidden text-center"
        >
          {/* Subtle glowing accents */}
          <div className="absolute top-0 right-1/4 w-64 h-64 bg-blue-400/10 rounded-full blur-3xl pointer-events-none"></div>
          <div className="absolute bottom-0 left-1/4 w-64 h-64 bg-orange-500/10 rounded-full blur-3xl pointer-events-none"></div>

          <div className="relative z-10 flex flex-col items-center justify-center space-y-3.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 bg-white/10 border border-orange-400/40 rounded-full text-orange-300 text-xs sm:text-sm font-semibold tracking-wide uppercase">
              <Sparkles size={14} className="text-orange-400" />
              {portalData?.association?.name
                ? `${portalData.association.name} • OFFICIAL REGISTRATION PORTAL`
                : 'OFFICIAL REGISTRATION PORTAL'}
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white">
              Register for National Championship
            </h1>

            <p className="text-gray-300 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
              {activeEvent.name}. Complete your registration and submission directly below without leaving our website.
            </p>

            {/* Event selector if multiple upcoming events are returned by JSON API */}
            {upcomingEvents.length > 1 && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {upcomingEvents.map((ev) => (
                  <button
                    key={ev.id || ev.slug}
                    type="button"
                    onClick={() => setSelectedEventSlug(ev.slug)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      ev.slug === activeEvent.slug
                        ? 'bg-orange-500 text-white shadow-md'
                        : 'bg-white/10 text-gray-200 hover:bg-white/20'
                    }`}
                  >
                    {ev.name}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-1 text-xs sm:text-sm text-gray-300">
              <span className="flex items-center gap-1.5 font-medium">
                <ShieldCheck size={16} className="text-emerald-400" /> Secure Portal
              </span>
              <span className="flex items-center gap-1.5 font-medium">
                <Trophy size={16} className="text-yellow-400" /> National Level Championship
              </span>
              {activeEvent.start_date && (
                <span className="flex items-center gap-1.5 font-medium">
                  <Calendar size={16} className="text-orange-300" /> {formatEventDate(activeEvent.start_date)}
                </span>
              )}
              {activeEvent.location && (
                <span className="flex items-center gap-1.5 font-medium">
                  <MapPin size={16} className="text-sky-300" /> {activeEvent.location}
                </span>
              )}
              {primaryContact?.full_name && (
                <span className="flex items-center gap-1.5 font-medium">
                  <UserCheck size={16} className="text-teal-300" />
                  {primaryContact.full_name}
                  {primaryContact.role_name ? ` (${primaryContact.role_name})` : ''}
                </span>
              )}
            </div>
          </div>
        </motion.div>

        {/* Same-origin Embedded Registration Portal */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="relative bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden"
        >
          {/* Loading Indicator with pointer-events-none so it never blocks interactions */}
          {isLoading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/95 z-20 pointer-events-none transition-opacity duration-300">
              <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="mt-4 text-sm font-semibold text-gray-700">Loading Registration Portal...</p>
              <p className="text-xs text-gray-400 mt-1">Please wait a moment while the portal connects.</p>
            </div>
          )}

          <div className="w-full relative" style={{ height: '90vh', minHeight: '750px' }}>
            <iframe
              key={registrationIframePath}
              id="championship-iframe"
              src={registrationIframePath}
              title="Register for National Championship"
              className="w-full h-full border-0 block"
              onLoad={() => setIsLoading(false)}
              allow="payment; camera; microphone; geolocation; fullscreen"
            />
          </div>
        </motion.div>

      </div>
    </div>
  );
};

export default NationalChampionshipRegistration;
