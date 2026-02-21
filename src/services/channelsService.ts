import { Channel } from '../types';
import { getAllChannels } from './supabaseService';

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

/** Retorna canais do cache de forma síncrona (para hidratação inicial) */
export function getCachedChannelsSync(): Channel[] {
    return cachedChannels.length > 0 ? cachedChannels : [];
}

export const channelsService = {
    loadChannels: async (onBackgroundRefresh?: (channels: Channel[]) => void): Promise<Channel[]> => {
        if (cachedChannels.length > 0) {
            if (onBackgroundRefresh) onBackgroundRefresh(cachedChannels);
            return cachedChannels;
        }

        try {
            const data = await getAllChannels();
            const allChannels: Channel[] = (data || [])
                .map((c: any) => normalizeChannel(c))
                .filter((c: Channel) => String(c.id) !== '112');

            cachedChannels = allChannels;
            if (onBackgroundRefresh && allChannels.length > 0) onBackgroundRefresh(allChannels);
            return allChannels;
        } catch (error) {
            console.error('[ChannelsService] Erro ao carregar canais:', error);
            return [];
        }
    },

    loadChannelsFresh: async (): Promise<Channel[]> => {
        try {
            const data = await getAllChannels();
            const allChannels: Channel[] = (data || [])
                .map((c: any) => normalizeChannel(c))
                .filter((c: Channel) => String(c.id) !== '112');
            cachedChannels = allChannels;
            return allChannels;
        } catch (error) {
            console.error('[ChannelsService] Erro ao carregar canais:', error);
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
