import { create } from 'zustand';

type CityState = {
  /** The open place (district, project, award, education entry or About), or null for the overview. */
  placeId: string | null;
  setPlaceId: (id: string | null) => void;
};

export const useCity = create<CityState>((set) => ({
  placeId: null,
  setPlaceId: (placeId) => set({ placeId }),
}));
