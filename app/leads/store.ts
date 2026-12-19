"use client";

import { useSyncExternalStore } from "react";
import { dateKey, makeSeed, type Lead } from "./data";

const key = "unified-co.leads.v1";
const changeEvent = "unified-leads-change";
const serverSeed = makeSeed("2026-12-19");
let cachedRaw: string | null | undefined;
let cachedLeads: Lead[];
let browserSeed: Lead[] | undefined;
let memoryOnly = false;

function snapshot() {
  if (memoryOnly) return cachedLeads;
  try {
    const raw = localStorage.getItem(key);
    if (cachedLeads && cachedRaw === raw) return cachedLeads;
    const parsed: unknown = raw === null ? null : JSON.parse(raw);
    cachedRaw = raw;
    cachedLeads = Array.isArray(parsed) ? parsed : (browserSeed ??= makeSeed(dateKey()));
  } catch {
    cachedLeads ??= browserSeed ??= makeSeed(dateKey());
  }
  return cachedLeads;
}

function subscribe(callback: () => void) {
  function handleStorage(event: StorageEvent) {
    if (event.key === key || event.key === null) callback();
  }
  window.addEventListener(changeEvent, callback);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(changeEvent, callback);
    window.removeEventListener("storage", handleStorage);
  };
}

export function useLeads() {
  return useSyncExternalStore(subscribe, snapshot, () => serverSeed);
}

export function initializeLeads() {
  try {
    if (localStorage.getItem(key) === null) saveLeads((leads) => leads);
  } catch {
    // Storage is optional until the first edit, when the workspace can report a failed save.
  }
}

export function saveLeads(update: (leads: Lead[]) => Lead[]) {
  const leads = update(snapshot());
  const raw = JSON.stringify(leads);
  let saved = true;
  try {
    localStorage.setItem(key, raw);
    memoryOnly = false;
  } catch {
    saved = false;
    memoryOnly = true;
  }
  cachedLeads = leads;
  cachedRaw = raw;
  window.dispatchEvent(new Event(changeEvent));
  return saved;
}
