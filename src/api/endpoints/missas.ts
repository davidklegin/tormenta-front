import { apiRequest } from '../client';
import type { Envelope } from '../types';

export type CelebrarMissaInput = {
  celebrant_id: number;
  missas: string[];
  participant_ids: number[];
};

export type CelebrarMissaResultado = {
  missas: string[];
  participants: string[];
  mestre_celebrante: boolean;
  cost: number;
};

export const missasApi = {
  celebrar: (campaignId: number, input: CelebrarMissaInput) =>
    apiRequest<Envelope<CelebrarMissaResultado>>(`/campaigns/${campaignId}/missas`, {
      method: 'POST',
      body: input,
    }).then((r) => r.data),
};
