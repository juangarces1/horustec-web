import apiClient from './client';
import type {
  ApplyStationSetupRequest,
  SetupStatusDto,
  StationDiscoveryDto,
} from '@/types/api';

export const setupApi = {
  /** Si la estacion ya tiene mangueras, el asistente no corre. */
  getStatus: async (): Promise<SetupStatusDto> => {
    const response = await apiClient.get<SetupStatusDto>('/api/setup/status');
    return response.data;
  },

  /**
   * Recorre la tabla de bicos del concentrador. Es un barrido de hasta 48 comandos TCP,
   * asi que tarda; solo lee, no toca la base ni manda nada a las bombas.
   */
  discover: async (maxNozzles = 48): Promise<StationDiscoveryDto> => {
    const response = await apiClient.get<StationDiscoveryDto>('/api/setup/discover', {
      params: { maxNozzles },
      timeout: 180000,
    });
    return response.data;
  },

  apply: async (data: ApplyStationSetupRequest): Promise<SetupStatusDto> => {
    const response = await apiClient.post<SetupStatusDto>('/api/setup/apply', data);
    return response.data;
  },
};
