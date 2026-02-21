import { Channel } from '../types';
import { getAllChannels } from './supabaseService';

const STORAGE_KEY = 'redx-channels-cache';
const STORAGE_TTL_MS = 60 * 60 * 1000; // 1 hora

let cachedChannels: Channel[] = [];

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
        // localStorage cheio ou indisponível
    }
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

export const channelsService = {
    loadChannels: async (onFresh?: (channels: Channel[]) => void): Promise<Channel[]> => {
        if (cachedChannels.length > 0) {
            onFresh?.(cachedChannels);
            return cachedChannels;
        }

        const fromStorage = loadFromLocalStorage();
        if (fromStorage?.length) {
            cachedChannels = fromStorage;
            onFresh?.(fromStorage);
            // Atualizar em background
            getAllChannels()
                .then((data) => {
                    const all = (data || [])
                        .map((c: any) => normalizeChannel(c))
                        .filter((c: Channel) => String(c.id) !== '112');
                    if (all.length) {
                        cachedChannels = all;
                        saveToLocalStorage(all);
                        onFresh?.(all);
                    }
                })
                .catch(() => {});
            return fromStorage;
        }

        try {
            const data = await getAllChannels();
            const allChannels: Channel[] = (data || [])
                .map((c: any) => normalizeChannel(c))
                .filter((c: Channel) => String(c.id) !== '112');

            cachedChannels = allChannels;
            saveToLocalStorage(allChannels);
            onFresh?.(allChannels);
            return allChannels;
        } catch (error) {
            console.error('[ChannelsService] Erro ao carregar canais:', error);
            return [];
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
