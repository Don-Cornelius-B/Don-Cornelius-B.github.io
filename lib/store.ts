import { create } from 'zustand';

type CityState = {
  /** The open place (district, project, award, education entry or About), or null for the overview. */
  placeId: string | null;
  setPlaceId: (id: string | null) => void;
  /** A place being previewed by keyboard focus in the Places list: highlighted and framed, but not opened. */
  previewId: string | null;
  setPreviewId: (id: string | null) => void;
};

export const useCity = create<CityState>((set) => ({
  placeId: null,
  setPlaceId: (placeId) => set({ placeId }),
  previewId: null,
  setPreviewId: (previewId) => set({ previewId }),
}));
