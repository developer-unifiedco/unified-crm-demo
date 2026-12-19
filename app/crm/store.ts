"use client";

import { useEffect, useSyncExternalStore } from "react";
import { dateKey } from "../leads/data";
import { seedCRM, type CRMData } from "./model";
import { seedUsers } from "./users-model";

const key = "neoo-search.crm.modules.v1";
const event = "neoo-crm-modules";
const server = seedCRM("2026-12-19");
let cache: CRMData | undefined;
let lastRaw: string | null | undefined;
let volatile = false;

function snapshot() {
  if (volatile && cache) return cache;
  try {
    const raw = localStorage.getItem(key);
    if (cache && raw === lastRaw) return cache;
    const parsed = raw ? JSON.parse(raw) as CRMData : null;
    cache = parsed && Array.isArray(parsed.records)
      ? { ...parsed, users: Array.isArray(parsed.users) ? parsed.users : seedUsers() }
      : seedCRM(dateKey());
    lastRaw = raw;
  } catch {
    cache ??= seedCRM(dateKey());
  }
  return cache;
}

function subscribe(callback: () => void) {
  function onStorage(change: StorageEvent) {
    if (change.key === null || change.key === key) callback();
  }
  window.addEventListener(event, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(event, callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function updateCRM(update: (data: CRMData) => CRMData) {
  const value = update(snapshot());
  const raw = JSON.stringify(value);
  try {
    localStorage.setItem(key, raw);
    volatile = false;
  } catch {
    volatile = true;
  }
  cache = value;
  lastRaw = raw;
  window.dispatchEvent(new Event(event));
  return !volatile;
}

export function useCRM() {
  const data = useSyncExternalStore(subscribe, snapshot, () => server);
  useEffect(() => {
    try {
      if (localStorage.getItem(key) === null) updateCRM((value) => value);
    } catch {
      // The first write reports if the browser is unable to keep changes.
    }
  }, []);
  return data;
}
