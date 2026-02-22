import { Channel } from '../types';
import { getAllChannels } from './supabaseService';

const STORAGE_KEY = 'redx-channels-cache';
const IDB_NAME = 'redx-channels-db';
const IDB_STORE = 'channels';
const STORAGE_TTL_MS = 2 * 60 * 60 * 1000; // 2 horas (aumentado para reduzir fetches)

let cachedChannels: Channel[] = [];
let idbAvailable: boolean | null = null;

function normalizeChannel(c: any): Channel {
    return {
        id: c.id,
        name: c.name || c.nome || '',
        logo: c.logo || c.logo_url || '',
        category: c.category || c.genero || 'Geral',
        stream_url: c.stream_url || c.url || '',
        number: c.number,
        is_premium: c.is_premium,
    };
}

/* ─── IndexedDB (fallback para localStorage quando > 5MB) ─── */
function openIDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => { req.result.createObjectStore(IDB_STORE); };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

async function loadFromIDB(): Promise<Channel[] | null> {
    try {
        const db = await openIDB();
        return new Promise((resolve) => {
            const tx = db.transaction(IDB_STORE, 'readonly');
            const store = tx.objectStore(IDB_STORE);
            const req = store.get('data');
            req.onsuccess = () => {
                const result = req.result as { channels: Channel[]; ts: number } | undefined;
                if (!result?.channels?.length || !result?.ts) { resolve(null); return; }
                if (Date.now() - result.ts > STORAGE_TTL_MS) { resolve(null); return; }
                resolve(result.channels);
            };
            req.onerror = () => resolve(null);
        });
    } catch {
        return null;
    }
}

async function saveToIDB(channels: Channel[]): Promise<void> {
    try {
        const db = await openIDB();
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put({ channels, ts: Date.now() }, 'data');
    } catch {
        // IndexedDB indisponível
    }
}

function checkIDBAvailable(): boolean {
    if (idbAvailable !== null) return idbAvailable;
    try {
        idbAvailable = typeof indexedDB !== 'undefined';
    } catch {
        idbAvailable = false;
    }
    return idbAvailable;
}

/* ─── localStorage (fallback síncrono) ─── */
function loadFromLocalStorage(): Channel[] | null {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as { channels: Channel[]; ts: number };
        if (!parsed.channels?.length || !parsed.ts) return null;
        if (Date.now() - parsed.ts > STORAGE_TTL_MS) return null;
        return parsed.channels;
    } catch {
        return null;
    }
}

function saveToLocalStorage(channels: Channel[]): void {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ channels, ts: Date.now() }));
    } catch {
        // localStorage cheio ou indisponível — tentar IndexedDB
        if (checkIDBAvailable()) saveToIDB(channels);
    }
}

/** Salva em ambos os storages para máxima disponibilidade */
function saveToCache(channels: Channel[]): void {
    saveToLocalStorage(channels);
    if (checkIDBAvailable()) saveToIDB(channels);
}

/** Retorna canais do cache de forma síncrona (para hidratação inicial). Prioriza memória, depois localStorage. */
export function getCachedChannelsSync(): Channel[] {
    if (cachedChannels.length > 0) return cachedChannels;
    const fromStorage = loadFromLocalStorage();
    if (fromStorage?.length) {
        cachedChannels = fromStorage;
        return fromStorage;
    }
    return [];
}

/** Carrega canais do IndexedDB (async) — usado quando localStorage não tem dados */
async function loadFromAnyCache(): Promise<Channel[] | null> {
    // 1. Memória
    if (cachedChannels.length > 0) return cachedChannels;
    // 2. localStorage (síncrono)
    const fromLS = loadFromLocalStorage();
    if (fromLS?.length) return fromLS;
    // 3. IndexedDB (assíncrono)
    if (checkIDBAvailable()) {
        const fromIDB = await loadFromIDB();
        if (fromIDB?.length) return fromIDB;
    }
    return null;
}

export const channelsService = {
    loadChannels: async (onFresh?: (channels: Channel[]) => void): Promise<Channel[]> => {
        // 1. Memória (instantâneo)
        if (cachedChannels.length > 0) {
            onFresh?.(cachedChannels);
            // Stale-while-revalidate: atualizar em background silenciosamente
            getAllChannels()
                .then((data) => {
                    const all = (data || [])
                        .map((c: any) => normalizeChannel(c))
                        .filter((c: Channel) => String(c.id) !== '112');
                    if (all.length && all.length !== cachedChannels.length) {
                        cachedChannels = all;
                        saveToCache(all);
                        onFresh?.(all);
                    }
                })
                .catch(() => {});
            return cachedChannels;
        }

        // 2. Cache persistente (localStorage ou IndexedDB)
        const fromCache = await loadFromAnyCache();
        if (fromCache?.length) {
            cachedChannels = fromCache;
            onFresh?.(fromCache);
            // Atualizar em background (stale-while-revalidate)
            getAllChannels()
                .then((data) => {
                    const all = (data || [])
                        .map((c: any) => normalizeChannel(c))
                        .filter((c: Channel) => String(c.id) !== '112');
                    if (all.length) {
                        cachedChannels = all;
                        saveToCache(all);
                        onFresh?.(all);
                    }
                })
                .catch(() => {});
            return fromCache;
        }

        // 3. Fetch do Supabase (primeira vez)
        try {
            const data = await getAllChannels();
            const allChannels: Channel[] = (data || [])
                .map((c: any) => normalizeChannel(c))
                .filter((c: Channel) => String(c.id) !== '112');

            cachedChannels = allChannels;
            saveToCache(allChannels);
            onFresh?.(allChannels);
            return allChannels;
        } catch (error) {
            console.error('[ChannelsService] Erro ao carregar canais:', error);
            return [];
        }
    },

    /** Força atualização do cache (útil para pull-to-refresh) */
    forceRefresh: async (onFresh?: (channels: Channel[]) => void): Promise<Channel[]> => {
        try {
            const data = await getAllChannels();
            const all = (data || [])
                .map((c: any) => normalizeChannel(c))
                .filter((c: Channel) => String(c.id) !== '112');
            if (all.length) {
                cachedChannels = all;
                saveToCache(all);
                onFresh?.(all);
            }
            return all;
        } catch {
            return cachedChannels;
        }
    },

    getCategories: async (): Promise<string[]> => {
        const channels = await channelsService.loadChannels();
        return Array.from(new Set(channels.map((c) => c.category))).sort();
    },

    getChannelsByCategory: async (category: string): Promise<Channel[]> => {
        const channels = await channelsService.loadChannels();
        return channels.filter((c) => c.category === category);
    },

    searchChannels: async (query: string): Promise<Channel[]> => {
        const channels = await channelsService.loadChannels();
        const lowerQuery = query.toLowerCase();
        return channels.filter((c) => c.name.toLowerCase().includes(lowerQuery));
    }
};
